/* V316 急救净化：施放急救解除目标全部负面状态（bad 标记：中毒/流血/燃烧/虚弱/瘸腿/眩晕/冰冻/禁锢），正面状态保留 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  const sk = DATA.CLASSES.doctor.skills.find(s=>s.name==='急救');
  assert(sk && sk.cure===true, 'T1 急救挂 cure:true（净化全部负面状态）');

  // 负面状态清单 = DATA.STATUSES 中 bad:true 的全部 key
  const bads = Object.keys(DATA.STATUSES).filter(k=>DATA.STATUSES[k].bad);
  assert(bads.length===9 && ['poison','bleed','burn','weak','lame','stun','frozen','root','sunder'].every(k=>bads.includes(k)), `T2 负面状态共 ${bads.length} 项（中毒/流血/燃烧/虚弱/瘸腿/眩晕/冰冻/禁锢/破甲）`);

  const b = mkB(); Battle.b = b;
  const doc = Game.createChar('doctor','医',false); Game.g.chars.push(doc);
  const u = Battle.mkAlly(doc, 5, 5); b.units.push(u);
  bads.forEach(k=>{ u.sts[k] = { t: 2 }; });
  u.sts.regen = { t: 3 };            // 正面状态不应被误清
  u.hp = Math.max(1, Math.round(u.maxHp*0.4));
  u.stamina = 100;
  Battle.b.pendingSkill = sk;
  await Battle.doHeal(u, u);
  const leftBad = bads.filter(k=>u.sts[k]);
  assert(leftBad.length===0, `T3 急救后全部负面状态被解除（残留：${leftBad.join('/')||'无'}）`);
  assert(u.sts.regen && u.sts.regen.t===3, 'T4 正面状态（调息）保留');
  assert(u.hp > Math.round(u.maxHp*0.4), 'T5 同时回复生命');
  assert(u.cds['急救']===sk.cd, 'T6 急救进入冷却（流程不变）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
