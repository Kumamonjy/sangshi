/* V375 新增 2★ 地图「废弃金库」：金币主产 / 废墟石头多 / 油桶液氮少 / 丧尸+劫掠者混编 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

const V = DATA.ZONES.find(z=>z.id==='vault');
assert(V && V.danger===2, 'T1 废弃金库为 2★ 地图');
assert(V.main.gold && Object.keys(V.main).length===1 && V.main.gold[0]>=30, 'T2 主要产出仅金币且丰厚');

const species = new Set(Object.keys(V.pool).map(k=>(DATA.ZOMBIES[k]||{}).species));
assert(species.has('zombie') && species.has('raider'), 'T3 敌人同时含丧尸与劫掠者');
assert(V.starMix[2] && V.starMix[2][0]>=3, 'T4 以 2★ 敌人为主');

// 地形：无积水，石头/废墟多，物资箱更多，油桶/液氮桶少
assert(!V.terrain.water && V.terrain.rubble>=15 && V.terrain.ruin>=14 && V.terrain.crate>=9 && V.terrain.barrel<=5 && V.terrain.iceN<=4, 'T5 无积水、较多石头废墟与物资箱、少量油桶与液氮桶');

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
  assert(cnt('crate')===9 && cnt('rubble')===18 && cnt('ruin')===16 && cnt('barrel')===5 && cnt('iceN')===4 && cnt('water')===0, `T7 战场按配方生成（箱${cnt('crate')}/石${cnt('rubble')}/墟${cnt('ruin')}/桶${cnt('barrel')}/氮${cnt('iceN')}/水${cnt('water')}）`);
  const es = Battle.b.units.filter(u=>u.side==='enemy');
  assert(es.length>=7 && es.length<=9, `T8 敌人数 7~9（${es.length}）`);
  assert(es.every(u=>V.pool[u.zombieType]), 'T9 敌人全部来自本图概率池');
  assert(Battle.b.zLevel===1, `T10 2★ 地图等级修正 -1（Lv.1 队伍 → ${Battle.b.zLevel}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
