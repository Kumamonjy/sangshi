/* V384 敌人破障：仅当被障碍完全隔断时，用普通攻击砸开相邻石头（不发技能、不留物资箱、优先离角色最近的一块） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

const allyAt = (b, r, c) => { const ch = Game.createChar('civilian','民'+r+c,false); Game.g.chars.push(ch); const a = Battle.mkAlly(ch, r, c); a.hp = a.maxHp = 9999; b.units.push(a); return a; };

(async () => {
  // ===== T1 完全被石头围死 + 无目标 → 砸开「离角色最近」的一块 =====
  let b = mkB(); Battle.b = b;
  allyAt(b, 5, 10);
  const z = Battle.mkZombie('walker', 5, 5, 1); b.units.push(z);
  b.terrain[4][5]='rubble'; b.terrain[6][5]='rubble'; b.terrain[5][4]='rubble'; b.terrain[5][6]='rubble';
  assert(Battle.isSealedOff(z, b.units.filter(u=>u.side==='ally')), 'T1a 判定为被完全隔断');
  await Battle.aiAct(z, b.units.filter(u=>u.side==='ally'));
  assert(b.terrain[5][6]==='plain', 'T1b 砸开离角色最近的石头 (5,6)');
  assert(b.terrain[5][4]==='rubble' && b.terrain[4][5]==='rubble' && b.terrain[6][5]==='rubble', 'T1c 其余石头保持原样');
  assert(!b.terrain.flat().includes('stonebox') && b.loot.metal===0, 'T1d 敌方破障不留下石头物资箱/金属');
  assert(z.hasAttacked===true, 'T1e 破障消耗本回合攻击');

  // ===== T2 未被完全隔断（有缺口）→ 只绕路，不拆石头 =====
  b = mkB(); Battle.b = b;
  allyAt(b, 5, 10);
  const z2 = Battle.mkZombie('walker', 5, 5, 1); b.units.push(z2);
  b.terrain[4][5]='rubble'; b.terrain[6][5]='rubble'; b.terrain[5][6]='rubble';   // (5,4) 留缺口
  assert(!Battle.isSealedOff(z2, b.units.filter(u=>u.side==='ally')), 'T2a 存在缺口时不算被隔断');
  await Battle.aiAct(z2, b.units.filter(u=>u.side==='ally'));
  assert(b.terrain[5][6]==='rubble' && b.terrain[5][4]==='plain', 'T2b 有路可绕时不拆石头');
  assert(z2.row!==5 || z2.col!==5, `T2c 沿缺口绕行（移动到 ${z2.row},${z2.col}）`);

  // ===== T3 相邻没有石头（被废墟/水隔断）→ 不产生任何破坏 =====
  b = mkB(); Battle.b = b;
  allyAt(b, 5, 10);
  const z3 = Battle.mkZombie('walker', 5, 5, 1); b.units.push(z3);
  b.terrain[4][5]='ruin'; b.terrain[6][5]='ruin'; b.terrain[5][4]='ruin'; b.terrain[5][6]='ruin';
  await Battle.aiAct(z3, b.units.filter(u=>u.side==='ally'));
  assert(b.terrain[4][5]==='ruin' && b.terrain[5][6]==='ruin', 'T3 废墟不可拆，保持原样');

  // ===== T4 贴身能打到角色时优先攻击角色，不拆石头 =====
  b = mkB(); Battle.b = b;
  const a4 = allyAt(b, 5, 6);
  const z4 = Battle.mkZombie('walker', 5, 5, 1); b.units.push(z4);
  b.terrain[5][6]='plain'; b.terrain[6][5]='rubble'; b.terrain[4][5]='rubble'; b.terrain[5][4]='rubble';
  await Battle.aiAct(z4, b.units.filter(u=>u.side==='ally'));
  assert(a4.hp < 9999, 'T4a 有可攻击角色时正常普攻');
  assert(b.terrain[6][5]==='rubble' && b.terrain[4][5]==='rubble', 'T4b 不浪费行动拆石头');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
