/* V127 百科「🗺️ 地图」页：7 张地图的门槛/产出/敌情/地形，且全部由 DATA.ZONES 驱动 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

UI.wikiTab = 'map'; UI.openWiki();
const body = elems['wiki-content'].innerHTML;

// T1 分页标签
assert(body.includes("UI.wikiTab='map'") && body.includes('🗺️ 地图'), 'T1 百科新增地图分页标签');
assert(body.includes(`🗺️ 探险地图与敌情（${DATA.ZONES.length} 张）`), 'T2 地图页标题显示总数（V464 新增美食城，共 12 张）');

// T3 七个区域全部列出（含新图）
assert(DATA.ZONES.every(z=>body.includes(z.name)) && body.includes('废弃加油站') && body.includes('林场'),
  'T3 七个区域（含加油站/林场）全部列出');

// T4 产出：危险度星数、主/次产出区间（V270 星级系数折算：林场 d2 ×1.2）
const fw = DATA.ZONES.find(z=>z.id==='forest').main.wood;
assert(body.includes('1⭐') && body.includes('💰 12-20') && body.includes(`🪵 ${Math.round(fw[0]*1.2)}-${Math.round(fw[1]*1.2)}`),
  'T4a 军事基地 4★ / 加油站金币（d1 原值 12-20）/ 林场木材折算区间');
assert(!body.includes('解锁'), 'T4b 地图页不再显示解锁天数');

// T5 敌情：概率构成 + Boss 标注
assert(body.includes('🗺️ 探险地图与敌情') && body.includes('5⭐：暴君变异体'), 'T5a 合并表标注基地 5⭐ 强敌');
assert(!body.includes('敌情与地形'), 'T5a2 敌情与地形独立表格已合并（V388）');
assert(body.includes('长舌丧尸')===false && body.includes('游荡丧尸')===false, 'T5b 敌人类型列已删除（V389，改由「🧟 敌人」页查看）');
assert(!DATA.ZONES.some(z=>body.includes(`${z.count[0]}-${z.count[1]} 只`)), 'T5c 第一列不再显示怪物数量（V389）');

// T5e 合并表布局：列顺序 区域→产出→装备掉落→地形→星级配额（V389 删除敌人构成列）
assert(body.includes('<th>区域</th><th>产出（主要 ＋ 次要）</th><th>装备掉落</th><th>地形</th><th>星级配额</th>'), 'T5e 合并表列顺序 区域/产出/掉落/地形/配额');
assert(body.includes('width:26%') && body.includes('width:20%') && body.includes('width:16%') && body.includes('width:15%') && body.includes('width:23%'), 'T5f 合并表列宽 26/20/16/15/23');
// T5g 星级配额：每个地图每个星级出现几只（V387），且逐星级换行（V389）
assert(body.includes('1⭐×2~3'), 'T5g1 医院 1⭐ 配额 2~3 只');
assert(body.includes('2⭐×7~9'), 'T5g2 废弃金库 2⭐ 配额 7~9 只');
assert(body.includes('3⭐×3~4') && body.includes('4⭐×0~1'), 'T5g3 军事基地 3⭐/4⭐ 配额区间');
assert(body.includes('3⭐×1'), 'T5g4 固定数量星级只显示单个数（×1）');
assert(body.includes('1⭐×2~3<br>2⭐×3<br>3⭐×1'), 'T5g7 不同星级配额分行显示（医院）');
assert(body.includes('物种：🧟 丧尸') && body.includes('物种：🧟 丧尸 ＋ 🗡️ 劫掠者'), 'T5g1b 星级配额列标注物种大类（V461，含混编图）');
assert(body.includes('不限定具体类型'), 'T5g1c 说明：类型不指定，从全局该星级同物种池等概率抽');
assert(body.includes('星级配额') && body.includes('表示 1⭐ 每局 2~3 只'), 'T5g5 配额含义说明');
assert(body.includes('彩蛋：') && body.includes('暴君变异体 20%'), 'T5g6 工厂彩蛋敌人单独标注，不混入配额');
// T5h 第一列简介 ≤40 字（V388）
assert(DATA.ZONES.every(z=>z.brief && z.brief.length<=40), 'T5h1 每个区域都有 ≤40 字的 brief');
assert(DATA.ZONES.every(z=>body.includes(z.brief)), 'T5h2 合并表第一列使用 brief 简介');

// T6 地形配方
assert(body.includes('🛢️</span>20</span>') && body.includes('🌊4'), 'T6 地形配方（加油站油桶红化 20 只/医院积水 4，V334）');

// T6b 装备掉落列（区域掉率直读 + 类型 + 顶级武器标注；表格可左右滚动）
const gearZone = DATA.ZONES.map(z=>Battle.zoneDef(z)).find(Z=>Z.gearDrop && Z.noConsumable);
const gearStr = `<b style="color:var(--txt)">${Math.round(gearZone.gearRate*100)}%</b> 非消耗品装备`;
assert(body.includes('<th>装备掉落</th>') && body.includes('10%</b> 仅武器') && body.includes(gearStr)
  && body.includes('15%</b> 全类型装备') && body.includes('30%</b> 全类型装备') && body.includes('35%</b> 全类型装备') && body.includes('20%</b> 全类型装备'), `T6b 探险地图表含装备掉落列（统一「掉率% + 范围」格式，营地 ${Math.round(gearZone.gearRate*100)}% 非消耗品）`);
assert(body.includes('<span style="color:var(--yellow)">含顶级</span>') && body.includes('<span style="color:var(--txt2)">无顶级</span>') && body.includes('table-scroll'), 'T6c 掉落列统一标注含顶级/无顶级，表格可左右滑动');
assert(!body.includes('装备掉落分层'), 'T6d 探险规则不再重复掉落介绍');

// T7 规则说明（等级/成长规则统一收在敌人页，地图页不再重复）
['8 人', '15⚡', '精品物资箱', '不消耗天数'].forEach(k=>{
  assert(body.includes(k), `T7 规则含「${k}」`);
});
assert(!body.includes('出战平均等级'), 'T7b 地图页不再重复敌人等级公式（已收归敌人页）');

// T8 数据驱动：临时加一张图后自动出现在百科，无需改渲染代码
DATA.ZONES.push({ id:'__tmp__', name:'临时测试区', icon:'🧪', danger:5,
  desc:'测试用', main:{gold:[1,2]}, sub:{food:[1,1]}, count:[1,2], starMix:{1:[1,2]}, species:['zombie'], boss:false,
  terrain:{ water:1 } });
UI.openWiki();
const body2 = elems['wiki-content'].innerHTML;
assert(body2.includes('临时测试区') && body2.includes(`（${DATA.ZONES.length} 张）`), 'T8 新增地图自动出现在百科');
DATA.ZONES.pop();

// T9 敌人页不再重复罗列地图解锁（改为指向地图页）
UI.wikiTab='enemy'; UI.openWiki();
const enemyBody = elems['wiki-content'].innerHTML;
assert(enemyBody.includes('各区域的敌人构成与数量见「🗺️ 地图」页') && !enemyBody.includes('1★ 第 1 天'),
  'T9 敌人页去重并指向地图页');

// T10 战斗页收录天气表（V380：晴/小雨/中雨/大雨/雾/雪，数据驱动自 DATA.WEATHERS）
UI.wikiTab='fight'; UI.openWiki();
const fightBody = elems['wiki-content'].innerHTML;
assert(fightBody.includes('🌤️ 天气') && fightBody.includes('☀️ 晴朗') && fightBody.includes('🌦️ 小雨') && fightBody.includes('🌧️ 中雨') && fightBody.includes('⛈️ 大雨') && fightBody.includes('🌫️ 浓雾') && fightBody.includes('❄️ 下雪'), 'T10a 天气表收录六种天气');
assert(fightBody.includes('攻击范围 -1') && fightBody.includes('移动力 -1') && fightBody.includes('天气每天刷新'), 'T10b 浓雾/下雪效果与刷新规则');
assert(DATA.WEATHERS.find(w=>w.id==='sunny').prob==='40%' && DATA.WEATHERS.find(w=>w.id==='lightRain').prob==='10%' && DATA.WEATHERS.find(w=>w.id==='rain').prob==='10%' && DATA.WEATHERS.find(w=>w.id==='heavyRain').prob==='5%' && DATA.WEATHERS.find(w=>w.id==='fog').prob==='10%' && DATA.WEATHERS.find(w=>w.id==='snow').prob==='10%' && DATA.WEATHERS.find(w=>w.id==='thunderRain').prob==='5%' && DATA.WEATHERS.find(w=>w.id==='lightning').prob==='10%', 'T10c 天气概率数据（晴40 / 小雨10 / 中雨10 / 大雨5 / 雾10 / 雪10 / 雷雨5 / 闪电10）');
assert(fightBody.includes('出现概率') && fightBody.includes('<td>40%</td>') && fightBody.includes('<td>10%</td>') && fightBody.includes('<td>5%</td>'), 'T10d 天气表显示概率列');

// T11 基地防御（尸潮专属地图）：按相同格式并入探险地图表格（V424）
UI.wikiTab='map'; UI.openWiki();
const mapBody = elems['wiki-content'].innerHTML;
assert(mapBody.includes('尸潮专属 · 每 10 天自动进入'), 'T11a 表格内标注基地防御为尸潮专属（每 10 天自动进入）');
assert(mapBody.indexOf('🛡️ 基地防御') > 0 && mapBody.indexOf('🛡️ 基地防御') < mapBody.indexOf('</table>'), 'T11b 基地防御已作为一行并入地图表格（不再是独立卡片）');
assert(mapBody.includes('无法主动前往') && mapBody.includes('中间一行') && mapBody.includes('不可撤离'), 'T11c 首列写明无法前往/工事部署/不可撤离');
assert(mapBody.includes(UI.terrainStr(DATA.HORDE.terrain)) && mapBody.includes('雨天按雨势生成河水'), 'T11d 地形列沿用统一地形图标格式（数据直读 DATA.HORDE）');
assert(mapBody.includes(`数量 = 人数 + ${DATA.HORDE.extra}`) && mapBody.includes('4⭐+'), 'T11e 星级列写明数量规则与各星级概率');
assert(mapBody.includes('守城不掉装备') && mapBody.includes(`💰${DATA.HORDE.gold[0]}-${DATA.HORDE.gold[1]}`), 'T11f 产出/装备列按同一列格式给出');
assert(mapBody.includes(`1⭐${Math.round(DATA.HORDE.starRate[1]*100)}%`) && mapBody.includes(`3⭐${Math.round(DATA.HORDE.starRate[3]*100)}%`), 'T11g 星级列用百分比掷点（与探险的×只数配额区分）');
assert(!mapBody.includes('🛡️ 基地防御（尸潮来袭专用地图）'), 'T11h 旧独立卡片已移除');
UI.openZones();
const zoneList = elems['zone-list'].innerHTML;
assert(zoneList.includes('基地防御') && zoneList.includes('不在下方探险列表'), 'T11i 探险选图页提示基地防御为尸潮专属、不在此列表');
assert(!zoneList.includes('openTeam(\'basedef\')'), 'T11j 基地防御不可被当作探险区域点击进入');
UI.wikiTab='enemy'; UI.openWiki();
const enemyBody2 = elems['wiki-content'].innerHTML;
assert(enemyBody2.includes('尸潮来袭编成') && enemyBody2.includes('游荡丧尸') && enemyBody2.includes('丧尸犬') && enemyBody2.includes('肥胖丧尸') && enemyBody2.includes('长舌丧尸') && enemyBody2.includes('自爆丧尸'), 'T11c 敌人页收录尸潮编成（按星级概率抽取）');
assert(enemyBody2.includes(`基地总人数 + ${DATA.HORDE.extra}`) && enemyBody2.includes('无星级修正') && enemyBody2.includes('27%') && enemyBody2.includes('60%'), 'T11d 编成数量、等级规则与星级概率');
assert(DATA.HORDE.terrain.water===6 && DATA.HORDE.terrain.rubble===8 && DATA.HORDE.terrain.ruin===11 && DATA.HORDE.terrain.forest===5 && DATA.HORDE.terrain.barrel===5 && DATA.HORDE.terrain.iceN===2 && DATA.HORDE.extra===3, 'T11e HORDE 配置锚定（V425 树林/废墟/油桶各 +1）');
assert(DATA.HORDE.starRate[1]===0.27 && DATA.HORDE.starRate[2]===0.60 && DATA.HORDE.starRate[3]===0.10 && DATA.HORDE.starRate[4]===0.03, 'T11f HORDE 星级概率 27/60/10/3');

console.log('--- done ---');
process.exit(0);
