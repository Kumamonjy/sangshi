/* V421 蛮牛冲锋撞桶：路径/落点上遇到油桶·毒气桶·液氮桶 → 当场引爆并把冲锋停在桶格；
   原目标本回合不吃伤害与眩晕，蛮牛自己承受爆炸。AI 评估里撞桶只值 1 分（远低于正常攻击），
   所以只有当它完全够不着人时才会去撞桶。 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const realRandom = Math.random;

const mkField = units => ({
  units, selected:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, fire:{}, ice:{}, gas:{}, over:false,
  subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES.find(z=>z.id==='factory'), doubledReward:false,
  pendingSkill:null, targetMode:null,
});
const mkChar = (cls,name,r,c) => { const ch=Game.createChar(cls,name,false); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };
const logs = () => Battle.b.log.flatMap(e=>e.msgs).map(x=>x.m).join(' | ');
const sk = DATA.ZOMBIES.bull.skills[0];

(async () => {
  // ===== T1 AI 评估：撞桶只给 1 分，远低于正常冲锋 =====
  const a1 = mkChar('civilian','靶子A', 5, 5);
  const bull = Battle.mkZombie('bull', 5, 2, 1);
  Battle.b = mkField([a1, bull]);
  let plan = Battle.aiSkillDamage(bull, sk, [a1]);
  assert(plan && plan.total > 1, `T1a 无桶时冲锋按正常伤害估值（${plan && plan.total}）`);

  Battle.b.terrain[5][3] = 'barrel';   // 路径上（落点）放油桶
  plan = Battle.aiSkillDamage(bull, sk, [a1]);
  assert(plan && plan.total === 1 && plan.land[0] === 5 && plan.land[1] === 3, 'T1b 撞桶计划只值 1 分且以桶格为落点');

  // 有能正常命中的目标时，AI 不会选择"撞桶"这条线
  const a2 = mkChar('civilian','靶子B', 4, 2);   // 蛮牛上方贴身
  Battle.b.units.push(a2);
  const plan2 = Battle.aiPlanZombie(bull, [a1, a2], false);
  const hitBarrelLine = plan2 && plan2.act && plan2.act.type === 'skill' && plan2.act.cast && plan2.act.cast.target === a1;
  assert(plan2 && !hitBarrelLine, 'T1c 有别的目标可打时，不会去撞桶（撞桶只有最后手段才选）');
  Battle.b.units.pop();

  // ===== T2 实战：撞油桶 → 桶爆、停在桶格、目标不吃伤害与眩晕、蛮牛受伤 =====
  Battle.b = mkField([a1, bull]);
  bull.row = 5; bull.col = 2; bull.hp = bull.maxHp; bull.sts = {}; bull.cds = {};
  a1.hp = a1.maxHp; a1.sts = {};
  Battle.b.terrain[5][3] = 'barrel';
  Math.random = () => 0.99;   // 不暴击
  const hpA = a1.hp, hpZ = bull.hp;
  await Battle.execSkill(bull, { sk, target:a1, land:[5,4] });
  Math.random = realRandom;
  assert(bull.row === 5 && bull.col === 3, `T2a 冲锋停在油桶格（${bull.row},${bull.col}）`);
  assert(Battle.b.terrain[5][3] !== 'barrel', 'T2b 油桶被撞爆（地形不再是桶）');
  assert(a1.hp === hpA && !a1.sts.stun, 'T2c 原目标不吃伤害、不被眩晕（冲锋已中断）');
  assert(bull.hp < hpZ, `T2d 蛮牛自己承受爆炸（${hpZ}→${bull.hp}）`);
  assert(bull.sts.burn, 'T2e 爆炸给蛮牛附加燃烧');
  assert(logs().includes('撞上了油桶') && logs().includes('冲锋被打断'), 'T2f 战斗记录写明撞击与中断');

  // ===== T3 液氮桶：同样中断冲锋，蛮牛冰冻 =====
  Battle.b = mkField([a1, bull]);
  bull.row = 5; bull.col = 2; bull.hp = bull.maxHp; bull.sts = {}; bull.cds = {};
  a1.hp = a1.maxHp; a1.sts = {};
  Battle.b.terrain[5][3] = 'iceN';
  Math.random = () => 0.99;
  const hpA3 = a1.hp, hpZ3 = bull.hp;
  await Battle.execSkill(bull, { sk, target:a1, land:[5,4] });
  Math.random = realRandom;
  assert(bull.row === 5 && bull.col === 3 && Battle.b.terrain[5][3] !== 'iceN', 'T3a 撞液氮桶同样停在桶格并炸掉桶');
  assert(a1.hp === hpA3 && !a1.sts.stun, 'T3b 原目标不吃伤害、不被眩晕');
  assert(bull.hp < hpZ3 && bull.sts.frozen, 'T3c 蛮牛承受低温伤害并被冰冻');

  // ===== T4 毒气桶：中断冲锋，蛮牛中毒 =====
  Battle.b = mkField([a1, bull]);
  bull.row = 5; bull.col = 2; bull.hp = bull.maxHp; bull.sts = {}; bull.cds = {};
  a1.hp = a1.maxHp; a1.sts = {};
  Battle.b.terrain[5][3] = 'toxic';
  Math.random = () => 0.99;
  await Battle.execSkill(bull, { sk, target:a1, land:[5,4] });
  Math.random = realRandom;
  assert(bull.row === 5 && bull.col === 3 && Battle.b.terrain[5][3] !== 'toxic', 'T4a 撞毒气桶停在桶格并炸掉桶');
  assert(a1.hp === a1.maxHp && !a1.sts.stun, 'T4b 原目标不受影响');
  assert(bull.sts.poison, 'T4c 蛮牛中毒');

  // ===== T5 桶就在目标身前（落点本身是桶）也照样引爆 =====
  Battle.b = mkField([a1, bull]);
  bull.row = 5; bull.col = 2; bull.hp = bull.maxHp; bull.sts = {}; bull.cds = {};
  a1.row = 5; a1.col = 4; a1.hp = a1.maxHp; a1.sts = {};
  Battle.b.terrain[5][3] = 'barrel';
  Math.random = () => 0.99;
  await Battle.execSkill(bull, { sk, target:a1, land:[5,3] });
  Math.random = realRandom;
  assert(bull.row === 5 && bull.col === 3, 'T5a 落点即桶：引爆并停在桶格');
  assert(!a1.sts.stun && !logs().includes('使用技能【蛮牛奔袭】，对'), 'T5b 冲锋本身未命中：目标不吃 150% 伤害与眩晕（仅可能被爆炸波及）');

  // ===== T6 不撞桶的正常冲锋仍然完好 =====
  Battle.b = mkField([a1, bull]);
  bull.row = 5; bull.col = 2; bull.hp = bull.maxHp; bull.sts = {}; bull.cds = {};
  a1.row = 5; a1.col = 5; a1.hp = a1.maxHp; a1.sts = {};
  Math.random = () => 0.99;
  const hpA6 = a1.hp;
  await Battle.execSkill(bull, { sk, target:a1, land:[5,4] });
  Math.random = realRandom;
  assert(bull.row === 5 && bull.col === 4 && a1.hp < hpA6 && a1.sts.stun, 'T6a 路径干净时冲锋照常命中并眩晕');
  assert(logs().includes('撞碎了石头') === false, 'T6b 无石头时不产生撞碎记录');

  // ===== T7 文案与百科 =====
  assert(DATA.ZOMBIES.bull.skills[0].desc.includes('油桶') && DATA.ZOMBIES.bull.skills[0].desc.includes('中断'), 'T7a 技能说明写明撞桶即爆并中断冲锋');
  assert(DATA.TERRAIN.barrel.desc.includes('蛮牛冲锋'), 'T7b 油桶百科补充冲锋撞击说明');
  UI.wikiTab = 'enemy'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  assert(wiki.includes('蛮牛丧尸'), 'T7c 图鉴仍正确收录蛮牛丧尸');
  assert(html.includes('撞上了') && html.includes('冲锋被打断'), 'T7d 战斗日志文案已内置');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
