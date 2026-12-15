/* V377 敌人出生深度按地图配置：默认顶部 3 行，林场 7 行、废弃金库 6 行 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

// T1 配置：仅林场/金库扩展出生行数，其余保持默认 3
assert(DATA.ZONES.find(z=>z.id==='forest').spawnRows===7, 'T1a 林场 spawnRows=7');
assert(DATA.ZONES.find(z=>z.id==='vault').spawnRows===6, 'T1b 金库 spawnRows=6');
assert(DATA.ZONES.filter(z=>z.id!=='forest'&&z.id!=='vault').every(z=>z.spawnRows===undefined), 'T1c 其余地图走默认顶部 3 行');

// T2 界面提示：区域卡与百科标注出现范围
elems['zone-list'] = mkEl();
UI.openZones();
const zh = elems['zone-list'].innerHTML;
assert(zh.includes('上方 7 行出现') && zh.includes('上方 6 行出现'), 'T2a 探索页标注林场/金库出生范围');
UI.wikiTab='map'; UI.openWiki();
const wh = elems['wiki-content'].innerHTML;
assert(wh.includes('林场 顶部 7 行') && wh.includes('废弃金库 顶部 6 行'), 'T2b 百科标注各图出生深度');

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
  const rMarket = await maxRow('market');
  assert(rMarket<=2, `T3c 超市仍为顶部 3 行（最大行 ${rMarket}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
