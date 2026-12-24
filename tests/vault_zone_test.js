/* V378 废弃金库：纯 2★ 劫掠者据点 / 金币主产 / 物资箱与油桶各 +2 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

const V = DATA.ZONES.find(z=>z.id==='vault');
assert(V && V.danger===2, 'T1 废弃金库为 2★ 地图');
assert(V.main.gold && Object.keys(V.main).length===1 && V.main.gold[0]>=30, 'T2 主要产出仅金币且丰厚');

// V461 只声明星级 + 物种大类：2★ 名额 × 7~9 只，类型从全局 2★ 劫掠者里等概率抽
assert(JSON.stringify(V.species)==='["raider"]' && !V.pool, 'T3 只声明劫掠者大类（无按类型加权的地图池）');
assert(Battle.zoneStarPool(V, 2).every(k=>DATA.ZOMBIES[k].species==='raider') && Battle.zoneStarPool(V, 2).length===4, 'T3b 2★ 候选 = 全局 4 种 2★ 劫掠者');
assert(JSON.stringify(V.starMix)==='{"2":[7,9]}' && V.count[0]===7 && V.count[1]===9, 'T4b 星级配额仅 2★、数量 7~9');

// 地形：无积水，石头/废墟多，物资箱更多（11），油桶 7、液氮桶少
assert(!V.terrain.water && V.terrain.rubble>=15 && V.terrain.ruin===14 && V.terrain.crate===11 && V.terrain.barrel===7 && V.terrain.iceN<=4, 'T5 无积水、废墟 14、物资箱 11、油桶 7、少量液氮桶');

// 探索界面区域卡
elems['zone-list'] = mkEl();
UI.openZones();
const zh = elems['zone-list'].innerHTML;
assert(zh.includes('废弃金库') && zh.includes('主要产出') && zh.includes('💰'), 'T6 探索界面列出新图与金币主产');

(async () => {
  const c = Game.createChar('soldier','兵',false); c.stamina=100; g.chars.push(c);
  UI.teamSelected = [c.id];
  await Battle.start(V);
  const cnt = t => Battle.b.terrain.flat().filter(x=>x===t).length;
  assert(cnt('crate')===11 && cnt('rubble')===18 && cnt('ruin')===14 && cnt('barrel')===7 && cnt('iceN')===4 && cnt('water')===0, `T7 战场按配方生成（箱${cnt('crate')}/石${cnt('rubble')}/墟${cnt('ruin')}/桶${cnt('barrel')}/氮${cnt('iceN')}/水${cnt('water')}）`);
  const es = Battle.b.units.filter(u=>u.side==='enemy');
  assert(es.length>=7 && es.length<=9, `T8 敌人数 7~9（${es.length}）`);
  assert(es.every(u=>Battle.zoneStarPool(V, 2).includes(u.zombieType)), 'T9 敌人全部来自 2★ 劫掠者候选池');
  assert(es.every(u=>DATA.ZOMBIES[u.zombieType].species==='raider' && DATA.ZOMBIES[u.zombieType].star===2), 'T9b 实战敌人均为 2★ 劫掠者');
  assert(Battle.b.zLevel===1, `T10 2★ 地图等级修正 -1（Lv.1 队伍 → ${Battle.b.zLevel}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
