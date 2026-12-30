/* V464 新增 3★ 地图「美食城」🍜：食物主产出（×1.5 实发 24~36，全图最高）+ 20% 装备掉率 +
   专属消耗品「罐头」（仅搜索 25% / 开箱 20% 产出，不可打造）；纯丧尸（V465：2★×3~4 / 3★×4~5，共 7~9 只） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const Z = DATA.ZONES.find(z=>z.id==='foodcourt');
const mkB = () => ({ units:[], selected:null, pendingSkill:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

// ===== T1 地图数据 =====
assert(Z && Z.name==='美食城' && Z.icon==='🍜' && Z.danger===3, 'T1a 美食城：3★ 地图');
assert(JSON.stringify(Z.main)===JSON.stringify({food:[16,24]}), 'T1b 主产出 = 食物 16~24（原始值）');
assert(Z.sub.gold[0]===18 && Z.sub.gold[1]===28 && Z.sub.med[0]===2, 'T1c 副产出 = 金币 18~28 + 药物 2~4');
assert(Z.dropRate===0.20 && !Z.gearDrop, 'T1d 装备掉率 20%（3★ 中偏低，用产出换装备）');
assert(JSON.stringify(Z.species)===JSON.stringify(['zombie']) && Object.keys(Z.starMix).join(',')==='2,3', 'T1e 纯丧尸，只有 2★/3★ 名额');
const sumMix = Object.values(Z.starMix).reduce((s,[a,b])=>[s[0]+a, s[1]+b], [0,0]);
assert(Z.count[0]===sumMix[0] && Z.count[1]===sumMix[1], `T1f count(${Z.count}) 与星级配额合计(${sumMix}) 一致`);
assert(Z.starMix[3][0]===4 && Z.starMix[3][1]===5, 'T1g 3★ 名额 4~5 只（V465 上调）');
// V484 地形减负：毒气桶 6→3、积水 4→2
assert(Z.terrain.toxic===3 && Z.terrain.water===2, 'T1h 毒气桶 3 / 积水 2（V484 下调）');
assert(Z.terrain.barrel===9 && Z.terrain.crate===10, 'T1i 油桶 9 / 物资箱 10 保持不变');

// ===== T2 产出折算：3★ ×1.5 =====
const mainStr = UI.lootRangeStr(Z.main, Z.danger);
assert(mainStr==='🍞 24-36', `T2a 食物实发区间 24~36（实际「${mainStr}」）`);
assert(Battle.starMult(3)===1.5, 'T2b 3★ 产出系数 ×1.5');
const mkt = DATA.ZONES.find(z=>z.id==='market');
assert(Z.main.food[0]*1.5 > mkt.main.food[1], 'T2c 单次食物产出显著高于 1★ 超市');

// ===== T3 刷怪：纯丧尸、仅 2★/3★、数量与配额一致 =====
const cand2 = Battle.zoneStarPool(Battle.zoneDef(Z), 2), cand3 = Battle.zoneStarPool(Battle.zoneDef(Z), 3);
assert(!('1' in Z.starMix) && !('4' in Z.starMix), 'T3a 配额只有 2★/3★（无 1★/4★ 名额）');
assert(cand2.every(k=>DATA.ZOMBIES[k].species==='zombie') && cand3.every(k=>DATA.ZOMBIES[k].species==='zombie'), 'T3b 候选全是丧尸（不混劫掠者）');
let bad = 0, counts = [];
for (let i=0;i<30;i++) {
  const b = mkB(); Battle.b = b;
  Battle.spawnEnemies(b, Battle.zoneDef(Z), 1, 0);
  const foes = b.units.filter(u=>u.side==='enemy');
  counts.push(foes.length);
  foes.forEach(u=>{ const z=DATA.ZOMBIES[u.zombieType]; if (z.species!=='zombie' || (z.star!==2 && z.star!==3)) bad++; });
}
assert(bad===0, 'T3c 30 场采样全部为 2★/3★ 丧尸');
assert(counts.every(n=>n>=7 && n<=9), `T3d 每场 7~9 只（实测 ${counts.join('/')}）`);

// ===== T4 专属消耗品「罐头」 =====
const C = DATA.EQUIPS.cannedfood;
assert(C && C.name==='罐头' && C.icon==='🥫' && C.slot==='item' && C.consumable, 'T4a 罐头注册为消耗品');
assert(C.campUse.st===25, 'T4b 营地使用 +25⚡（V472 由 35 下调）');
assert(C.skill.regenAmt===25 && C.skill.includeSelf && C.skill.type==='regen', 'T4c 技能「开罐充饥」：1 格内友方 +25⚡（含自己）');
assert(!DATA.RECIPES.some(r=>r.id==='cannedfood') && !DATA.PRODUCE.cannedfood, 'T4d 不可打造 / 不可生产（仅地图产出）');
assert(JSON.stringify(Z.searchDrop)===JSON.stringify({ids:'cannedfood', rate:0.15}), 'T4e 搜索发现 15%（V466）');
assert(JSON.stringify(Z.crateSpecial)===JSON.stringify({ids:'cannedfood', rate:0.20}), 'T4f 物资箱 20%');
assert(!DATA.TOP_EQUIPS.includes('cannedfood'), 'T4g 消耗品不进顶级装备分层表');
Game.addEquip('cannedfood', 2);
assert((g.bagInst||[]).filter(e=>e.id==='cannedfood').length===2, 'T4h 可获得并进入背包');

// ===== T5 百科：地图行 / 搜索发现 / 装备页 / 消耗品计数 =====
UI.wikiTab='map'; UI.openWiki();
const mapHtml = elems['wiki-content'].innerHTML;
assert(mapHtml.includes('🍜 美食城') && mapHtml.includes('🍞 24-36'), 'T5a 地图页收录美食城与实发区间');
assert(mapHtml.includes('搜索 <b>15%</b> 得罐头') && mapHtml.includes('物资箱 <b>20%</b> 开出罐头'), 'T5b 地图页写明罐头获取途径');
assert(mapHtml.includes('20%</b> 全类型装备'), 'T5c 装备掉落列显示 20% 全类型');
UI.wikiTab='equip'; UI.openWiki();
const eqHtml = elems['wiki-content'].innerHTML;
assert(eqHtml.includes('罐头') && eqHtml.includes('开罐充饥</b>'), 'T5d 装备图鉴收录罐头技能');
assert(DATA.EQUIPS.cannedfood && Object.values(DATA.EQUIPS).filter(e=>e.consumable).length===14, 'T5e 消耗品共 14 种（V472 新增甜品/蛋糕）');

// ===== T6 百科「食品」独立分类（V467）=====
assert(DATA.EQUIPS.bread.food===true && DATA.EQUIPS.cannedfood.food===true, 'T6a 面包/罐头标记为食品');
assert(Object.values(DATA.EQUIPS).filter(e=>e.food).every(e=>e.slot==='item' && e.consumable), 'T6b 食品均为消耗品');
UI.wikiEquipSlot='food'; UI.openWiki();
const foodHtml = elems['wiki-content'].innerHTML;
assert(foodHtml.includes('🍞 食品') && foodHtml.includes('面包') && foodHtml.includes('罐头') && !foodHtml.includes('绷带'), 'T6c 食品页签只列面包/罐头');
// V468：食品不再写「消耗品 · 不提供属性」，获取途径也不列制造体力
assert(!foodHtml.includes('不提供属性'), 'T6e 食品说明不再写「消耗品 · 不提供属性」');
assert(foodHtml.includes('厨房烤面包') && foodHtml.includes('2🍞') && !foodHtml.includes('10⚡'), 'T6f 食品获取途径只列材料（2🍞），不显示制造体力');
assert(UI.equipDesc(DATA.EQUIPS.bread).startsWith('<b>吃面包</b>'), 'T6g 面包说明以技能段开头（通用说明已剥离）');
assert(UI.equipDesc(DATA.EQUIPS.bandage).includes('绷带'), 'T6h 非食品消耗品说明不受影响');
// V471 部位列：食品只写「食品」，不再叠一行「消耗品」
assert(foodHtml.includes('<td>🥖 面包</td><td>食品</td>') && foodHtml.includes('<td>🥫 罐头</td><td>食品</td>'), 'T6i 食品部位列只写「食品」');
assert(!/<td>[^<]*<\/td><td>食品<br>/.test(foodHtml), 'T6j 食品部位列不再附加「消耗品」');
UI.wikiEquipSlot='item'; UI.openWiki();
const itemHtml = elems['wiki-content'].innerHTML;
assert(itemHtml.includes('绷带') && !itemHtml.includes('🥖 面包'), 'T6d 道具页签不再混入食品');

console.log('--- done ---');
process.exit(0);
