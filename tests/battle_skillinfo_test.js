/* V304 战斗信息卡技能介绍：点击角色/建筑展开详情显示技能名+消耗+冷却+描述（我方/敌方/防御工事通用） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

Battle.b = { units:[], terrain:[], ruins:{}, fire:{}, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0},
  turn:1, phase:'player', weather:'sunny', stats:{}, log:[], over:false, speed:1, zone:DATA.ZONES[0], doubledReward:false };
const info = () => elems['b-unitinfo'].innerHTML;

(async () => {
  // ===== T1 我方角色：职业技能 + 携带道具技能 =====
  const sol = Game.createChar('soldier'); g.chars.push(sol);
  sol.item = { id:'bread', count:1 };
  const uAlly = Battle.mkAlly(sol, 5, 5);
  Battle.b.units.push(uAlly);
  Battle.renderInfo(uAlly);
  const clsSk = DATA.CLASSES.soldier.skills[0];
  let h = info();
  assert(h.includes('<b>技能</b>：') && h.includes(clsSk.name) && h.includes(clsSk.desc), 'T1a 军人信息卡显示职业技能名与描述');
  assert(h.includes(`· ${clsSk.cost}⚡`), 'T1b 我方技能显示体力消耗');
  assert(h.includes('吃面包') && h.includes('恢复 20 点体力'), 'T1c 携带面包的道具技能一并显示');

  // ===== T2 敌方丧尸：尖啸者（召唤增援，cost=0 不显示消耗）=====
  const uZ = Battle.mkZombie('shrieker', 0, 0, 2);
  Battle.b.units.push(uZ);
  Battle.renderInfo(uZ);
  const zSk = DATA.ZOMBIES.shrieker.skill;
  h = info();
  assert(h.includes(zSk.name) && h.includes(zSk.desc), 'T2a 敌方信息卡显示丧尸技能名与描述');
  assert(!h.includes('· 0⚡'), 'T2b 敌方 cost=0 不显示消耗');

  // ===== T3 防御工事：箭塔（无主动技能）只显示自动开火说明，不渲染技能区块 =====
  const uTw = Battle.mkTower('arrow', 1, 9, 5);
  Battle.b.units.push(uTw);
  Battle.renderInfo(uTw);
  h = info();
  assert(!uTw.skills.length && !h.includes('<b>技能</b>：'), 'T3a 箭塔无技能不渲染技能区块');
  assert(h.includes('无需体力、无需操作'), 'T3b 保留自动开火说明');

  // ===== T4 unitSkills 兜底：无技能单位返回空（不渲染区块）=====
  assert(Battle.skillInfoHtml({skills:[], skill:null, cds:{}})==='', 'T4a 无技能单位 skillInfoHtml 返回空');

  // ===== T5 冷却中显示剩余回合 =====
  uAlly.cds = { [clsSk.name]: 2 };
  Battle.renderInfo(uAlly);
  assert(info().includes(`冷却 2 回合`), 'T5a 冷却中的技能显示剩余回合');
  uAlly.cds = {};

  // ===== T6 弩塔「穿射」技能介绍（有技能的防御工事）=====
  const uBa = Battle.mkTower('ballista', 2, 9, 6);
  Battle.b.units.push(uBa);
  Battle.renderInfo(uBa);
  assert(info().includes(DATA.TOWERS.ballista.skill.name) && info().includes(DATA.TOWERS.ballista.skill.desc), 'T6 弩塔技能介绍随 DATA 同步');

  // ===== T7 平民自带技能也正常显示（全职业均有技能）=====
  const civ = Game.createChar('civilian'); g.chars.push(civ);
  const uCiv = Battle.mkAlly(civ, 6, 6);
  Battle.b.units.push(uCiv);
  Battle.renderInfo(uCiv);
  assert(info().includes('奋力一击'), 'T7 平民职业技能「奋力一击」显示');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
