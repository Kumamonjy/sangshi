/* V438 无通路追击：被废墟/积水/树林完全隔断时，敌人不再原地不动，
   而是按曼哈顿距离贪心贴靠玩家（能靠近一点就靠近一点） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const blank = () => Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain'));
const mkB = terrain => ({ units:[], selected:null, pendingSkill:null, terrain:terrain||blank(),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1,
  zone:DATA.ZONES[0], doubledReward:false, fires:{}, ice:{} });

(async () => {
  const hero = () => Battle.mkAlly({ uid:'p1', name:'幸存者', cls:'civilian', level:1, exp:0, av:'🧍',
    hp:400, maxHp:400, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, 5, 8);

  // ===== T1 完全隔断（一列废墟）：仍朝玩家方向移动 =====
  const t1 = blank();
  for (let r=0;r<Battle.ROWS;r++) t1[r][4] = 'ruin';
  Battle.b = mkB(t1);
  const z = Battle.mkZombie('raider_mug', 5, 1, 1);
  const p = hero();
  Battle.b.units.push(z, p);
  const before = Math.abs(z.col - p.col);
  const moved = await Battle.aiChase(z, [p]);
  assert(moved === true && z.col > 1, `T1a 被封死也会靠近：列 1 → ${z.col}（返回 ${moved}）`);
  assert(Math.abs(z.col - p.col) < before, `T1b 与玩家距离缩短（${before} → ${Math.abs(z.col - p.col)}）`);
  assert(z.col === 3, 'T1c 贴到废墟前一格（col 3）');

  // ===== T2 已经贴到最近处：不再来回抖动 =====
  const again = await Battle.aiChase(z, [p]);
  assert(again === false && z.col === 3, 'T2 无更近的格子时保持不动');

  // ===== T3 有通路时仍走最短路（不被贪心逻辑影响） =====
  Battle.b = mkB(blank());
  const z3 = Battle.mkZombie('raider_mug', 5, 1, 1);
  const p3 = hero();
  Battle.b.units.push(z3, p3);
  const ok3 = await Battle.aiChase(z3, [p3]);
  assert(ok3 === true && z3.col > 1, `T3 空旷地形正常追击（col ${z3.col}）`);

  // ===== T4 整回合 AI：被封死也会挪动（不再整回合空过） =====
  Battle.b = mkB(t1);
  const z4 = Battle.mkZombie('raider_mug', 5, 1, 1);
  const p4 = hero();
  Battle.b.units.push(z4, p4);
  await Battle.zombieAct(z4);
  assert(z4.col > 1, `T4a 被封死的敌人回合内仍会移动（col 1 → ${z4.col}）`);
  const logs = Battle.b.log.map(e=>e.m).join('|');
  assert(!logs.includes('被地形挡住无法接近'), 'T4b 不再因为"无通路"直接放弃行动');

  // ===== T5 相邻石头仍优先砸墙（原有破障逻辑保留） =====
  const t5 = blank();
  for (let r=0;r<Battle.ROWS;r++) t5[r][4] = 'ruin';
  t5[5][2] = 'rubble';                     // 与敌人相邻的石头
  Battle.b = mkB(t5);
  const z5 = Battle.mkZombie('raider_mug', 5, 1, 1);
  const p5 = hero();
  Battle.b.units.push(z5, p5);
  const broke = await Battle.enemyBreakObstacle(z5, [p5]);
  assert(broke === true && Battle.b.terrain[5][2] === 'plain', 'T5 完全封死且相邻有石头时仍会砸墙破障');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
