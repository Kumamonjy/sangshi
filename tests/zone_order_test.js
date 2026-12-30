/* V493 地图排序：外出探险与百科地图页均按危险度从低到高（同星级保持配置顺序） */
const { setup, assert } = require('./_helper.js');
const { DATA, UI, elems } = setup();
const ZONES = DATA.ZONES;
const sorted = ZONES.slice().sort((a,b)=>(a.danger||2)-(b.danger||2));
const firstId = ZONES[0].id;

const seq = (html, names) => {
  let last = -1;
  return names.every(n=>{ const i = html.indexOf(n, last+1); if (i <= last) return false; last = i; return true; });
};

/* 探险页全部：整体升序 */
UI.zoneFilter = 0; UI.openZones();
assert(seq(elems['zone-list'].innerHTML, sorted.map(z=>z.name)), 'T1 外出探险默认按星级从低到高');

/* 同星级保持原配置顺序 */
[1,2,3,4].forEach(st=>{
  UI.zoneFilter = st; UI.openZones();
  const names = ZONES.filter(z=>(z.danger||2)===st).map(z=>z.name);
  assert(seq(elems['zone-list'].innerHTML, names), `T2 ${st}⭐ 筛选后同星级保持配置顺序`);
});

/* 百科地图页：表格区域升序 */
UI.zoneFilter = 0; UI.wikiTab = 'map'; UI.openWiki();
const wiki = Object.values(elems).map(e=>e.innerHTML||'').join('');
const from = wiki.indexOf('探险地图与敌情');
assert(from >= 0, 'T3 百科地图页存在');
assert(seq(wiki.slice(from), sorted.map(z=>z.name)), 'T4 百科地图表格按星级从低到高');

/* 不修改原始数据顺序 */
assert(ZONES[0].id === firstId, 'T5 排序使用副本，不改动 DATA.ZONES');

console.log('--- done ---');
process.exit(0);
