/* V282 炸弹狂人（💣 ⭐4 劫掠者）：200❤️/40⚔️/5🛡️/移3/射程1/暴击10%/180%；
   「投掷手雷」range3 落点 AOE 200% 攻击力（敌我无差别），CD4；
   V284 范围改 3×3 方形 9 格（含中心与斜角），sqArea 机制；
   投放含 4★ 名额的劫掠者/混编图（军事基地/赌场），与斧王共享 4★×0~1 配额 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 数据定义 =====
  const B = DATA.ZOMBIES.raider_bomber;
  assert(B && B.name==='炸弹狂人' && B.icon==='💣' && B.species==='raider' && B.star===4, 'T1a 炸弹狂人定义（raider ⭐4）');
  const b = B.base;
  assert(b.maxHp===240 && b.atk===70 && b.def===5 && b.move===3 && b.range===1 && b.critRate===10 && b.critDmg===180, 'T1b 属性 240❤️/70⚔️/5🛡️/移3/射程1/10%/180%（V434 攻45→70）');
  const sk = B.skills[0];
  assert(sk.name==='投掷手雷' && sk.shape==='aoe' && sk.range===3 && sk.area===1 && sk.sqArea===1 && sk.mult===1.3 && sk.cd===4, 'T1c 投掷手雷：range3 方形 9 格（sqArea）130% CD4（V434 200%→130%）');
  assert(!sk.fire && !sk.poison && !sk.burn, 'T1d 纯爆炸伤害（无状态/无残留）');
  assert(B.exp===30 && B.gold[0]===7 && B.gold[1]===10, 'T1e exp30 / 赏金 7~10💰');
  assert(DATA.ZOMBIES.raider_axe.star===4 && B.boss!==true, 'T1f 与斧王同为 4★，非 Boss');

  // ===== T2 投放：只看 4★ 名额 + 物种大类（商业街/军事基地混编图可刷出，纯丧尸/纯 3★ 图不行） =====
  const Z = id => DATA.ZONES.find(z=>z.id===id);
  const can = id => !!Z(id).starMix[4] && Battle.zoneStarPool(Z(id), 4).includes('raider_bomber');
  assert(can('casino') && can('base'), 'T2a 赌场/军事基地 4★ 池含炸弹狂人');
  assert(!can('camp') && !can('vault') && !can('hospital') && !can('factory') && !can('temple') && !Z('street').starMix[4], 'T2b 无 4★ 名额（含商业街）或纯丧尸图不投放');

  // ===== T3 单位聚合 =====
  const z1 = Battle.mkZombie('raider_bomber', 0, 5, 1);
  assert(z1.hp===240 && z1.atk===70 && z1.clsTag==='匪徒' && z1.star===4, 'T3a 单位聚合（匪徒标签/4★/攻70）');
  const z2 = Battle.mkZombie('raider_bomber', 0, 5, 5);
  assert(z2.hp===336 && z2.atk===98, `T3b 5 级成长 1.4x（❤️${z2.hp}/⚔️${z2.atk}）`);

  // ===== T4 投掷手雷实战：3×3 方形 9 格 + 敌我无差别 =====
  const mk = (cls,name,r,c) => { const ch=Game.createChar(cls,name,false); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };
  const a1 = mk('civilian','平A', 4, 5);      // 爆心正上（十字/方形均命中）
  const a2 = mk('civilian','平B', 6, 8);      // 范围外（方形 rows4-6×cols4-6 之外）
  const a3 = mk('civilian','平C', 6, 6);      // 爆心斜角（十字外，方形内）
  const a4 = mk('civilian','平D', 4, 3);      // 方形外斜远端（rows4-6×cols4-6 之外）
  const mate = Battle.mkZombie('raider_mug', 5, 4, 1);   // 爆心左侧（十字/方形均命中，敌我无差别）
  const zb = Battle.mkZombie('raider_bomber', 5, 5, 1);
  Battle.b = { units:[a1, a2, a3, a4, mate, zb], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES.find(z=>z.id==='base'), doubledReward:false, pendingSkill:null, targetMode:null };
  const hp0 = { a1:a1.hp, a2:a2.hp, a3:a3.hp, a4:a4.hp, mate:mate.hp, zb:zb.hp };
  const origRnd = Math.random; Math.random = () => 0.99;   // 不暴击，伤害确定性
  await Battle.execSkill(zb, { sk, cell: [5,5] });   // 落点 = 自身格
  Math.random = origRnd;
  const dmg = hp0.a1 - a1.hp;
  assert(dmg===Math.max(1, Math.round(zb.atk*1.3) - (a1.def||0)), `T4a 方形命中爆心上方平民 ${Math.round(zb.atk*1.3)}−防御（实际 ${dmg}）`);
  assert(a1.hp < hp0.a1 && mate.hp < hp0.mate, 'T4b 9 格命中：上方角色+左侧同伴同伤（敌我无差别）');
  assert(a3.hp < hp0.a3, 'T4c 斜角 (6,6) 命中（十字外、方形内——V284 扩展语义）');
  assert(a4.hp === hp0.a4 && a2.hp === hp0.a2, 'T4d 方形外单位不受影响');
  assert(zb.cds['投掷手雷']===4, 'T4e 进入 CD4');

  // ===== T5 方形格子生成 + AI 落点评估 =====
  const sq = Battle.sqCellsAround(5,5,1);
  assert(sq.length===9 && sq.some(c=>c[0]===6&&c[1]===6) && sq.some(c=>c[0]===5&&c[1]===5), 'T5a sqCellsAround 3×3 共 9 格（含中心与斜角）');
  const cr = Battle.cellsAround(5,5,1);
  assert(cr.length===5 && !cr.some(c=>c[0]===6&&c[1]===6), 'T5b cellsAround 仍为十字 5 格（其他 AOE 技不受影响）');
  // AI 评估分流（V284）：aiSkill 评估处按 sk.sqArea 选方形落点
  assert(html.includes("sk.sqArea ? Battle.sqCellsAround(r,c,sk.area||1)"), 'T5c AI 落点评估按 sqArea 分流（方形落点含斜角敌人）');

  // ===== T6 军事基地实战采样 =====
  UI.teamSelected = g.chars.slice(0,1).map(c=>c.id);
  g.chars.forEach(c=>c.stamina=100);
  const base = DATA.ZONES.find(z=>z.id==='base');
  let saw = false;
  for (let i=0;i<300 && !saw;i++) { Battle.start(base); saw = Battle.b.units.some(u=>u.zombieType==='raider_bomber'); Battle.b = null; }
  assert(saw, 'T5 军事基地实战采样能刷出炸弹狂人');

  // ===== T6 图鉴/文案 =====
  assert(html.includes('炸弹狂人') && html.includes('投掷手雷'), 'T6a 百科图鉴自动收录');
  UI.wikiTab='enemy'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  const idx = wiki.indexOf('炸弹狂人');
  assert(idx > -1 && wiki.slice(idx, idx+200).includes('4⭐'), 'T6b 图鉴星级列显示 4⭐');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
