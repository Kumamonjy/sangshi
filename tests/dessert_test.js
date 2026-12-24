/* V472 厨房新增甜品🍮/蛋糕🍰：分别消耗 3/5 食物，恢复「体力+生命」双属性；
   罐头恢复量 35 → 25 体力；技能新增 healAmt 字段，doRegen 一并结算 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const [s1, s2] = g.chars;
const mkB = () => ({ units:[], selected:null, pendingSkill:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  // ===== T1 数据定义 =====
  const D = DATA.EQUIPS.dessert, C = DATA.EQUIPS.cake;
  assert(D && D.name==='甜品' && D.icon==='🍮' && D.slot==='item' && D.consumable && D.food, 'T1a 甜品：食品类消耗品');
  assert(D.campUse.st===15 && D.campUse.hp===30, 'T1b 甜品营地效果：+15⚡ +30❤️');
  assert(D.skill.regenAmt===15 && D.skill.healAmt===30 && D.skill.range===1 && D.skill.includeSelf && D.skill.equipSkill, 'T1c 甜品技能：1 格内友方（含自己）+15⚡ +30❤️');
  assert(C && C.name==='蛋糕' && C.icon==='🍰' && C.food && C.campUse.st===30 && C.campUse.hp===50, 'T1d 蛋糕：+30⚡ +50❤️');
  assert(C.skill.regenAmt===30 && C.skill.healAmt===50, 'T1e 蛋糕技能：+30⚡ +50❤️');
  assert(DATA.EQUIPS.cannedfood.skill.regenAmt===25 && DATA.EQUIPS.cannedfood.campUse.st===25, 'T1f 罐头恢复 35 → 25⚡');

  // ===== T2 厨房生产：材料 / 体力 / 入包 =====
  assert(DATA.PRODUCE.dessert.mats.food===3 && DATA.PRODUCE.cake.mats.food===5, 'T2a 甜品 3🍞 / 蛋糕 5🍞');
  assert(DATA.PRODUCE.dessert.building==='kitchenLv' && DATA.PRODUCE.cake.building==='kitchenLv', 'T2b 均为厨房制造');
  g.res.gold = 1000; g.res.food = 20;
  Game.buildKitchen();
  const cook = Game.createChar('chef', '面点师');
  g.chars.push(cook);
  Game.assignKitchen(cook.id);
  const food0 = g.res.food, st0 = cook.stamina;
  Game.produce('dessert');
  assert(g.res.food===food0-3 && cook.stamina===st0-10, `T2c 做甜品扣 3🍞 + 10⚡（${g.res.food}/${cook.stamina}）`);
  assert(g.bagInst.filter(e=>e.id==='dessert').length===1, 'T2d 甜品入包');
  Game.produce('cake');
  assert(g.res.food===food0-8 && cook.stamina===st0-20, `T2e 做蛋糕扣 5🍞 + 10⚡（${g.res.food}/${cook.stamina}）`);
  assert(g.bagInst.filter(e=>e.id==='cake').length===1, 'T2f 蛋糕入包');
  // 食物不足拦截
  g.res.food = 4;
  Game.produce('cake');
  assert(g.bagInst.filter(e=>e.id==='cake').length===1, 'T2g 食物不足 5 份拒绝做蛋糕');
  g.res.food = 20;

  // ===== T3 战斗：同一技能回体力 + 回生命 =====
  const me = Battle.mkAlly(s1, 5, 5);
  Battle.b = mkB();
  Battle.b.units = [me]; Battle.b.selected = me;
  me.item = { id:'dessert', count:2 };
  me.skills = [DATA.EQUIPS.dessert.skill];
  me.stamina = 100; me.maxStamina = 150; me.hp = 100; me.maxHp = 300;
  Battle.b.pendingSkill = me.skills[0];
  await Battle.doRegen(me, me);
  assert(me.stamina===115 && me.hp===130, `T3a 甜品 +15⚡ +30❤️（${me.stamina}/${me.hp}）`);
  assert(me.item.count===1, 'T3b 消耗 1 份甜品');
  // 上限截断：生命只补到 maxHp
  me.hp = 290; me.stamina = 145;
  Battle.b.pendingSkill = me.skills[0];
  await Battle.doRegen(me, me);
  assert(me.stamina===150 && me.hp===300, 'T3c 体力/生命均按上限截断');

  // ===== T4 目标集：生命不满即可选（V472 放宽） =====
  const m2 = Battle.mkAlly(s2, 5, 5);
  Battle.b = mkB();
  Battle.b.units = [m2]; Battle.b.selected = m2;
  m2.item = { id:'dessert', count:1 };
  m2.skills = [DATA.EQUIPS.dessert.skill];
  m2.stamina = m2.maxStamina; m2.hp = m2.maxHp - 40;
  Battle.pickSkill(0);
  assert((Battle.b.targetSet||[]).some(p=>p[0]===5 && p[1]===5), 'T4a 体力满但生命不满 → 仍可作为目标');
  m2.hp = m2.maxHp;
  Battle.b.mode = null; Battle.b.targetSet = null; Battle.b.pendingSkill = null;
  Battle.pickSkill(0);
  assert(!(Battle.b.targetSet||[]).length, 'T4b 体力与生命皆满 → 无可选目标');

  // ===== T5 营地使用：双恢复，满状态不消耗 =====
  Game.addEquip('cake', 1);
  const c0 = g.chars[0]; c0.injured = false;
  c0.hp = Game.effHp(c0) - 200; c0.stamina = 10;
  const bag0 = Game.bagCount('cake');
  Game.useItemCamp('cake', c0.id);
  assert(c0.stamina===40 && c0.hp===Game.effHp(c0)-150, `T5a 营地吃蛋糕：+30⚡ +50❤️（${c0.stamina}/${c0.hp}）`);
  assert(Game.bagCount('cake')===bag0-1, 'T5b 消耗 1 个蛋糕');
  c0.hp = Game.effHp(c0); c0.stamina = Game.effSt(c0);
  Game.useItemCamp('cake', c0.id);
  assert(Game.bagCount('cake')===bag0-1, 'T5c 状态全满 → 不消耗');

  // ===== T6 接口与百科 =====
  assert(UI.skillBrief(DATA.EQUIPS.cake.skill).includes('+30⚡ +50❤️'), 'T6a 技能摘要同时显示体力与生命');
  assert(UI.equipDesc(DATA.EQUIPS.dessert).startsWith('<b>吃甜品</b>') && UI.equipDesc(DATA.EQUIPS.dessert).includes('15 点体力与 30 点生命'), 'T6b 效果说明自动生成');
  UI.wikiTab = 'equip'; UI.wikiEquipSlot = 'food'; UI.openWiki();
  const foodHtml = elems['wiki-content'].innerHTML;
  assert(foodHtml.includes('🍮 甜品') && foodHtml.includes('🍰 蛋糕'), 'T6c 食品分类收录甜品/蛋糕');
  assert(foodHtml.includes('厨房做甜品：3🍞') && foodHtml.includes('厨房做蛋糕：5🍞'), 'T6d 获取途径显示食物材料');
  assert(!/厨房做(甜品|蛋糕)：[^<]*⚡/.test(foodHtml), 'T6e 获取途径不显示制造体力');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
