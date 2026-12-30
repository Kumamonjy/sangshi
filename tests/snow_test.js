/* V503 天气：晴40/小雨10/中雨10/大雨5/雾10/雪10/雷雨5/闪电10 + 下雪天所有单位移动力 -1（最低为1）+ 射程不受下雪影响 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // T1 天气表配置
  const W = DATA.WEATHERS;
  assert(W.length===8 && W.map(w=>w.id).join()==='sunny,lightRain,rain,heavyRain,fog,snow,thunderRain,lightning', 'T1a 天气表八种：晴/小雨/中雨/大雨/雾/雪/雷雨/闪电（V503）');
  assert(W.find(w=>w.id==='sunny').prob==='40%' && W.find(w=>w.id==='lightRain').prob==='10%' && W.find(w=>w.id==='rain').prob==='10%'
    && W.find(w=>w.id==='heavyRain').prob==='5%' && W.find(w=>w.id==='fog').prob==='10%' && W.find(w=>w.id==='snow').prob==='10%'
    && W.find(w=>w.id==='thunderRain').prob==='5%' && W.find(w=>w.id==='lightning').prob==='10%', 'T1b 概率 40/10/10/5/10/10/5/10（合计 100%）');
  assert(W.find(w=>w.id==='snow').desc.includes('移动力 -1'), 'T1c 下雪描述含移动力-1');

  // T2 过夜掷点：结果必属八类（含三档降雨与雷电两档）
  const seen = new Set();
  for (let i=0;i<60;i++){ g.res.food = 5000; g.hordeDone = g.day; await Game.nextDay(); seen.add(g.weather); }
  assert([...seen].every(id=>['sunny','lightRain','rain','heavyRain','fog','snow','thunderRain','lightning'].includes(id)), `T2 过夜天气掷点必属八类（观测：${[...seen].join('/')}）`);

  // T3 下雪移动力 -1（最低为 1）
  g.weather = 'snow';
  assert(Battle.effMove({ move:3, row:5, col:5 })===2, 'T3a 移动 3 → 2');
  assert(Battle.effMove({ move:2, row:5, col:5, sts:{ lame:{} } })===1, 'T3b 瘸腿+下雪叠加 → 钳制为 1');
  assert(Battle.effMove({ move:1, row:5, col:5 })===1, 'T3c 移动 1 → 仍为 1（最低为1）');

  // T4 下雪不影响射程；浓雾照常 -1 且移动力不变
  assert(Battle.effRange({ range:3 })===3, 'T4a 下雪不改变射程');
  g.weather = 'fog';
  assert(Battle.effRange({ range:3 })===2 && Battle.effMove({ move:3, row:5, col:5 })===3, 'T4b 浓雾射程-1 且移动力不变');
  g.weather = 'sunny';

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
