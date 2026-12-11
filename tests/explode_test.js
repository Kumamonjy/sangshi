/* V320 自爆丧尸：自爆伤害 = 攻击力 × 400%（原固定 80 点）；相邻 1 格、中毒 3 回合、幂等防重复爆炸 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  const cfg = DATA.ZOMBIES.bomber;
  assert(cfg.explodeRate===4 && !cfg.explodeDmg, 'T1 配置 explodeRate:4（400% 攻击力，移除固定 80）');
  assert(cfg.desc.includes('400% 攻击力'), 'T2 图鉴描述含 400% 攻击力');

  const b = mkB(); Battle.b = b;
  const civ = Game.createChar('civilian','民1',false); Game.g.chars.push(civ);
  const a1 = Battle.mkAlly(civ, 3, 4); a1.def = 0; a1.hp = a1.maxHp = 9999; b.units.push(a1);   // 相邻
  const z = Battle.mkZombie('bomber', 3, 3, false); b.units.push(z);
  assert(z.atk > 0, `T3 自爆丧尸攻击力 ${z.atk}`);

  await Battle.explode(z);
  const dmg1 = 9999 - a1.hp;
  assert(dmg1 === Math.round(z.atk * 4), `T4 自爆伤害 = 攻击力×400%（期望 ${Math.round(z.atk*4)}，实际 ${dmg1}）`);
  assert(a1.sts.poison && a1.sts.poison.t===3, 'T5 幸存者陷入中毒 3 回合');

  const hpMid = a1.hp;
  await Battle.explode(z);
  assert(a1.hp === hpMid, 'T6 exploded 幂等：重复调用不再造成伤害');

  const civ2 = Game.createChar('civilian','民2',false); Game.g.chars.push(civ2);
  const a2 = Battle.mkAlly(civ2, 8, 8); a2.hp = a2.maxHp = 9999; b.units.push(a2);
  const z2 = Battle.mkZombie('bomber', 7, 7, false); b.units.push(z2);
  z2.exploded = false;
  await Battle.explode(z2);
  assert(a2.hp === 9999, 'T7 相距 2 格不受波及（范围仍为相邻 1 格）');

  // T8 真实击杀触发（V340 回归：受击濒死路径 applyDamage 内部触发，而非直调 explode）
  const civ3 = Game.createChar('civilian','民3',false); Game.g.chars.push(civ3);
  const a3 = Battle.mkAlly(civ3, 3, 4); a3.def = 0; a3.hp = a3.maxHp = 9999; b.units.push(a3);
  const z3 = Battle.mkZombie('bomber', 3, 3, false); b.units.push(z3);
  await Battle.applyDamage(a3, z3, z3.maxHp, false, 1, '测试斩杀');
  const dmg3 = 9999 - a3.hp;
  assert(z3.exploded && dmg3 === Math.round(z3.atk*4), `T8 受击击杀触发自爆（伤害 ${dmg3} = 攻×400%）`);
  // T9 毒发/燃烧结算路径（V340 回归：tickStatuses 内触发条件同步 explodeRate）
  const civ4 = Game.createChar('civilian','民4',false); Game.g.chars.push(civ4);
  const a4 = Battle.mkAlly(civ4, 3, 4); a4.def = 0; a4.hp = a4.maxHp = 9999; b.units.push(a4);
  const z4 = Battle.mkZombie('bomber', 3, 3, false); b.units.push(z4);
  z4.sts.poison = { t: 99, val: 9999 }; z4.hp = 1;   // 毒按百分比结算，压到 1 血确保致死
  Battle.tickStatuses('enemy');
  assert(z4.exploded && (9999 - a4.hp) === Math.round(z4.atk*4), `T9 毒发身亡触发自爆（伤害 ${9999-a4.hp}）`);

  // T10 V348 自爆波及地形：相邻桶连锁引爆（含斜角）+ 相邻瓦砾炸碎为石头物资箱
  const civ5 = Game.createChar('civilian','民5',false); Game.g.chars.push(civ5);
  const a5 = Battle.mkAlly(civ5, 10, 10); a5.hp = a5.maxHp = 9999; b.units.push(a5);
  const z5 = Battle.mkZombie('bomber', 3, 5, false); b.units.push(z5);
  b.terrain[4][5] = 'barrel';    // 相邻油桶（正交）
  b.terrain[2][5] = 'rubble';    // 相邻石头（正交）
  b.terrain[4][4] = 'rubble';    // 相邻石头（斜角）
  await Battle.applyDamage(a5, z5, z5.maxHp, false, 1, '测试斩杀2');
  await Battle.sleep(900);   // 自爆为异步触发（不 await）：等连锁引爆与瓦砾清除完成
  assert(!Battle.isBarrelLike(b.terrain[4][5]), 'T10a 相邻油桶被自爆连锁引爆');
  assert(b.terrain[2][5]==='stonebox' && b.terrain[4][4]==='stonebox', 'T10b 相邻瓦砾被炸碎为石头物资箱（含斜角）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
