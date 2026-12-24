/* V285 蛮牛丧尸（🐂 ⭐3）：300❤️/60⚔️/15🛡️/移4/射程1/暴击10%/180%；
   新技能类型 charge（奔袭冲锋）：上下左右 range 格直线目标（路径/落点无单位即可，地形不挡），
   狂奔至目标面前空格造成 150% 伤害 + 眩晕 1 回合，CD3；
   投放：所有含 3★ 名额的丧尸图都可能刷出（V461 起不再按类型白名单限制） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const realRandom = Math.random;   // 保存真实随机函数（各 stub 段用后还原）

(async () => {
  // ===== T1 数据定义 =====
  const B = DATA.ZOMBIES.bull;
  assert(B && B.name==='蛮牛丧尸' && B.icon==='🐂' && B.species==='zombie' && B.star===3, 'T1a 蛮牛丧尸定义（zombie ⭐3）');
  const b1 = B.base;
  assert(b1.maxHp===300 && b1.atk===60 && b1.def===15 && b1.move===4 && b1.range===1 && b1.critRate===10 && b1.critDmg===180, 'T1b 属性 300❤️/60⚔️/15🛡️/移4/射程1/10%/180%');
  const sk = B.skills[0];
  assert(sk.name==='蛮牛奔袭' && sk.shape==='charge' && sk.range===4 && sk.mult===1.5 && sk.stun && sk.stun.turns===1 && sk.cd===3, 'T1c 蛮牛奔袭：charge 直线 4 格 150% + 眩晕 1 回合 CD3');
  assert(B.exp===26 && B.gold[0]===6 && B.gold[1]===9, 'T1d exp26 / 赏金 6~9💰');

  // ===== T2 投放：只看 3★ 名额 + 物种大类 =====
  const Z = id => DATA.ZONES.find(z=>z.id===id);
  const can = id => Battle.zoneStarPool(Z(id), 3).includes('bull');
  assert(can('factory') && can('street') && can('base') && can('hospital') && can('forest') && can('temple'),
    'T2a 所有含 3★ 名额的丧尸图（含混编的基地/商业街）都可能刷出蛮牛');
  assert(!can('camp') && !can('vault') && !can('casino'), 'T2b 纯劫掠者图不投放');
  assert(!Z('market').starMix[3] && !Z('gas').starMix[3], 'T2c 超市/加油站最高 1★/2★，无 3★ 名额');

  // ===== T3 单位聚合 =====
  const z1 = Battle.mkZombie('bull', 5, 1, 1);
  assert(z1.hp===300 && z1.atk===60 && z1.clsTag==='丧尸' && z1.star===3, 'T3a 单位聚合（丧尸标签/3★）');
  const z2 = Battle.mkZombie('bull', 5, 1, 5);
  assert(z2.hp===420 && z2.atk===84, `T3b 5 级成长 1.4x（❤️${z2.hp}/⚔️${z2.atk}）`);

  // ===== T4 冲锋实战：直线 4 格目标 → 面前空格 + 150% + 眩晕 =====
  const mk = (cls,name,r,c) => { const ch=Game.createChar(cls,name,false); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };
  const target = mk('civilian','平A', 5, 5);      // 目标：蛮牛右侧 3 格
  const zb = Battle.mkZombie('bull', 5, 2, 1);    // 蛮牛在 (5,2)，1 级
  Battle.b = { units:[target, zb], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES.find(z=>z.id==='factory'), doubledReward:false, pendingSkill:null, targetMode:null };
  Math.random = () => 0.99;   // 不暴击
  const hp0 = target.hp, row0 = zb.row, col0 = zb.col;
  const stunBefore = !!target.sts.stun;
  await Battle.execSkill(zb, { sk, target, land:[5,4] });   // 冲锋落点 = 目标左侧
  Math.random = () => 0.99;
  assert(zb.row===5 && zb.col===4, `T4a 狂奔至目标面前空格（${row0},${col0}→${zb.row},${zb.col}）`);
  const dmg = hp0 - target.hp;
  assert(dmg===Math.max(1, Math.round(zb.atk*1.5) - (target.def||0)), `T4b 150% 伤害 ${Math.round(zb.atk*1.5)}−防御（实际 ${dmg}）`);
  assert(target.sts.stun && !stunBefore, 'T4c 目标陷入眩晕 1 回合');
  assert(zb.cds['蛮牛奔袭']===3, 'T4d 进入 CD3');

  // ===== T5 AI 评估：直线可选/路径阻挡排除/面前格占用排除/眩晕期望计入 =====
  zb.row = 5; zb.col = 2;   // 复位（T4 冲锋后已在目标面前）
  const foes = [target];
  const plan1 = Battle.aiSkillDamage(zb, sk, foes);
  assert(plan1 && plan1.shape==='charge' && plan1.target===target, 'T5a 直线目标评估可选');
  const wall = mk('civilian','挡路B', 5, 3); Battle.b.units.push(wall);   // mkAlly 不自动入战场，显式 push
  const plan2 = Battle.aiSkillDamage(zb, sk, foes);
  assert(!plan2 || plan2.target!==target, 'T5b 中途单位挡路：目标不可达（wall 自身另算可选目标）');
  Battle.b.units.pop();
  const squat = mk('civilian','占位C', 5, 4); Battle.b.units.push(squat); // 面前落点被占
  const plan3 = Battle.aiSkillDamage(zb, sk, foes);
  assert(!plan3 || plan3.target!==target, 'T5c 目标面前格被占：目标不可达');
  Battle.b.units.pop();
  // V286 地形规则：废墟/积水不可破坏挡冲锋；石头可破坏不挡（冲锋撞碎）
  Battle.b.terrain[5][3] = 'ruin';
  let planH = Battle.aiSkillDamage(zb, sk, foes);
  assert(!planH || planH.target!==target, 'T5d 中途废墟（不可破坏）挡冲锋');
  Battle.b.terrain[5][3] = 'water';
  planH = Battle.aiSkillDamage(zb, sk, foes);
  assert(!planH || planH.target!==target, 'T5e 中途积水（不可破坏）挡冲锋');
  Battle.b.terrain[5][3] = 'rock';
  planH = Battle.aiSkillDamage(zb, sk, foes);
  assert(planH && planH.target===target, 'T5f 中途石头（可破坏）不挡冲锋');
  // 实战撞碎：冲锋经过石头格 → 变 plain
  zb.row = 5; zb.col = 2;
  Math.random = () => 0.99;
  await Battle.execSkill(zb, { sk, target, land:[5,4] });
  Math.random = realRandom;
  assert(Battle.b.terrain[5][3]==='plain', 'T5g 冲锋撞碎沿途石头（rock→plain）');
  assert(zb.row===5 && zb.col===4, 'T5h 撞碎后落点站位正确');

  // ===== T6 军事基地实战采样 =====
  target.sts = {}; target.hp = target.maxHp;   // 清除 T4 留下的眩晕/掉血
  Math.random = realRandom;   // 还原真实随机（T4 的确定性 stub 会锁死 spawnEnemies 抽取）
  UI.teamSelected = g.chars.slice(0,1).map(c=>c.id);
  g.chars.forEach(c=>c.stamina=100);
  const base = DATA.ZONES.find(z=>z.id==='base');
  let saw = false;
  for (let i=0;i<300 && !saw;i++) { Battle.start(base); saw = Battle.b.units.some(u=>u.zombieType==='bull'); Battle.b = null; }
  Math.random = realRandom;
  assert(saw, 'T6 军事基地实战采样能刷出蛮牛丧尸');

  // ===== T7 图鉴/文案 =====
  assert(html.includes('蛮牛丧尸') && html.includes('蛮牛奔袭'), 'T7a 百科图鉴自动收录');
  UI.wikiTab='enemy'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  const idx = wiki.indexOf('蛮牛丧尸');
  assert(idx > -1 && wiki.slice(idx, idx+200).includes('3⭐'), 'T7b 图鉴星级列显示 3⭐');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
