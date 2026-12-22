/* V441 左轮手枪自带技能「赌命一击」：3 格内单体，50% 造成 300% / 50% 完全落空，15⚡ CD3 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

const mkBattle = () => { Battle.b = { units:[], selected:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
  zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false }; };

(async () => {
  // ===== T1 技能定义 =====
  const sk = DATA.EQUIPS.revolver.skill;
  assert(sk && sk.name==='赌命一击', 'T1a 左轮自带「赌命一击」');
  assert(sk.type==='attack' && sk.shape==='target' && sk.range===3, 'T1b 指定单体 / 射程 3');
  assert(sk.mult===3 && sk.hitChance===0.5, 'T1c 300% 倍率 / 50% 命中率');
  assert(sk.cost===15 && sk.cd===3, 'T1d 消耗 15⚡ / CD 3 回合');
  assert(DATA.EQUIPS.revolver.desc.includes('赌命一击'), 'T1e 装备描述含技能说明');

  // ===== T2 装备后进入战斗技能表 =====
  const c = Game.createChar('civilian','左手'); c.stamina = 9999; c.talents = []; Game.applyTalents(c); Game.recalc(c); g.chars.push(c);
  const inst = { id:'revolver', lv:0, uid:'u_rev' };
  (g.bagInst = g.bagInst||[]).push(inst);
  Game.equipChar(c.id, 'weapon', inst.uid);
  mkBattle();
  const u = Battle.mkAlly(c, 5, 5);
  Battle.b.units.push(u);
  u.critRate = 0; u.cds = {}; u.stamina = 100; u.hasAttacked = false;
  assert(u.skills.some(s=>s.name==='赌命一击'), 'T2a 战斗技能表含赌命一击');
  assert(u.range===3, 'T2b 射程 3');

  const foe = Battle.mkZombie('walker', 5, 7, 1);   // 距离 2
  foe.hp = foe.maxHp; foe.critRate = 0;
  Battle.b.units.push(foe);

  // ===== T3 命中（Math.random 固定 0.1 < 0.5） =====
  const realRandom = Math.random;
  Math.random = () => 0.1;
  const hp0 = foe.hp;
  const ok = await Battle.castTargeted(u, sk, foe);
  const dmg = Math.max(1, Math.round(u.atk*3) - Battle.effDef(foe));
  Math.random = realRandom;
  assert(ok===true, 'T3a 技能施放成功');
  assert(foe.hp===Math.max(0, hp0-dmg), `T3b 命中 = round(atk×3)-防（-${Math.min(hp0,dmg)}，实际 ${hp0-foe.hp}）`);
  assert(u.stamina===85 && u.cds['赌命一击']===3, 'T3c 消耗 15⚡ / 进 CD 3 回合');
  assert(u.hasAttacked===true, 'T3d 消耗本回合行动');

  // ===== T4 落空（Math.random 固定 0.9 ≥ 0.5）：不掉血但照样扣体力与 CD =====
  u.hasAttacked = false; u.cds = {}; u.stamina = 100;
  foe.hp = foe.maxHp;
  Math.random = () => 0.9;
  await Battle.castTargeted(u, sk, foe);
  Math.random = realRandom;
  assert(foe.hp===foe.maxHp, 'T4a 落空不造成任何伤害');
  assert(u.stamina===85 && u.cds['赌命一击']===3 && u.hasAttacked===true, 'T4b 落空仍消耗 15⚡ / 进 CD / 消耗行动');
  const logs = (Battle.b.log||[]).flatMap(e=>e.msgs||[]);
  assert(logs.some(x=>String(x.m).includes('落空')), 'T4c 战斗记录写明落空');

  // ===== T5 概率边界：0.49 命中、0.50 落空（>= 判定） =====
  u.hasAttacked = false; u.cds = {}; u.stamina = 100; foe.hp = foe.maxHp;
  Math.random = () => 0.49;
  await Battle.castTargeted(u, sk, foe);
  assert(foe.hp < foe.maxHp, 'T5a 0.49 < 0.5 → 命中');
  u.hasAttacked = false; u.cds = {}; u.stamina = 100; foe.hp = foe.maxHp;
  Math.random = () => 0.5;
  await Battle.castTargeted(u, sk, foe);
  Math.random = realRandom;
  assert(foe.hp===foe.maxHp, 'T5b 0.50 视为落空');

  // ===== T6 射程 4 外目标无效（不扣体力/不进 CD） =====
  u.hasAttacked = false; u.cds = {}; u.stamina = 100;
  const farFoe = Battle.mkZombie('walker', 5, 9, 1);   // 距离 4 > 射程 3
  farFoe.hp = farFoe.maxHp;
  Battle.b.units.push(farFoe);
  const bad = await Battle.castTargeted(u, sk, farFoe);
  assert(bad===false && farFoe.hp===farFoe.maxHp, 'T6a 4 格外目标施放失败且无伤害');
  assert(u.stamina===100 && !u.cds['赌命一击'], 'T6b 失败不扣体力、不进 CD');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
