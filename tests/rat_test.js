/* V279 丧尸老鼠（🐀）：最弱炮灰群怪 60❤️/10⚔️/0🛡️/移速5/射程1/暴击5%/150%；
   「鼠疫撕咬」range1 单体 200% 攻击力 + 中毒 1 回合；投放 1★/2★ 四图（超市/加油站/医院/林场） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 数据定义 =====
  const R = DATA.ZOMBIES.rat;
  assert(R && R.name==='丧尸老鼠' && R.icon==='🐀', 'T1a 丧尸老鼠定义');
  const b = R.base;
  assert(b.maxHp===60 && b.atk===10 && b.def===0 && b.move===5 && b.range===1 && b.critRate===5 && b.critDmg===150, 'T1b 基础属性 60❤️/10⚔️/0🛡️/移5/射程1/5%/150%');
  const sk = R.skills[0];
  assert(sk.name==='鼠疫撕咬' && sk.shape==='target' && sk.range===1 && sk.mult===2.0 && sk.poison && sk.poison.turns===1 && sk.cd===3, 'T1c 鼠疫撕咬：range1 单体 200%+中毒 1 回合 CD3');
  assert(R.species==='zombie', 'T1d 默认归入丧尸图鉴分组');
  assert(R.exp===6 && R.gold[0]===1 && R.gold[1]===1, 'T1e 图鉴最低档：exp6 / 赏金 1💰');

  // ===== T2 区域投放（池权重总和恒 100） =====
  const P = id => DATA.ZONES.find(z=>z.id===id).pool;
  const sum = id => Object.values(P(id)).reduce((a,c)=>a+c,0);
  assert(P('market').rat===10 && P('gas').rat===10 && P('hospital').rat===6 && P('forest').rat===6, 'T2a 超市/加油站 10%、医院/林场 6%');
  assert(!P('factory').rat && !P('street').rat && !P('base').rat && !P('camp').rat, 'T2b 3★+/营地不投放');
  assert(['market','gas','hospital','forest'].every(id=>sum(id)===100), 'T2c 四图池权重合计均 100');

  // ===== T3 单位聚合与实战生成 =====
  const z1 = Battle.mkZombie('rat', 0, 5, 1);
  assert(z1.hp===60 && z1.atk===10 && z1.def===0 && z1.move===5 && z1.clsTag==='丧尸' && z1.skills[0].name==='鼠疫撕咬', 'T3a mkZombie 聚合（1级无成长）');
  const z2 = Battle.mkZombie('rat', 0, 5, 5);
  assert(z2.hp===84 && z2.atk===14, `T3b 5 级成长 1.4x（❤️${z2.hp}/⚔️${z2.atk}）`);
  UI.teamSelected = g.chars.slice(0,3).map(c=>c.id);
  const market = DATA.ZONES.find(z=>z.id==='market');
  let sawRat = false;
  for (let i=0;i<200 && !sawRat;i++) {
    Battle.start(market);
    sawRat = Battle.b.units.some(u=>u.zombieType==='rat');
    Battle.b = null;
  }
  assert(sawRat, 'T3c 超市实战采样能刷出丧尸老鼠');

  // ===== T4 鼠疫撕咬实战：伤害 200% + 中毒 1 回合 =====
  const a1 = (()=>{ const ch = Game.createChar('civilian','平A',false); g.chars.push(ch); return Battle.mkAlly(ch, 4, 5); })();
  const zr = Battle.mkZombie('rat', 5, 5, 1);
  Battle.b = { units:[a1, zr], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:market, doubledReward:false, pendingSkill:null, targetMode:null };
  const hp0 = a1.hp;
  const origRnd = Math.random; Math.random = () => 0.99;   // 不暴击，伤害确定性
  await Battle.execSkill(zr, { sk, target: a1 });
  Math.random = origRnd;
  const dmg = a1.maxHp - a1.hp;
  assert(dmg===15, `T4a 鼠疫撕咬伤害 200%×10−防御5=15（实际 ${dmg}）`);
  assert(a1.sts.poison && a1.sts.poison.t===1, 'T4b 目标陷入中毒 1 回合');

  // ===== T5 AI 评估：高防目标下普攻与技能同为 1 伤，仍应优先放毒技能（V361） =====
  const tankCh = Game.createChar('civilian','建国',false); g.chars.push(tankCh);
  const tank = Battle.mkAlly(tankCh, 4, 5);
  tank.def = 35;
  const zr2 = Battle.mkZombie('rat', 5, 5, 6);   // atk 15
  Battle.b = { units:[tank, zr2], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:2, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:6, speed:1, zone:market, doubledReward:false, pendingSkill:null, targetMode:null };
  const plan = Battle.aiPlanZombie(zr2, [tank]);
  assert(plan && plan.act.type==='skill' && plan.act.sk.name==='鼠疫撕咬', 'T5a 高防（35）下 AI 仍优先选择鼠疫撕咬');
  assert(plan.act.cast && plan.act.cast.target === tank, 'T5b 技能目标锁定建国');
  assert(plan.val > Math.max(1, zr2.atk - tank.def), `T5c 毒伤价值计入评估（评分 ${plan.val} > 普攻 1）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
