/* V383 自爆丧尸：自爆伤害 = 攻击力 × 400%；范围改为周围一圈（含斜角 8 格，与油桶一致）；中毒 3 回合、幂等防重复爆炸 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  const cfg = DATA.ZOMBIES.bomber;
  assert(cfg.explodeRate===4 && !cfg.explodeDmg, 'T1 配置 explodeRate:4（400% 攻击力，移除固定 80）');
  assert(cfg.desc.includes('400% 攻击力') && cfg.desc.includes('周围一圈') && cfg.desc.includes('8 格'), 'T2 图鉴描述含 400% 攻击力与周围一圈 8 格');

  const b = mkB(); Battle.b = b;
  const civ = Game.createChar('civilian','民1',false); Game.g.chars.push(civ);
  const a1 = Battle.mkAlly(civ, 3, 4); a1.def = 0; a1.hp = a1.maxHp = 9999; b.units.push(a1);   // 相邻（正交）
  const z = Battle.mkZombie('bomber', 3, 3, false); b.units.push(z);
  assert(z.atk > 0, `T3 自爆丧尸攻击力 ${z.atk}`);

  await Battle.explode(z);
  const dmg1 = 9999 - a1.hp;
  assert(dmg1 === Math.round(z.atk * 4), `T4 自爆伤害 = 攻击力×400%（期望 ${Math.round(z.atk*4)}，实际 ${dmg1}）`);
  assert(a1.sts.poison && a1.sts.poison.t===3, 'T5 幸存者陷入中毒 3 回合');

  // T5b 斜角同样被波及（V383：范围由正交 4 格扩为周围一圈 8 格）
  const civD = Game.createChar('civilian','民D',false); Game.g.chars.push(civD);
  const aD = Battle.mkAlly(civD, 4, 4); aD.def = 0; aD.hp = aD.maxHp = 9999; b.units.push(aD);
  const zD = Battle.mkZombie('bomber', 3, 3, false); b.units.push(zD);
  await Battle.explode(zD);
  assert(9999 - aD.hp === Math.round(zD.atk*4), `T5b 斜角相邻角色被波及（伤害 ${9999-aD.hp}）`);

  const hpMid = a1.hp;
  await Battle.explode(z);
  assert(a1.hp === hpMid, 'T6 exploded 幂等：重复调用不再造成伤害');

  const civ2 = Game.createChar('civilian','民2',false); Game.g.chars.push(civ2);
  const a2 = Battle.mkAlly(civ2, 9, 8); a2.hp = a2.maxHp = 9999; b.units.push(a2);
  const z2 = Battle.mkZombie('bomber', 7, 7, false); b.units.push(z2);
  z2.exploded = false;
  await Battle.explode(z2);
  assert(a2.hp === 9999, 'T7 相隔 2 格（切比雪夫距离 2）不受波及');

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

  // T11 V357 燃烧身亡同样引爆并清除相邻石头（此前只有毒发路径会引爆）
  const civ6 = Game.createChar('civilian','民6',false); Game.g.chars.push(civ6);
  const a6 = Battle.mkAlly(civ6, 3, 4); a6.def = 0; a6.hp = a6.maxHp = 9999; b.units.push(a6);
  const z6 = Battle.mkZombie('bomber', 3, 3, false); b.units.push(z6);
  b.terrain[2][3] = 'rubble'; b.terrain[3][2] = 'rubble';
  z6.sts.burn = { t: 5 }; z6.hp = 1;
  Battle.tickStatuses('enemy');
  await Battle.sleep(400);
  assert(z6.exploded && (9999 - a6.hp) === Math.round(z6.atk*4), `T11a 燃烧身亡触发自爆（伤害 ${9999-a6.hp}）`);
  assert(b.terrain[2][3]==='stonebox' && b.terrain[3][2]==='stonebox', 'T11b 燃烧身亡的自爆同样清除相邻石头');

  // T12 V357 固定伤害技能击杀同样触发自爆并清除石头（此前 fixedDmg 分支只计击杀）
  const zFar = Battle.mkZombie('walker', 0, 10, false); zFar.hp = 9999; zFar.maxHp = 9999; b.units.push(zFar);   // 保留活敌，避免提前结算战斗
  const civ7 = Game.createChar('nurse','护7',false); Game.g.chars.push(civ7);
  const a7 = Battle.mkAlly(civ7, 6, 6); a7.def = 0; a7.stamina = 100; b.units.push(a7);
  const z7 = Battle.mkZombie('bomber', 6, 5, false); z7.hp = 5; b.units.push(z7);
  b.terrain[5][5] = 'rubble'; b.terrain[7][5] = 'rubble';
  const skFixed = { name:'注射毒药', cost:0, cd:0, type:'attack', shape:'target', fixedDmg:10, range:1 };
  await Battle.execSkill(a7, { sk: skFixed, target: z7 });
  await Battle.sleep(400);
  assert(z7.exploded, 'T12a 固定伤害技能击杀自爆丧尸同样引爆');
  assert(b.terrain[5][5]==='stonebox' && b.terrain[7][5]==='stonebox', 'T12b 该自爆同样清除相邻石头');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
