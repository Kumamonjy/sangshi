/* V371 百科方案 B：7 页结构（玩法/营地/地图/角色/装备/战斗/敌人）+ 去重 + 事实文案 */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const body = t => { UI.wikiTab = t; UI.openWiki(); return elems['wiki-content'].innerHTML; };

// ===== T1 分页结构：7 个 tab，状态并入战斗、天赋并入角色、建筑独立成营地 =====
const play = body('play');
const tabs = ['play','camp','map','cls','equip','fight','enemy'].map(id=>`UI.wikiTab='${id}'`);
assert(tabs.every(s=>play.includes(s)), 'T1a 8 个分页入口齐全');
['📖 玩法','🏠 营地','🗺️ 地图','🧍 角色','🧰 装备','⚔️ 战斗','🧟 敌人','🤝 友军'].forEach(n=>assert(play.includes(n), `T1b 分页标签含「${n}」`));
assert(!play.includes("UI.wikiTab='status'") && !play.includes("UI.wikiTab='talent'"), 'T1c 旧「状态」「天赋」分页已移除');
assert((play.match(/class="wiki-tab( |")/g)||[]).length===8, 'T1d 分页按钮数量 = 8');

// ===== T2 玩法页：只留目标/循环/存档，建筑与工事移出 =====
assert(play.includes('🎯 游戏目标') && play.includes('🔄 生存循环') && play.includes('💾 存档说明'), 'T2a 玩法页保留目标/循环/存档');
assert(!play.includes('🏠 营地建筑') && !play.includes('🏰 防御工事') && !play.includes('🧰 装备与工坊'), 'T2b 建筑/工事/装备段已移出玩法页');

// ===== T3 营地页：建筑表内嵌介绍，删除重复「建筑详情 / 工事详情」 =====
const camp = body('camp');
assert(camp.includes('🏠 营地建筑') && camp.includes('🏰 防御工事'), 'T3a 营地页含建筑与工事');
assert(camp.includes('<th>产出</th>') && camp.includes('<th>要点</th>') && camp.includes('厨师当值 -50⚡/日'), 'T3b 建筑介绍内嵌表格（要点列，V410 精简）');
assert(camp.includes('固定自动射击') && camp.includes('固定弩机'), 'T3c 工事介绍内嵌表格（desc 直读）');
assert(!camp.includes('建筑详情') && !camp.includes('工事详情'), 'T3d 重复的详情段已删除');

// ===== T4 角色页：职业 + 技能 + 先天/后天能力；技能冷却不再写死 3 回合 =====
const cls = body('cls');
assert(cls.includes('🧍 职业基础属性') && cls.includes('先天天赋一览') && cls.includes('后天能力（收藏室研读）'), 'T4a 角色页含职业/先天/后天能力');
assert(!cls.includes('冷却3回合') && cls.includes('由技能数据自动生成'), 'T4b 冷却由技能字段生成，不硬编码');
assert(Object.values(DATA.CLASSES).every(C => {
  const sk = (C.skills || [C.skill]).filter(Boolean)[0];
  return !sk || cls.includes(`冷却 ${sk.cd} 回合`);
}), 'T4c 各职业技能标注自身冷却（V460 统一格式）');
assert(cls.includes('（见下方「先天天赋一览」）'), 'T4d 天赋指引指向本页');

// ===== T5 战斗页：战斗规则 + 状态 + 天气 + 地形（原状态页并入） =====
const fight = body('fight');
assert(fight.includes('⚔️ 战斗规则') && fight.includes('🧪 战斗状态') && fight.includes('🌤️ 天气') && fight.includes('🗺️ 地形说明'), 'T5a 战斗页四段齐全');
assert(fight.includes('禁锢') && fight.includes('冰冻') && fight.includes('❄️'), 'T5b 状态表完整（含禁锢/冰冻）');
assert(!fight.includes('undefined'), 'T5c 状态触发时机无 undefined');

// ===== T6 敌人页：删除与地图页重复的构成表，保留尸潮编成 =====
const enemy = body('enemy');
assert(enemy.includes('敌人图鉴'), 'T6a 敌人图鉴保留');
assert(!enemy.includes('敌人构成（星级 × 数量区间）'), 'T6b 已删除与地图页重复的构成表');
assert(enemy.includes('各区域的敌人构成与数量见「🗺️ 地图」页'), 'T6c 改为指向地图页');
assert(enemy.includes('尸潮来袭编成') && enemy.includes('27%') && enemy.includes('60%'), 'T6d 尸潮编成按星级概率');
assert(!enemy.includes('2★ 主力池') && !enemy.includes('额外增加'), 'T6e 旧尸潮文案已清除');

// ===== T7 事实文案：撤离结算 / 装备位 / 击杀赏金 =====
const map = body('map');
assert(fight.includes('拾取物资与击杀赏金减半') && map.includes('拾取物资与击杀赏金减半'), 'T7a 撤离：拾取与赏金减半');
assert(!fight.includes('保留已拾取物资但无通关奖励') && !map.includes('保留已拾取物资但无通关奖励'), 'T7b 旧「保留物资」表述已删除');
assert(play.includes('撤离时赏金减半'), 'T7c 击杀赏金：撤离减半、失败照常');
const equip = body('equip');
assert(equip.includes('7 个装备位') && equip.includes('1 个道具位') && !equip.includes('6 个装备槽位'), 'T7d 装备位 = 7 + 1 道具位');
assert(map.includes('工事部署') && map.includes('阵地中间一行'), 'T7e 尸潮工事部署位置明确');

// ===== T8 玩家可见文本无版本号 =====
['play','camp','map','cls','equip','fight','enemy'].forEach(t=>{
  assert(!/V\d{3}/.test(body(t)), `T8 玩家可见文本无版本号（${t}）`);
});

console.log('--- done ---');
process.exit(0);
