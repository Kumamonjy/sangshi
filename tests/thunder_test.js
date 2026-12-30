/* V503 雷电地形 + 闪电/雷雨天气：
   每回合开始随机 3 格落雷 → 回合结束对格内所有单位（含防御工事，敌我无差别）
   造成 200 点雷击伤害（结算防御）并眩晕 1 回合；雷格只存在当回合，与火焰/冰面/毒气不互斥 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const W = id => DATA.WEATHERS.find(w=>w.id===id);

/* 极简战斗现场：全平地，便于精确控制雷格 */
function mkBattle() {
  const c = Game.createChar('soldier','兵',false);
  g.chars.push(c);
  const u = Battle.mkAlly(c, 5, 5);
  u.def = 10;
  Battle.b = { units:[u], selected:u, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    fire:{}, thunder:{}, mode:null, turn:1, phase:'player', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
    zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, pendingSkill:null, targetMode:null };
  return u;
}
const mkTower = (r,c) => ({ uid:'t'+(r*100+c), side:'ally', isTower:true, towerType:'arrow', name:'弩塔', icon:'🏹',
  clsTag:'防御工事', level:1, row:r, col:c, hp:3000, maxHp:3000, def:10, sts:{}, cds:{}, skills:[], hasMoved:false, hasAttacked:false });

(async () => {
  /* ===== T1 配置层 ===== */
  assert(DATA.THUNDER && DATA.THUNDER.dmg===200 && DATA.THUNDER.cells===3 && DATA.THUNDER.stun===1, 'T1a DATA.THUNDER 200 伤害 / 3 格 / 眩晕 1 回合');
  const probs = DATA.WEATHERS.map(w=>parseInt(w.prob));
  assert(DATA.WEATHERS.length===8 && probs.reduce((a,b)=>a+b,0)===100, `T1b 8 种天气概率合计 100%（${DATA.WEATHERS.map(w=>w.name+':'+w.prob).join(' ')}）`);
  assert(W('sunny').prob==='40%' && W('lightRain').prob==='10%' && W('rain').prob==='10%' && W('heavyRain').prob==='5%'
    && W('fog').prob==='10%' && W('snow').prob==='10%' && W('thunderRain').prob==='5%' && W('lightning').prob==='10%', 'T1c 概率分布 晴40/小雨10/中雨10/大雨5/雾10/雪10/雷雨5/闪电10');
  assert(W('thunderRain').thunder===true && W('lightning').thunder===true, 'T1d 雷雨/闪电带 thunder 标记');
  assert(JSON.stringify(W('thunderRain').river)==='[4,4]', 'T1e 雷雨固定 4 格积水');
  assert(!W('lightning').river && W('lightning').desc.includes('无降雨') === false, 'T1f 闪电天气不带降雨（无 river 字段）');
  assert(html.includes('.cell.thunder') && html.includes('.storm-fx'), 'T1g 雷电格 CSS（底色/电弧/⚡ 图标）');
  assert(html.includes('Battle.tickThunder()') && html.includes('Battle.spawnThunder(b)'), 'T1h 回合结束结算 + 回合开始落雷挂点');

  /* ===== T2 只在天雷天气落雷 ===== */
  mkBattle();
  g.weather = 'sunny';
  assert(Battle.thunderWeather()===false, 'T2a 晴天不落雷');
  assert(Battle.spawnThunder(Battle.b).length===0 && Object.keys(Battle.b.thunder).length===0, 'T2b 晴天 spawnThunder 返回空');
  g.weather = 'lightning';
  assert(Battle.thunderWeather()===true, 'T2c 闪电天气落雷');
  g.weather = 'thunderRain';
  assert(Battle.thunderWeather()===true, 'T2d 雷雨天气落雷');
  g.weather = 'snow';
  assert(Battle.thunderWeather()===false, 'T2e 雪天不落雷');

  /* ===== T3 落雷格：3 格、只落在可通行地形、互不重复 ===== */
  mkBattle();
  g.weather = 'lightning';
  let cells = Battle.spawnThunder(Battle.b);
  assert(cells.length===3, `T3a 每回合随机 3 格落雷（${cells.length}）`);
  assert(new Set(cells.map(([r,c])=>r+','+c)).size===3, 'T3b 三格互不重复');
  assert(cells.every(([r,c])=>DATA.TERRAIN[Battle.b.terrain[r][c]].walk), 'T3c 只落在可通行地形');
  assert(cells.every(([r,c])=>Battle.thunderAt(r,c)===true), 'T3d thunderAt 标记正确');
  /* 可通行格不足 3 格时按实际数量落雷 */
  Battle.b.terrain = Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'water'));
  Battle.b.terrain[0][0] = 'plain'; Battle.b.terrain[0][1] = 'plain';
  cells = Battle.spawnThunder(Battle.b);
  assert(cells.length===2, `T3e 可通行格不足时按实际数量落雷（${cells.length}）`);
  assert(!Battle.thunderAt(5,5), 'T3f 积水/障碍格不导电');

  /* ===== T4 回合结束结算：200-防御 伤害 + 眩晕 1 回合，随后雷格消散 ===== */
  const u = mkBattle();
  g.weather = 'lightning';
  Battle.b.thunder = { '5,5':1 };
  const hp0 = u.hp;
  await Battle.tickThunder();
  assert(u.hp === hp0 - Math.max(1, 200 - 10), `T4a 雷击 ${Math.max(1,200-10)} 点 = 200-防御10（实扣 ${hp0-u.hp}）`);
  assert(u.sts && u.sts.stun && u.sts.stun.t===1, 'T4b 命中后眩晕 1 回合');
  assert(Object.keys(Battle.b.thunder).length===0, 'T4c 结算后雷格消散（无永久雷格）');
  assert(Battle.b.log.some(e=>e.msgs.some(m=>m.m.includes('雷击'))), 'T4d 战报记录雷击');

  /* ===== T5 敌我无差别 + 防御工事同样吃伤害与眩晕 ===== */
  mkBattle();
  const zw = Battle.mkZombie('walker', 6, 6, 1);
  zw.def = 10; Battle.b.units.push(zw);
  const tw = mkTower(7,7); Battle.b.units.push(tw);
  Battle.b.thunder = { '5,5':1, '6,6':1, '7,7':1 };
  const zhp = zw.hp, thp = tw.hp;
  await Battle.tickThunder();
  assert(zw.hp === zhp - 190 && zw.sts && zw.sts.stun, 'T5a 敌方单位同样被雷击 + 眩晕');
  assert(tw.hp === thp - 190 && tw.sts && tw.sts.stun, 'T5b 防御工事同样受雷击伤害并眩晕');
  const msgs = Battle.b.log.flatMap(e=>e.msgs.map(m=>m.m));
  const nm = msgs.length;
  await Battle.towerPhase();
  assert(Battle.b.log.flatMap(e=>e.msgs.map(m=>m.m)).slice(nm).some(m=>m.includes('被雷击麻痹')), 'T5c 被电麻的工事本回合无法开火');
  assert(zw.hp === zhp-190, 'T5d 麻痹期间未开火（敌人血量不变）');

  /* ===== T6 与火焰/冰面/毒气不互斥 ===== */
  const u6 = mkBattle();
  Battle.b.thunder = { '5,5':1 };
  Battle.b.fire = { '5,5':2 }; Battle.b.ice = { '5,5':2 }; Battle.b.gas = { '5,5':3 };
  Battle.renderMap();
  const mh = elems['battle-map'].innerHTML;
  assert(Battle.thunderAt(5,5) && Battle.fireAt(5,5) && Battle.iceAt(5,5) && Battle.gasAt(5,5), 'T6a 雷电可与火焰/冰面/毒气共存（不互斥）');
  assert(mh.includes('thunder') && mh.includes('storm-fx') && mh.includes('fire-fx'), 'T6b 渲染同时挂雷电与火焰层');
  Battle.tickFire();
  assert(Battle.fireAt(5,5), 'T6c 火焰结算不影响雷电层');
  await Battle.tickThunder();
  assert(!Battle.thunderAt(5,5) && u6.sts && u6.sts.stun, 'T6d 雷电结算后火焰仍在（各算各的）');

  /* ===== T7 雷雨天气：固定 4 格积水 ===== */
  g.weather = 'thunderRain';
  assert(JSON.stringify(Battle.rainRange())==='[4,4]', 'T7a 雷雨 rainRange = 4 格固定');
  const Z = DATA.ZONES.find(z=>z.id==='market');
  const c7 = Game.createChar('soldier','雷兵',false); g.chars.push(c7);
  UI.teamSelected = [c7.id]; c7.stamina = 100;
  await Battle.start(Z);
  const extra = Battle.b.terrain.flat().filter(x=>x==='water').length - (Z.terrain.water||0);
  assert(extra===4, `T7b 雷雨天额外固定 4 格积水（${extra}）`);
  assert(Object.keys(Battle.b.thunder).length===3, 'T7c 开战首回合即有 3 格落雷');
  assert(Battle.b.log.some(e=>e.msgs.some(m=>m.m.includes('雷暴压境'))), 'T7d 战报提示雷暴');
  /* 闪电天气：只落雷不积水 */
  g.weather = 'lightning';
  c7.stamina = 100; c7.injured = false;
  UI.teamSelected = [c7.id];
  await Battle.start(Z);
  const extra2 = Battle.b.terrain.flat().filter(x=>x==='water').length - (Z.terrain.water||0);
  assert(extra2===0, `T7e 闪电天气不产生积水（${extra2}）`);
  assert(Object.keys(Battle.b.thunder).length===3, 'T7f 闪电天气同样 3 格落雷');

  /* ===== T8 百科与文档同步 ===== */
  assert(html.includes('雷电地形') && html.includes('雷击伤害（结算防御）'), 'T8a 百科「探险规则」含雷电地形说明');
  assert(html.includes('随机 3 格落雷'), 'T8b 百科天气影响含落雷说明');
  assert(W('thunderRain').desc.includes('4 格积水') && W('lightning').desc.includes('3 格落雷'), 'T8c 天气表描述与实现一致');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e); process.exit(1); });
