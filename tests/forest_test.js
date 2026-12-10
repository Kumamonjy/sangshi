/* V307 树林地形：阻挡通行/不可破坏/可翻找 1 次（金币或木材二选一）；林场配方加入树林并小幅减量其他地形 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const FZ = DATA.ZONES.find(z=>z.id==='forest');

const baseBattle = () => ({ units:[], terrain:[], ruins:{}, fire:{}, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0},
  turn:1, phase:'player', weather:'sunny', stats:{}, log:[], over:false, speed:1, zone:FZ, doubledReward:false });

(async () => {
  // ===== T1 配置与数据驱动 =====
  const F = DATA.TERRAIN.forest;
  assert(F && F.icon==='🌲' && F.walk===false && F.moveCost===0, 'T1a 树林地形定义：阻挡通行');
  assert(Battle.TILES.forest && Battle.TILES.forest.attackable, 'T1b 树林注册为可交互地形（翻找）');
  assert(Battle.HARD_TERRAIN.includes('forest'), 'T1c 树林不可破坏、挡蛮牛冲锋');
  assert(FZ.terrain.forest===19, 'T1d 林场配方含树林×19（V345 +1）');
  assert(FZ.terrain.rubble===4 && FZ.terrain.ruin===5 && FZ.terrain.crate===4 && FZ.terrain.iceN===7 && FZ.terrain.water===5, 'T1e 林场其他地形（V345 石头-1/液氮+1）');
  assert(UI.terrainStr(FZ.terrain).includes('🌲19'), 'T1f 探索页地形配方显示树林（V345 ×19）');

  // ===== T2 生成：树林计入翻找计数 =====
  Battle.b = baseBattle();
  Battle.buildTerrain(Battle.b, FZ);
  let fcnt=0, counted=0;
  for (let r=0;r<Battle.ROWS;r++) for (let c=0;c<Battle.COLS;c++)
    if (Battle.b.terrain[r][c]==='forest') { fcnt++; if ((Battle.b.ruins[r+','+c]||0)===1) counted++; }
  assert(fcnt>0, 'T2a 林场地图实际生成了树林');
  assert(counted===fcnt, 'T2b 每处树林均计入「可翻找 1 次」计数');

  // ===== T3 翻找：金币或木材恰好其一 =====
  Battle.b.ruins = {}; Battle.b.terrain = Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain'));
  Battle.b.terrain[4][4]='forest'; Battle.b.ruins['4,4']=1;
  const sol = Game.createChar('soldier'); Game.g.chars.push(sol);
  const u = Battle.mkAlly(sol, 4, 3);
  Battle.b.units.push(u);
  await Battle.searchRuin(u, 4, 4);
  const got = (Battle.b.loot.gold>0?1:0)+(Battle.b.loot.wood>0?1:0);
  assert(got===1, 'T3a 树林翻找恰好获得金币或木材之一');
  assert(Battle.b.ruins['4,4']===0 && u.hasAttacked, 'T3b 消耗翻找次数与本回合攻击机会');
  u.hasAttacked = false;
  const g0=Battle.b.loot.gold, w0=Battle.b.loot.wood;
  await Battle.searchRuin(u, 4, 4);
  assert(Battle.b.loot.gold===g0 && Battle.b.loot.wood===w0, 'T3c 已翻过的树林不能翻第二次');

  // ===== T3d 掉落数量范围：金币 2-5 / 木材 1-2（V309 下调金币）=====
  let okRange = true;
  for (let i=0;i<20 && okRange;i++) {
    Battle.b.ruins['7,7']=1; Battle.b.terrain[7][7]='forest'; Battle.b.terrain[7][8]='plain';
    const u3 = Battle.mkAlly(sol, 7, 8); Battle.b.units.push(u3);
    Battle.b.loot.gold=0; Battle.b.loot.wood=0;
    await Battle.searchRuin(u3, 7, 7);
    const gv=Battle.b.loot.gold, wv=Battle.b.loot.wood;
    if (!((gv>0 && gv>=2 && gv<=5 && wv===0) || (wv>0 && wv>=1 && wv<=2 && gv===0))) okRange=false;
  }
  assert(okRange, 'T3d 树林掉落范围：金币 2-5 / 木材 1-2');

  // ===== T4 废墟翻找行为不变（回归）=====
  Battle.b.ruins['5,5']=1; Battle.b.terrain[5][5]='ruin'; Battle.b.terrain[5][6]='plain';
  const u2 = Battle.mkAlly(sol, 5, 6); Battle.b.units.push(u2);
  await Battle.searchRuin(u2, 5, 5);
  const kinds = ['gold','food','metal','fabric','med','wood'].filter(k=>Battle.b.loot[k]>(k==='gold'&&g0||0)+(k==='wood'&&w0||0));
  assert(kinds.length>=1, 'T4a 废墟翻找仍随机获得物资');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
