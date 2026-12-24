/* V460 技能文案统一：冷却（与体力消耗）由字段自动生成，说明正文重复的「冷却 N 回合」「消耗 N 体力」自动剥离
   覆盖：职业技能表 / 敌人图鉴 / 装备图鉴 / 人物信息 —— 全部走 UI.skillLine / UI.equipDesc */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const strip = h => String(h).replace(/<[^>]+>/g, '');

// ===== T1 寒颤触碰冷却 3 → 2 =====
const chill = DATA.ZOMBIES.chiller.skills[0];
assert(chill.name === '寒颤触碰' && chill.cd === 2, `T1a 寒颤触碰冷却 2 回合（实际 ${chill.cd}）`);

// ===== T2 skillLine 统一格式 =====
const line = strip(UI.skillLine(DATA.EQUIPS.pistol.skill));
assert(line.startsWith('精准点射（冷却 3 回合 · 消耗 25⚡）：'), `T2a 名称（冷却·消耗）：说明（${line.slice(0, 30)}）`);
assert((line.match(/冷却/g) || []).length === 1, 'T2b 冷却只出现一次（原文重复已剥离）');
assert((line.match(/消耗/g) || []).length === 1, 'T2c 体力消耗只出现一次');
assert(!/〔|（冷却 \d+ 回合）$/.test(line), 'T2d 无残留重复冷却片段');

const enemyLine = strip(UI.skillLine(chill, { cost:false }));
assert(enemyLine === '寒颤触碰（冷却 2 回合）：对 1 格内一名敌人造成 110% 攻击力的伤害，并使其冰冻 1 回合（无法行动）',
  `T2e 敌方技能无体力标注（${enemyLine}）`);

// ===== T3 全量检查：所有技能都能生成「冷却」字样且不重复 =====
const allSkills = [
  ...Object.values(DATA.CLASSES).flatMap(C => (C.skills || [C.skill]).filter(Boolean)),
  ...Object.values(DATA.ZOMBIES).flatMap(Z => (Z.skills || (Z.skill ? [Z.skill] : []))),
  ...Object.values(DATA.EQUIPS).map(e => e.skill).filter(Boolean),
];
const badCd = allSkills.filter(sk => !strip(UI.skillLine(sk)).includes(`冷却 ${sk.cd} 回合`));
assert(badCd.length === 0, `T3a 全部 ${allSkills.length} 个技能都带「冷却 N 回合」（异常：${badCd.map(s=>s.name).join('、')}）`);
const badDup = allSkills.filter(sk => (strip(UI.skillBody(sk)).match(/冷却/g) || []).length > 0);
assert(badDup.length === 0, `T3b 说明正文不再重复写冷却（异常：${badDup.map(s=>s.name).join('、')}）`);

// ===== T4 装备说明：技能段自动生成，不再出现「自带技能「X」…（冷却 N 回合）」 =====
const pd = strip(UI.equipDesc(DATA.EQUIPS.pistol));
assert(pd.includes('精准点射（冷却 3 回合 · 消耗 25⚡）') && !pd.includes('自带技能'), `T4a 手枪说明自动生成技能段（${pd}）`);
assert((pd.match(/冷却/g) || []).length === 1, 'T4b 手枪说明冷却只出现一次');
const sd = strip(UI.equipDesc(DATA.EQUIPS.stunbaton));
assert(sd.includes('电击（冷却 3 回合') && sd.indexOf('电击') < sd.indexOf('警用装备'), 'T4c 技能段在备注之前');
const plain = strip(UI.equipDesc(DATA.EQUIPS.cshoes));
assert(plain === DATA.EQUIPS.cshoes.desc, 'T4d 无技能装备说明保持不变');

// ===== T5 百科三处渲染统一 =====
UI.wikiTab = 'cls'; UI.openWiki();
let body = elems['wiki-content'].innerHTML;
const csk = (DATA.CLASSES.soldier.skills || [DATA.CLASSES.soldier.skill])[0];
assert(body.includes(`${csk.name}</b>`) && body.includes(`冷却 ${csk.cd} 回合 · 消耗 ${csk.cost}⚡`), 'T5a 职业技能表用统一格式');
assert(!body.includes('（CD '), 'T5b 职业技能表不再使用「CD n」写法');

UI.wikiTab = 'enemy'; UI.openWiki();
body = elems['wiki-content'].innerHTML;
assert(body.includes('寒颤触碰</b>') && body.includes('（冷却 2 回合）'), 'T5c 敌人图鉴显示寒颤触碰冷却 2 回合');
assert(!body.includes('（CD '), 'T5d 敌人图鉴不再使用「CD n」写法');

UI.wikiTab = 'equip'; UI.wikiEquipSlot = 'weapon'; UI.openWiki();
body = elems['wiki-content'].innerHTML;
assert(body.includes('精准点射</b>') && body.includes('冷却 3 回合 · 消耗 25⚡'), 'T5e 装备图鉴显示技能冷却与消耗');
assert(!body.includes('自带技能「'), 'T5f 装备图鉴不再手写「自带技能…」段');

console.log('--- done ---');
process.exit(0);
