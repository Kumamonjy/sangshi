/* V263 技能特效体系：直线贯穿光束 / 横扫波纹 / AOE 落点弹道+爆发 / 单体弹道（统一 execSkill 通道，玩家与 AI 一致，不影响结算数值） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 特效基础设施：CSS / 公共函数 / 爆炸参数化 / 配色推断 =====
  assert(html.includes('.beam-fx') && html.includes('@keyframes beamRun'), 'T1a 直线光束 CSS（beam-fx + beamRun）');
  assert(html.includes('fx-glowcell') && html.includes('@keyframes cellGlow'), 'T1b 格子波纹亮光 CSS');
  assert(html.includes('sweep-anim') && html.includes('@keyframes sweepSwing'), 'T1c 挥砍摆动 CSS');
  for (const fn of ['fxColorOf','fxCellGlow','fxBeam','fxSweep']) assert(typeof Battle[fn]==='function', `T1d Battle.${fn} 公共特效函数`);
  assert(html.includes('fxBlast(row, col, color, color2, shake)'), 'T1e fxBlast 参数化（油桶调用不传参 → 默认橙+震屏不变）');
  assert(Battle.fxColorOf({fire:{turns:2}})==='#ff9040', 'T1f 火系=橙');
  assert(Battle.fxColorOf({gas:{turns:2},poison:{turns:1}})==='#8ee060', 'T1g 酸/毒=绿（强酸喷吐）');
  assert(Battle.fxColorOf({pierce:1})==='#7fd0ff', 'T1h 穿刺=蓝白');
  assert(Battle.fxColorOf({})==='#ffd76b' && Battle.fxColorOf({fxColor:'#ff0055'})==='#ff0055', 'T1i 默认金 / fxColor 显式覆盖');

  // ===== 战斗环境（mock DOM：铺满格子 + fx 层宿主 + spy 记录特效调用） =====
  const b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false,
    subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, fires:{}, ice:{} };
  Battle.b = b;
  const map = document.getElementById('battle-map');
  while (map.children.length < Battle.ROWS*Battle.COLS) map.appendChild(document.createElement('div'));
  map.parentElement = document.createElement('div');   // battle-fx-layer 宿主
  const mkA = (name,uid,r,c,over={}) => { const u = Battle.mkAlly({ uid, name, cls:'civilian', level:1, exp:0, av:'🧍',
    hp:300, maxHp:300, stamina:200, maxStamina:200, atk:40, def:0, range:4, move:3, critRate:0, critDmg:150, ...over }, r, c);
    Battle.b.units.push(u); return u; };
  const mkZ = (type,r,c,over={}) => { const z = Battle.mkZombie(type, r, c, 1); Object.assign(z, over); Battle.b.units.push(z); return z; };
  // spy：记录特效函数调用（不破坏原行为）
  const calls = { beam:[], sweep:[], blast:[], proj:[], glow:[] };
  const orig = { beam:Battle.fxBeam, sweep:Battle.fxSweep, blast:Battle.fxBlast, proj:Battle.fxProjectile, glow:Battle.fxCellGlow };
  Battle.fxBeam = async (u,cells,color)=>{ calls.beam.push({cells:[...cells],color}); return orig.beam(u,cells,color); };
  Battle.fxSweep = async (u,cells,color)=>{ calls.sweep.push({cells:[...cells],color}); return orig.sweep(u,cells,color); };
  Battle.fxBlast = (r,c,c1,c2,shake)=>{ calls.blast.push({r,c,c1,c2,shake}); return orig.blast(r,c,c1,c2,shake); };
  Battle.fxProjectile = async (a,d,icon)=>{ calls.proj.push({to:Array.isArray(d)?d.slice():[d.row,d.col],icon}); return orig.proj(a,d,icon); };
  Battle.fxCellGlow = (r,c,color,ms,delay)=>{ calls.glow.push([r,c,color]); return orig.glow(r,c,color,ms,delay); };

  // ===== T2 直线贯穿：百步穿杨（光束 + 沿途格子依次亮起 + 伤害不变） =====
  const hunter = mkA('猎人','h1',5,2,{ cls:'hunter' });
  const f1 = mkZ('walker',5,4), f2 = mkZ('walker',5,5);
  const lineSk = DATA.CLASSES.hunter.skills[0];
  assert(lineSk.shape==='line' && lineSk.lineLen===4 && lineSk.mult===0.8, 'T2a 百步穿杨定义（line / 4格 / 80%）');
  const h10 = f1.hp, h20 = f2.hp;
  await Battle.execSkill(hunter, { sk: lineSk, dir:[5,5] });
  const dLine = Math.max(1, Math.round(40*0.8) - f1.def);
  assert(f1.hp===h10-dLine && f2.hp===h20-dLine, `T2b 直线两敌各 -${dLine}（结算不受特效影响）`);
  assert(calls.beam.length===1 && calls.beam[0].cells.length===4 && calls.beam[0].cells[0][0]===5, 'T2c fxBeam 被调用：4 格直线沿途');
  assert(calls.beam[0].color==='#ffd76b', 'T2d 默认金配色（无火/毒/穿刺属性）');
  assert(calls.glow.length===4 && calls.glow.every(([r,c])=>r===5), 'T2e 沿途 4 格依次亮起（波纹推进）');
  assert(map.parentElement.children.some(w=>(w.children||[]).some(x=>x.className==='beam-fx')), 'T2f fx 层创建 beam-fx 光束元素');

  // ===== T3 横扫波纹：大铁锤「挥扫」sweep2 3×1（独立 row7 避免同格冲突） =====
  calls.glow.length = 0;
  const hammer = mkA('抡锤者','h2',7,3);
  const f3 = mkZ('walker',7,5);
  const sweepSk = DATA.EQUIPS.hammer.skill;
  const h30 = f3.hp;
  await Battle.execSkill(hammer, { sk: sweepSk, dir:[7,6] });
  const dSw = Math.max(1, Math.round(40*0.7) - f3.def);
  assert(f3.hp===h30-dSw, `T3a 横扫伤害不变（-${dSw}）`);
  assert(calls.sweep.length===1 && calls.sweep[0].cells.length===3, 'T3b fxSweep 被调用：3×1 覆盖格');
  assert(calls.glow.length===3 && calls.glow.some(([r,c])=>r===7&&c===4) && calls.glow.some(([r,c])=>r===7&&c===6), 'T3c 覆盖格由近及远波纹亮起');

  // ===== T4 AOE 落点：强酸喷吐（投掷弹道 🧪 → 绿色爆发 → 十字无差别伤害不变；独立 row8-10） =====
  calls.proj.length = 0; calls.blast.length = 0;
  const acid = mkZ('acid',9,1,{ critRate:0 });
  acid.cds = {};
  const f4 = mkZ('walker',9,4);
  const mate = mkZ('acid',8,4);   // V262 无差别：同阵营同伴也会被波及
  const acidSk = DATA.ZOMBIES.acid.skills[0];
  const h40 = f4.hp, hm0 = mate.hp;
  await Battle.execSkill(acid, { sk: acidSk, cell:[9,4] });
  const dAcid = Math.max(1, Math.round(10*2.0) - f4.def);
  assert(f4.hp===h40-dAcid && mate.hp===hm0-dAcid, `T4a 十字 5 格 200% 无差别（敌人与同伴各 -${dAcid}）`);
  assert(calls.proj.length===1 && calls.proj[0].icon==='🧪' && calls.proj[0].to[1]===4, 'T4b 投掷弹道飞向落点（酸液图标 🧪）');
  assert(calls.blast.length===1 && calls.blast[0].c1==='#8ee060', 'T4c 落点爆发为酸绿配色');
  assert(map.parentElement.children.some(w=>(w.children||[]).some(x=>x.className==='blast-fx' && (x.style.cssText||'').includes('--bc:#8ee060'))), 'T4d fx 层创建 blast-fx 且 CSS 变量注入绿色');
  assert(map.children.some(x=>x.className==='projectile'), 'T4e 弹道元素挂载到地图');

  // ===== T5 单体弹道：精准射击（远程）→ 弹道；多体近身 → 前冲+波纹（不出弹道） =====
  calls.proj.length = 0; calls.glow.length = 0; calls.sweep.length = 0;
  hunter.hasAttacked = false;   // T2 已标记攻击，重置后复用
  const f5 = mkZ('walker',5,6);
  const snipe = DATA.CLASSES.hunter.skills[1];
  const h50 = f5.hp;
  await Battle.execSkill(hunter, { sk: snipe, target:f5 });
  assert(calls.proj.length===1 && calls.proj[0].icon==='✦' && calls.proj[0].to[1]===6, 'T5a 远程单体出专属弹道（✦）');
  assert(f5.hp===h50-Math.max(1,Math.round(40*1.5)-f5.def), 'T5b 精准射击伤害不变（150%）');
  const worker = mkA('近卫','h4',11,4);
  const nb = mkZ('walker',11,3), nb2 = mkZ('walker',10,4);   // 双斜角/正角近身
  const nbH = nb.hp, nbH2 = nb2.hp;
  await Battle.execSkill(worker, { sk:{ name:'近身试炼', type:'attack', shape:'target', mult:1.0, cost:0, cd:0 }, targets:[nb,nb2] });
  assert(calls.proj.length===1, 'T5c 近身多体不再出弹道（切比雪夫距离判定含斜角）');
  assert(calls.sweep.length===1 && calls.glow.length===2, 'T5d 近身多体：前冲 + 双格波纹');
  assert(nb.hp===nbH-Math.max(1,Math.round(40*1.0)-nb.def) && nb2.hp===nbH2-Math.max(1,Math.round(40*1.0)-nb2.def), 'T5e 近身双目标各受 100% 攻伤害');

  // ===== T6 奔袭（emptyCell）：身体飞扑不投掷弹道 =====
  calls.proj.length = 0; calls.blast.length = 0;
  const ben = mkA('士兵','h3',5,2,{ cls:'soldier' });
  const rushSk = { name:'奔袭试炼', type:'attack', shape:'aoe', range:2, area:1, mult:0.8, cost:0, cd:0, emptyCell:true };
  await Battle.execSkill(ben, { sk: rushSk, cell:[5,4] });
  assert(calls.proj.length===0 && calls.blast.length===0, 'T6 emptyCell 飞扑落点技无弹道无爆炸（保持原 hit-white 表现）');

  // ===== T7 AI 通道统一：target 分支不再重复弹道（由 execSkill 统一表现） =====
  assert(!html.includes("else if (cast.target) await Battle.fxProjectile"), 'T7a AI target 分支已删除重复弹道');
  assert(html.includes('弹道前冲由 execSkill 统一表现'), 'T7b AI 与玩家共用 execSkill 特效通道（注释锚点）');
  assert(html.includes("Battle.fxSweep(u, cells, Battle.fxColorOf(sk))") && html.includes("Battle.fxBeam(u, hitCells, Battle.fxColorOf(sk))"), 'T7c sweep2/line 分支接入公共特效');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
