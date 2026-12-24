/* V377 敌人出生深度按地图配置：默认顶部 3 行；V474 起加油站/神庙/商业街/赌场改顶部 5 行 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const rowsOf = id => (DATA.ZONES.find(z=>z.id===id)||{}).spawnRows;

// T1 配置：林场 7 / 金库 6 / 加油站·神庙·商业街·赌场 5，其余默认 3
assert(rowsOf('forest')===7, 'T1a 林场 spawnRows=7');
assert(rowsOf('vault')===6, 'T1b 金库 spawnRows=6');
assert(['gas','temple','street','casino'].every(id=>rowsOf(id)===5), 'T1c 加油站/神庙/商业街/赌场 spawnRows=5（V474）');
const DEFAULT3 = ['market','hospital','camp','factory','foodcourt','base'];
assert(DEFAULT3.every(id=>rowsOf(id)===undefined), 'T1d 其余地图走默认顶部 3 行');

// T2 界面提示：区域卡与百科标注出现范围
elems['zone-list'] = mkEl();
UI.openZones();
const zh = elems['zone-list'].innerHTML;
assert(zh.includes('上方 7 行出现') && zh.includes('上方 6 行出现') && zh.includes('上方 5 行出现'), 'T2a 探索页标注各图出生范围');
UI.wikiTab='map'; UI.openWiki();
const wh = elems['wiki-content'].innerHTML;
assert(wh.includes('林场 顶部 7 行') && wh.includes('废弃金库 顶部 6 行'), 'T2b 百科标注各图出生深度');
assert(['废弃加油站 顶部 5 行','神庙 顶部 5 行','商业街废墟 顶部 5 行','赌场 顶部 5 行'].every(s=>wh.includes(s)), 'T2c 百科标注新增的 4 张 5 行地图');

(async () => {
  const c = Game.createChar('soldier','兵',false); c.stamina=999; c.level=5; g.chars.push(c);
  const maxRow = async zid => {
    UI.teamSelected = [c.id];
    await Battle.start(DATA.ZONES.find(z=>z.id===zid));
    return Math.max(...Battle.b.units.filter(u=>u.side==='enemy').map(u=>u.row));
  };
  const rForest = await maxRow('forest');
  assert(rForest>2 && rForest<=6, `T3a 林场敌人散布在顶部 7 行（最大行 ${rForest}）`);
  const rVault = await maxRow('vault');
  assert(rVault>2 && rVault<=5, `T3b 金库敌人散布在顶部 6 行（最大行 ${rVault}）`);
  // V474：连续开战累计检查，至少有一次落到第 4~5 行
  let deepest = 0;
  for (let i=0;i<12;i++) deepest = Math.max(deepest, await maxRow('gas'));
  assert(deepest>2 && deepest<=4, `T3c 加油站敌人可散布到顶部 5 行（最深行 ${deepest}）`);
  const rMarket = await maxRow('market');
  assert(rMarket<=2, `T3d 超市仍为顶部 3 行（最大行 ${rMarket}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
