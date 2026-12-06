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

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
