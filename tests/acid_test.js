/* V261 强酸丧尸（acid）：180血/10攻/5防/移3/射程3/暴击5%/150%；
   技能「喷吐强酸」= 3 格内十字 5 格 200% 攻击力伤害 + 中毒 1 回合（敌我不分）+ 残留毒气 3 回合（踩中中毒 1）CD3；
   出场：医院 6 / 林场 8 / 工厂 6 / 商业街 5 / 军事基地 5（劫掠者营地不出现），三图总和 100 保持 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 定义与数值 =====
  const A = DATA.ZOMBIES.acid;
  assert(A && A.name==='强酸丧尸' && A.icon==='☣️' && (A.species||'zombie')==='zombie', 'T1a 强酸丧尸定义（丧尸阵营，自动入图鉴）');
  assert(A.base.maxHp===180 && A.base.atk===20 && A.base.def===5, 'T1b 基础 180血/20攻（V348）/5防');
  assert(A.base.move===3 && A.base.range===3 && A.base.critRate===5 && A.base.critDmg===150, 'T1c 移速3/射程3/暴击5%/暴伤150%');
  assert(A.exp===18 && A.gold[0]===4 && A.gold[1]===6, 'T1d 奖励略高：18 经验 / 4-6 金币');
  const sk = A.skills[0];
  assert(sk.name==='喷吐强酸' && sk.shape==='aoe' && sk.range===3 && sk.area===1, 'T1e 技能：十字 5 格，射程 3');
  assert(sk.mult===2.0 && sk.poison.turns===1 && sk.cd===3 && sk.cost===0, 'T1f 200% 攻击力 + 中毒 1 回合 + CD3 无消耗');
  assert(sk.gas.turns===3 && sk.gas.poisonTurns===1 && !sk.hitsAll, 'T1g 残留毒气 3 回合（V348，踩中中毒 1）；无差别由 V262 结算层统一（hitsAll 已删）');

  // ===== T2 出场池：2★以上丧尸图有概率，营地/1★ 图不出现，权重腾挪保持 100 =====
  const Z = id => DATA.ZONES.find(z=>z.id===id);
  assert(Z('hospital').pool.acid===6 && Z('forest').pool.acid===8, 'T2a 医院 6 / 林场 8');
  assert(Z('factory').pool.acid===5 && Z('street').pool.acid===3 && Z('base').pool.acid===4, 'T2b 工厂 5 / 商业街 3 / 军事基地 4（V282 腾权重给炸弹狂人）');
  assert(!Z('camp').pool.acid && !Z('market').pool.acid && !Z('gas').pool.acid, 'T2c 营地（纯劫掠者）/超市/加油站不出现');
  const poolSum = z => Object.values(z.pool).reduce((a,b)=>a+b,0);
  assert(poolSum(Z('hospital'))===100 && poolSum(Z('forest'))===100 && poolSum(Z('factory'))===100
    && poolSum(Z('street'))===100 && poolSum(Z('base'))===100, 'T2d 五图池权重各合计 100');
  const zl = Battle.mkZombie('acid', 5, 5, 1);
  assert(zl && zl.name==='强酸丧尸' && zl.hp===180 && zl.atk===20 && zl.range===3, 'T2e mkZombie 实例化正确');

  // ===== T3 技能行为：十字 5 格 200% + 中毒 1 + 毒气 2（敌我不分，含丧尸同伴）=====
  const mkA = (uid,r,c) => Battle.mkAlly({ uid, name:'幸存者', cls:'civilian', level:1, exp:0, av:'🧍',
    hp:300, maxHp:300, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, r, c);
  const u = mkA('p1',5,6);
  Battle.b = { units:[u], selected:u, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const z1 = Battle.mkZombie('walker', 4, 6, 1); z1.def=0; z1.critRate=0;
  const z2 = Battle.mkZombie('walker', 6, 6, 1); z2.def=0; z2.critRate=0;
  Battle.b.units.push(z1, z2);
  const hpU=u.hp, hpZ1=z1.hp, hpZ2=z2.hp;
  Battle.b.pendingSkill = sk; Battle.b.pendingSkiller = zl;
  zl.row=10; zl.col=10;   // 施放者远离落点，验证落点十字
  await Battle.execSkill(zl, { cell:[5,6] });
  assert(z1.hp===hpZ1-40 && z2.hp===hpZ2-40, 'T3a 十字内丧尸同伴受伤：200%×20=40（敌我不分）');
  assert(u.hp===hpU-40, `T3b 幸存者受 40 点（20×200%（V348），结算防御0；实际 -${hpU-u.hp}）`);
  assert(u.sts && u.sts.poison && u.sts.poison.t===1 && z1.sts && z1.sts.poison && z1.sts.poison.t===1, 'T3c 命中者中毒 1 回合');
  const gk = ['5,6','4,6','6,6','5,5','5,7'];
  assert(gk.every(k=>Battle.b.gas[k]===3), 'T3d 十字 5 格残留毒气 3 回合（V348）');
  assert(gk.every(k=>Battle.b.gasDur[k]===1), 'T3e 毒气格标注踩毒中毒 1 回合');
  assert(!Battle.b.gas['3,6'] && !Battle.b.gas['5,8'], 'T3f 落点外无毒气');

  // ===== T4 踩毒差异化：强酸毒气中毒 1 回合，毒气桶毒气仍 3 回合 =====
  u.sts = {}; u.row=4; u.col=4;
  await Battle.doMove(u, 5, 6);   // 踏入强酸毒气格
  assert(u.sts.poison && u.sts.poison.t===1, 'T4a 踩强酸毒气 → 中毒 1 回合（非 3）');
  u.sts = {};
  Battle.b.gas = {}; Battle.b.gasDur = {};
  Battle.gasFloor(6, 6, 3);       // 毒气桶毒气（缺省 poisonTurns）
  u.row=6; u.col=5;
  await Battle.doMove(u, 6, 6);
  assert(u.sts.poison && u.sts.poison.t===3, 'T4b 踩毒气桶毒气仍中毒 3 回合');
  assert(!Battle.b.gasDur['6,6'], 'T4c 缺省毒气不写 gasDur');

  // ===== T5 覆盖互斥与消散时 gasDur 同步清理 =====
  Battle.ignite(6, 6, 3);
  assert(Battle.b.fire['6,6']===3 && !Battle.b.gas['6,6'] && !Battle.b.gasDur['6,6'], 'T5a 火焰覆盖毒气并清理 gasDur');
  Battle.gasFloor(7, 7, 2, 1);
  Battle.tickGas(); Battle.tickGas();
  assert(!Battle.b.gas['7,7'] && !Battle.b.gasDur['7,7'], 'T5b 毒气消散时 gasDur 同步移除');

  // ===== T6 AI 评估：aoe 技能计入中毒期望价值，能选出落点 =====
  Battle.b.units = [u, z1]; u.hp=u.maxHp; u.sts={}; z1.sts={}; z1.hp=z1.maxHp;
  u.row=5; u.col=5; z1.row=5; z1.col=4; zl.row=5; zl.col=1;
  const plan = Battle.aiSkillDamage(zl, sk, [u, z1]);
  assert(plan && plan.shape==='aoe' && plan.cell && plan.total>0, `T6 AI 能评估喷吐强酸落点（total=${plan&&plan.total}）`);

  // ===== T7 百科收录 =====
  UI.wikiTab='enemy'; UI.openWiki();
  const wikiE = elems['wiki-content'].innerHTML;
  assert(wikiE.includes('强酸丧尸') && wikiE.includes('喷吐强酸'), 'T7a 敌人图鉴收录强酸丧尸');
  UI.wikiTab='map'; UI.openWiki();
  const wikiMap = elems['wiki-content'].innerHTML;
  assert(wikiMap.includes('强酸丧尸') && wikiMap.includes('中毒 1 回合'), 'T7b 百科探险规则收录强酸毒气说明');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
