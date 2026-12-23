/* V428 4★ 丧尸「腐蚀喷吐者」🦠：HP270（V452 由 200 上调）/ 攻70 / 防10 / 射程4 / 移速2；
   技能「腐蚀喷流」直线 4 格 110% + 中毒2回合，命中格残毒气2回合，CD4；沿途石头溶解、爆炸桶全部引爆 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const realRandom = Math.random;

const mkB = () => ({ units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, fire:{}, ice:{}, gas:{}, over:false,
  subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, pendingSkill:null, targetMode:null });
const mkChar = (name,r,c) => { const ch=Game.createChar('civilian',name,false); ch.talents=[]; Game.applyTalents(ch); Game.recalc(ch); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };
const logs = () => Battle.b.log.flatMap(e=>e.msgs).map(x=>x.m).join(' | ');
const SK = () => DATA.ZOMBIES.acidspitter.skills[0];

(async () => {
  // ===== T1 面板与星级 =====
  const Z = DATA.ZOMBIES.acidspitter;
  assert(Z && Z.name==='腐蚀喷吐者' && Z.icon==='🦠' && Z.species==='zombie', 'T1a 定义（丧尸）');
  assert(Z.base.maxHp===270 && Z.base.atk===70 && Z.base.def===10 && Z.base.range===4 && Z.base.move===2, 'T1b HP270/攻70/防10/射程4/移速2（V434 防50→10、攻45→70；V452 生命 200→270）');
  assert(Z.star===4, 'T1c 归入 4★ 敌种');

  // ===== T2 技能参数 =====
  const sk = SK();
  assert(sk.name==='腐蚀喷流' && sk.shape==='line' && sk.lineLen===4 && sk.mult===0.7 && sk.cd===4 && sk.type==='attack', 'T2a 直线4格/70%（V434 随攻提升下调倍率）/CD4');
  assert(sk.poison && sk.poison.turns===2 && sk.gas && sk.gas.turns===2 && sk.clearRock===true, 'T2b 中毒2回合/残毒气2回合/清除石头');
  assert(Z.desc.length<=50, `T2c 图鉴特性 ≤50 字（${Z.desc.length}）`);

  // ===== T3 AI 评估：直线上的目标越多价值越高 =====
  Battle.b = mkB();
  const sp1 = Battle.mkZombie('acidspitter', 5, 2, 1); Battle.b.units.push(sp1);
  const a1 = mkChar('甲', 5, 4); const a2 = mkChar('乙', 5, 5);
  Battle.b.units.push(a1, a2);
  const plan = Battle.aiSkillDamage(sp1, sk, [a1, a2]);
  assert(plan && plan.shape==='line' && plan.total>0 && plan.dir, `T3a AI 会朝人群所在直线施放（价值 ${plan && plan.total}）`);
  const planAll = Battle.aiPlanZombie(sp1, [a1, a2], false);
  assert(planAll && planAll.act && planAll.act.type==='skill' && planAll.act.sk.name==='腐蚀喷流', 'T3b AI 计划选用腐蚀喷流');

  // ===== T4 实战：伤害/中毒/残毒气/石头溶解/桶引爆 =====
  Battle.b = mkB();
  const sp = Battle.mkZombie('acidspitter', 5, 5, 1); Battle.b.units.push(sp);
  const A = mkChar('前排', 5, 6); A.hp = A.maxHp = 500;
  const B = mkChar('后排', 5, 8); B.hp = B.maxHp = 500;
  Battle.b.units.push(A, B);
  Battle.b.terrain[5][7] = 'rubble';    // 路径上的石头
  Battle.b.terrain[5][9] = 'barrel';    // 路径尽头的油桶
  sp.critRate = 0; sp.cds = {}; sp.stamina = 100;
  Math.random = () => 0.99;
  const hpA = A.hp, hpB = B.hp;
  await Battle.execSkill(sp, { sk, dir:[5,9] });
  Math.random = realRandom;
  const dmg = Math.max(1, Math.round(sp.atk*0.7) - Battle.effDef(A));
  assert(hpA - A.hp === dmg, `T4a 直线内目标吃 70% 伤害（-${hpA-A.hp}，期望 -${dmg}）`);
  assert(A.sts.poison && A.sts.poison.t===2 && B.sts.poison, 'T4b 命中单位中毒 2 回合');
  assert(B.hp < hpB, 'T4c 后排同样被贯穿');
  assert(Battle.b.terrain[5][7]==='plain', 'T4d 路径上的石头被腐蚀清除');
  assert(Battle.b.terrain[5][9] !== 'barrel', 'T4e 路径尽头的油桶被引爆');
  assert(logs().includes('腐蚀掉了 1 块石头'), 'T4f 战斗记录写明石头被腐蚀');
  assert(Battle.b.gas['5,6'] && Battle.b.gas['5,7'] && Battle.b.gas['5,8'], 'T4g 命中格残留毒气');
  assert(sp.cds['腐蚀喷流']===4, 'T4h 进 CD 4 回合');

  // ===== T5 路径上三种桶全部引爆（含连锁） =====
  Battle.b = mkB();
  const sp2 = Battle.mkZombie('acidspitter', 5, 5, 1); Battle.b.units.push(sp2);
  Battle.b.terrain[5][6] = 'toxic'; Battle.b.terrain[5][7] = 'iceN'; Battle.b.terrain[5][8] = 'barrel';
  sp2.critRate = 0; sp2.cds = {};
  Math.random = () => 0.99;
  await Battle.execSkill(sp2, { sk, dir:[5,9] });
  Math.random = realRandom;
  assert(Battle.b.terrain[5][6]!=='toxic' && Battle.b.terrain[5][7]!=='iceN' && Battle.b.terrain[5][8]!=='barrel', 'T5 路径上的毒气桶/液氮桶/油桶全部被引爆');

  // ===== T6 星级池与图鉴收录 =====
  assert(Battle.hordeStarPool(4).includes('acidspitter'), 'T6a 尸潮 4★+ 池收录');
  assert(DATA.ATK_FX.zombies.acidspitter==='spit', 'T6b 攻击特效登记为喷吐');
  UI.wikiTab='enemy'; UI.openWiki();
  const w = elems['wiki-content'].innerHTML;
  assert(w.includes('腐蚀喷吐者') && w.includes('腐蚀喷流'), 'T6c 敌人图鉴收录');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
