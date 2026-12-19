/* V420 战斗行动防重入：普攻连点不再同一回合打两次；敌人 AI 计划技能失效时兜底普攻；禁锢不再被追击移动 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const mkB = () => ({ units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  mode:null, turn:1, phase:'player', weather:'rain', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, fire:{}, ice:{}, gas:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  // ===== T1 连点普攻：同一次行动只结算一次 =====
  Battle.b = mkB();
  const c1 = Game.createChar('civilian','小虎'); c1.talents = []; Game.applyTalents(c1); Game.recalc(c1); g.chars.push(c1);
  const u = Battle.mkAlly(c1, 5, 5); Battle.b.units.push(u);
  u.critRate = 0; u.hasAttacked = false; u.hasMoved = false; u.atk = 100;
  const foe = Battle.mkZombie('walker', 5, 6, 1); foe.hp = foe.maxHp = 9999; foe.def = 0; Battle.b.units.push(foe);
  const dmg = Math.max(1, Math.round(Battle.effAtk(u) - Battle.effDef(foe)));
  const hp0 = foe.hp;
  const p1 = Battle.doAttack(u, foe);          // 模拟玩家连点两下：第一次还在动画中
  const p2 = Battle.doAttack(u, foe);
  assert(u.hasAttacked === true, 'T1a 攻击入口立即锁定「已攻击」（不再等动画结束）');
  await Promise.all([p1, p2]);
  assert(foe.hp === hp0 - dmg, `T1b 连点两次只造成一次伤害（-${hp0-foe.hp}，期望 -${dmg}）`);
  assert(Battle.b.log.flatMap(e=>e.msgs).filter(x=>x.m.includes('攻击')).length <= 2, 'T1c 只产生一次攻击日志');

  // ===== T2 连点时的流血只结算一次 =====
  Battle.b = mkB();
  const u2 = Battle.mkAlly(c1, 5, 5); Battle.b.units.push(u2);
  u2.critRate = 0; u2.hasAttacked = false; u2.atk = 100; u2.hp = u2.maxHp = 500; u2.sts = { bleed:{ t:3 } };
  const foe2 = Battle.mkZombie('walker', 5, 6, 1); foe2.hp = foe2.maxHp = 9999; foe2.def = 0; Battle.b.units.push(foe2);
  const a1 = Battle.doAttack(u2, foe2), a2 = Battle.doAttack(u2, foe2);
  await Promise.all([a1, a2]);
  const bleeds = Battle.b.log.flatMap(e=>e.msgs).filter(x=>x.m.includes('流血')).length;
  assert(bleeds === 1, `T2 连点只触发一次流血结算（${bleeds} 次）`);

  // ===== T3 castTargeted 返回是否真正施放（供 AI 兜底判断） =====
  Battle.b = mkB();
  const lk = Battle.mkZombie('licker', 5, 5, 9); Battle.b.units.push(lk);
  const c2 = Game.createChar('civilian','阿兰'); c2.talents = []; Game.applyTalents(c2); Game.recalc(c2); g.chars.push(c2);
  const ally = Battle.mkAlly(c2, 5, 8); ally.hp = ally.maxHp = 500; Battle.b.units.push(ally);
  const sk = DATA.ZOMBIES.licker.skills[0];
  const ok = await Battle.castTargeted(lk, sk, ally);
  assert(ok === true && ally.hp < ally.maxHp, 'T3a 正常目标：技能施放成功并返回 true');
  const far = Battle.mkAlly(c2, 10, 10); far.hp = far.maxHp = 500; Battle.b.units.push(far);
  lk.cds = {}; lk.hasAttacked = false;
  const ok2 = await Battle.castTargeted(lk, sk, far);
  assert(ok2 === false && far.hp === far.maxHp, 'T3b 越程目标：返回 false（AI 可据此兜底普攻）');

  // ===== T4 长舌丧尸：3 格内有敌人一定出手（技能 CD 中也普攻） =====
  Battle.b = mkB();
  const lk2 = Battle.mkZombie('licker', 5, 5, 9); Battle.b.units.push(lk2);
  const c3 = Game.createChar('civilian','建国'); c3.talents = []; Game.applyTalents(c3); Game.recalc(c3); g.chars.push(c3);
  const t4 = Battle.mkAlly(c3, 5, 8); t4.hp = t4.maxHp = 500; Battle.b.units.push(t4);
  lk2.cds = { '长舌捆绑': 2 };   // 技能冷却中
  const hp4 = t4.hp;
  await Battle.zombieAct(lk2);
  assert(t4.hp < hp4, `T4 长舌丧尸技能 CD 中仍会普攻（-${hp4-t4.hp}）`);

  // ===== T5 禁锢的丧尸不再被追击逻辑偷偷移动 =====
  Battle.b = mkB();
  const lk3 = Battle.mkZombie('licker', 5, 5, 9); Battle.b.units.push(lk3);
  const c4 = Game.createChar('civilian','淑仪'); c4.talents = []; Game.applyTalents(c4); Game.recalc(c4); g.chars.push(c4);
  const t5 = Battle.mkAlly(c4, 11, 9); t5.hp = t5.maxHp = 500; Battle.b.units.push(t5);
  lk3.sts = { root:{ t:2 } };
  const pos0 = [lk3.row, lk3.col];
  const moved = await Battle.aiChase(lk3, [t5]);
  assert(moved === false && lk3.row===pos0[0] && lk3.col===pos0[1], 'T5 禁锢中不被追击移动（仍原地攻击/施法）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
