/* V457 劫掠者·斧王：HP300/攻100/防15/移2/射程2/暴击15%/暴伤200%，技能「横扫千军」sweep2 3×2 / 70% 攻 / CD2 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 定义与属性 =====
  const A = DATA.ZOMBIES.raider_axe;
  assert(A && A.name==='斧王' && A.icon==='🪓' && A.species==='raider', 'T1a 斧王定义（🪓 / 劫掠者系）');
  const b0 = A.base;
  assert(b0.maxHp===320 && b0.atk===100 && b0.def===15 && b0.move===2 && b0.range===2 && b0.critRate===15 && b0.critDmg===200, 'T1b 基础属性 320/100/15/移2/射程2/暴15%/暴伤200%（V287 与蛮牛拉开⭐4辨识度）');
  assert(A.exp===30 && A.gold[0]===7 && A.gold[1]===10, 'T1c 经验 30（高于酒鬼 28）/ 金币 7-10');
  assert(A.weight===0 && !A.boss, 'T1d 权重 0（不参与旧式权重池，仅按星级 + 物种大类抽取）/ 非 Boss');

  // ===== T2 技能参数 =====
  const sk = A.skills[0];
  assert(sk && sk.name==='横扫千军' && sk.shape==='sweep2' && sk.sweepLen===3 && sk.sweepWid===2 && sk.mult===0.7 && sk.cd===2 && sk.cost===0, 'T2 横扫千军：sweep2 3×2 / 70% 攻 / CD2 / 敌方无体力消耗');

  // ===== T3 sweepCells 覆盖：向右 3×2 = 6 格 =====
  const axe = Battle.mkZombie('raider_axe', 5, 5, 1);
  axe.critRate = 0;   // 关暴击避免随机
  const cells = Battle.sweepCells(axe, 0, 1, sk);
  const cs = cells.map(p=>p.join(',')).sort();
  assert(cells.length===6 && cs.includes('5,6') && cs.includes('5,8') && cs.includes('6,6') && cs.includes('6,8'), `T3 向右 3×2 覆盖 6 格（实际 ${cs.join(' ')}）`);

  // ===== T4 AI 横扫：两目标各受 70%攻-防 伤害 =====
  const b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false,
    subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  Battle.b = b;
  const t1 = Battle.mkAlly(g.chars[0], 5, 6);   // 覆盖格 1
  const t2 = Battle.mkAlly(g.chars[1], 6, 8);   // 覆盖格 2（3 格长 × 2 宽的另一列）
  b.units.push(axe, t1, t2);
  axe.cds = {};
  b.selected = axe;
  await Battle.zombieAct(axe);
  const exp1 = Math.max(1, Math.round(100*0.7 - t1.def));
  const exp2 = Math.max(1, Math.round(100*0.7 - t2.def));
  assert(t1.hp===t1.maxHp-exp1, `T4a 目标1 受 ${exp1}（70%×100-防${t1.def}）`);
  assert(t2.hp===t2.maxHp-exp2, `T4b 目标2 受 ${exp2}（横扫 3×2 同时命中两格）`);
  assert(axe.cds['横扫千军']===2, 'T4c 技能进 CD2');

  // ===== T5 CD 中普攻：射程 2 内单目标 =====
  const t3 = Battle.mkAlly(g.chars[2], 5, 7);
  b.units = [axe, t3];   // 清场：T4 目标移除，普攻目标唯一
  axe.row = 5; axe.col = 5; axe.critRate = 0; axe.cds = { '横扫千军': 2 };
  t3.hp = t3.maxHp;
  b.selected = axe;
  await Battle.zombieAct(axe);
  const exp3 = Math.max(1, Math.round(100 - t3.def));
  assert(t3.hp===t3.maxHp-exp3 && axe.cds['横扫千军']===1, 'T5 CD 期间照常普攻（100攻-防；回合开始 CD 2→1）');

  // ===== T6 无差别：范围内所有单位（含丧尸同伴）同样受击（V262）=====
  const mate = Battle.mkZombie('walker', 6, 6, 1);
  const bait = Battle.mkAlly({ uid:'p9', name:'诱饵', cls:'civilian', level:1, exp:0, av:'🧍',
    hp:300, maxHp:300, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, 6, 7);
  b.units = [axe, mate, bait];
  axe.row = 5; axe.col = 5; axe.critRate = 0; axe.cds = {}; axe.stamina = 100;
  const mh0 = mate.hp, bh0 = bait.hp;
  await Battle.execSkill(axe, { sk, dir:[5,6] });   // 直接按方向施放，避免依赖 AI 选技
  assert(mate.hp<mh0 && bait.hp<bh0, `T6 横扫无差别：丧尸同伴与幸存者同时受击（丧尸 ${mh0}→${mate.hp} / 诱饵 ${bh0}→${bait.hp}）`);

  // ===== T7 百科敌图鉴收录 =====
  UI.wikiTab = 'enemy'; UI.openWiki();
  const w = elems['wiki-content'].innerHTML;
  assert(w.includes('斧王') && w.includes('横扫千军') && w.includes('🪓'), 'T7 百科敌图鉴收录斧王（图标/技能）');

  // ===== T8 区域投放：只有含 4★ 名额的劫掠者/混编图能刷出 =====
  const Z = id => DATA.ZONES.find(z=>z.id===id);
  const can = id => !!Z(id).starMix[4] && Battle.zoneStarPool(Z(id), 4).includes('raider_axe');
  assert(can('base') && can('casino'), 'T8 军事基地/赌场 4★ 池含斧王（与炸弹狂人/机枪手/步枪手共享 4★ 名额）');
  assert(!Z('street').starMix[4] && !can('camp'), 'T8b 商业街/营地无 4★ 名额，斧王不出现');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
