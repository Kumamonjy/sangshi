/* V341 流血单次损失上限 60：高血量单位（如堆血坦克/巨兽）流血结算不再按 6% 无上限放大 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  assert(DATA.STATUSES.bleed.dmgPct===0.06, 'T1 流血系数仍为 6%');

  // T2 常规血量：6% 正常结算（500 血 → 扣 30）
  let b = mkB(); Battle.b = b;
  const civ1 = Game.createChar('soldier','甲',false); Game.g.chars.push(civ1);
  const u1 = Battle.mkAlly(civ1, 4, 4); u1.maxHp = 500; u1.hp = 500; b.units.push(u1);
  Battle.statusDamage(u1, 'bleed', '流血', 60);
  assert(u1.hp===470, `T2 500 血单位流血扣 30（6%）（${500-u1.hp}）`);

  // T3 高血量：单次不超过 60（1500 血 6% = 90 → 扣 60）
  const civ2 = Game.createChar('soldier','乙',false); Game.g.chars.push(civ2);
  const u2 = Battle.mkAlly(civ2, 4, 4); u2.maxHp = 1500; u2.hp = 1500; b.units.push(u2);
  Battle.statusDamage(u2, 'bleed', '流血', 60);
  assert(u2.hp===1440, `T3 1500 血单位流血单次上限 60（${1500-u2.hp}）`);

  // T4 毒/燃不受上限影响（1500 血毒发 = 10% = 150）
  const civ3 = Game.createChar('soldier','丙',false); Game.g.chars.push(civ3);
  const u3 = Battle.mkAlly(civ3, 4, 4); u3.maxHp = 1500; u3.hp = 1500; b.units.push(u3);
  Battle.statusDamage(u3, 'poison', '毒发');
  assert(u3.hp===1350, `T4 中毒无上限：1500 血毒发扣 150（${1500-u3.hp}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
