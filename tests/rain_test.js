/* V380 雨势分级：小雨/中雨/大雨 = 2-4 / 4-6 / 6-8 格河水（不通行、避让单位、保证连通） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const Z = id => DATA.ZONES.find(z=>z.id===id);
const waterCnt = () => Battle.b.terrain.flat().filter(x=>x==='water').length;

(async () => {
  // T1 三档降雨的配置与文案
  const L = DATA.WEATHERS.find(w=>w.id==='lightRain'), M = DATA.WEATHERS.find(w=>w.id==='rain'), H = DATA.WEATHERS.find(w=>w.id==='heavyRain');
  assert(L && M && H && !DATA.WEATHERS.some(w=>w.name==='🌧️ 下雨'), 'T1a 移除旧「下雨」，拆为小雨/中雨/大雨');
  assert(JSON.stringify(L.river)==='[2,4]' && JSON.stringify(M.river)==='[4,6]' && JSON.stringify(H.river)==='[6,8]', 'T1b 河水区间 2-4 / 4-6 / 6-8');
  assert([L,M,H].every(w=>w.desc.includes('河水') && w.desc.includes('不可通行')), 'T1c 三档均说明河水不可通行');
  assert([L,M,H].every(w=>!w.desc.includes('移速')), 'T1d 降雨不再影响移速');

  // T2 雨天不改移速（仍受瘸腿影响）
  g.weather = 'rain';
  const z = Battle.mkZombie('walker', 0, 0, 1);
  assert(Battle.effMove(z)===z.move, 'T2a 中雨丧尸移速不变');
  z.sts = { lame:1 };
  assert(Battle.effMove(z)===Math.max(1,z.move-1), 'T2b 瘸腿仍 -1');

  // T3 晴天不涨水 & rainRange 为空
  g.weather = 'sunny';
  assert(Battle.rainRange()===null, 'T3a 晴天无河水区间');
  const c = Game.createChar('soldier','兵',false); g.chars.push(c);
  UI.teamSelected = [c.id]; c.stamina = 100;
  await Battle.start(Z('market'));
  assert(waterCnt()===Z('market').terrain.water, `T3b 晴天水量 = 区域配方（${waterCnt()}）`);

  // T4 三档雨天：额外河水数量落在对应区间、不淹单位、我方连通、日志提示
  const cases = [['lightRain',2,4],['rain',4,6],['heavyRain',6,8]];
  let allOK = true, stat = [];
  for (const [wid, lo, hi] of cases) {
    let mn = 99, mx = 0;
    for (let i=0;i<8;i++) {
      g.weather = wid;
      UI.teamSelected = [c.id]; c.stamina = 100; c.injured = false;
      await Battle.start(Z('market'));
      const extra = waterCnt() - Z('market').terrain.water;
      mn = Math.min(mn, extra); mx = Math.max(mx, extra);
      if (extra < lo || extra > hi) allOK = false;
      if (Battle.b.units.some(u=>Battle.b.terrain[u.row][u.col]==='water')) allOK = false;
      const reach = Battle.rainReach(Battle.b);
      if (!Battle.b.units.filter(u=>u.side==='ally').every(u=>reach.has(u.uid))) allOK = false;
    }
    stat.push(`${wid}:${mn}-${mx}`);
  }
  assert(allOK, `T4 三档雨天各 8 局均生成对应区间河水且不淹单位、我方连通（${stat.join(' / ')}）`);
  assert(Battle.b.log.some(e=>e.msgs.some(m=>m.m.includes('河水'))), 'T4b 战报提示河水');

  // T5 rainRiver 只淹空地：障碍/箱子/单位原样保留（按指定区间）
  const mkB = () => ({ units:[], terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')), ruins:{} });
  const b = mkB();
  Battle.b = b;
  const ally = { uid:'a1', side:'ally', row:12, col:5, hp:10 };
  const foe = { uid:'e1', side:'enemy', row:0, col:5, hp:10 };
  b.units = [ally, foe];
  b.terrain[12][3] = 'crate'; b.terrain[0][4] = 'ruin'; b.terrain[6][2] = 'barrel';
  const n = Battle.rainRiver(b, [2,4]);
  assert(n >= 2 && n <= 4, `T5a 小雨区间生成 2-4 格河水（${n} 格）`);
  assert(b.terrain[12][5]==='plain' && b.terrain[0][5]==='plain', 'T5b 单位所在格不被淹');
  assert(b.terrain[12][3]==='crate' && b.terrain[0][4]==='ruin' && b.terrain[6][2]==='barrel', 'T5c 箱子/废墟/油桶不被覆盖');
  assert(Battle.rainConnected(b), 'T5d 河水后全体连通');
  const b2 = mkB(); Battle.b = b2;
  assert(Battle.rainRiver(b2, [6,8]) >= 6, 'T5e 大雨区间至少 6 格');

  // T6 雾天仍 -1 射程（不受本次改动影响）
  g.weather = 'fog';
  const u = Battle.mkAlly(c, 5, 5);
  assert(Battle.effRange(u) === Math.max(1, u.range-1), 'T6 雾天射程 -1 保持不变');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.log('TEST ERROR', e); process.exit(1); });
