/* V462 新增 2★ 丧尸「血口丧尸」🩸：250 血 / 攻 50 / 防 5 / 移 3 / 射程 1；
   技能「血盆大口」1 格内单体 110% 伤害 + 恢复自身 50% 攻击力生命，CD2；只按星级 + 物种入池 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const B = DATA.ZOMBIES.bloodmouth;

(async () => {
  // ===== T1 基础面板 =====
  assert(B && B.name==='血口丧尸' && B.icon==='🩸', 'T1a 血口丧尸注册');
  assert(B.base.maxHp===250 && B.base.atk===50 && B.base.def===5 && B.base.move===3 && B.base.range===1, 'T1b 面板 250/50/5/移3/射程1');
  assert(B.species==='zombie' && B.star===2 && !B.boss && !B.summonOnly, 'T1c 2★ 丧尸（非 Boss / 非召唤物）');

  // ===== T2 技能字段 =====
  const sk = (B.skills||[B.skill]).filter(Boolean)[0];
  assert(sk.name==='血盆大口' && sk.shape==='target' && sk.range===1 && sk.mult===1.1, 'T2a 1 格内单体 110%');
  assert(sk.cd===2 && sk.cost===0, 'T2b 冷却 2 回合（敌方 0 体力）');
  assert(sk.selfHealAtk===0.5 && sk.type==='attack', 'T2c 吸血比例 50% 攻击力');
  assert(!sk.desc.includes('冷却') && !sk.desc.includes('消耗'), 'T2d 说明正文不手写冷却/消耗（由字段生成）');

  // ===== T3 战斗：110% 伤害 + 自愈 50% 攻击力（封顶最大生命） =====
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const s1 = Game.createChar('soldier','警员'); s1.stamina = 9999; s1.talents = []; Game.applyTalents(s1); Game.recalc(s1); g.chars.push(s1);
  const u = Battle.mkAlly(s1, 5, 5);
  const foe = Battle.mkZombie('bloodmouth', 5, 6, 1);
  Battle.b.units.push(u, foe);
  u.critRate = 0; foe.critRate = 0;
  foe.hp = 100;                       // 先掉血，便于观察自愈
  const hp0 = u.hp, foeHp0 = foe.hp;
  await Battle.execSkill(foe, { sk: DATA.ZOMBIES.bloodmouth.skills[0], dir:[5,5] });
  assert(u.hp < hp0, `T3a 命中玩家造成伤害（${hp0} → ${u.hp}）`);
  const expectHeal = Math.min(Math.round(foe.atk*0.5), 250 - foeHp0);
  assert(foe.hp === foeHp0 + expectHeal, `T3b 自愈 = 50% 攻击力（+${expectHeal}，实际 ${foe.hp - foeHp0}）`);
  assert(foe.cds['血盆大口']===2, 'T3c 施放后进入 CD2');

  // 满血时不再溢出治疗
  foe.hp = foe.maxHp;
  const before = foe.hp;
  await Battle.execSkill(foe, { sk: DATA.ZOMBIES.bloodmouth.skills[0], dir:[5,5] });
  assert(foe.hp === before, 'T3d 满血施放不溢出（保持最大生命）');

  // ===== T4 战力修正：自身强化类 +20 =====
  const P = UI.enemyPower(DATA.ZOMBIES.bloodmouth);
  assert(P.bonus===20 && P.total===P.base+20, 'T4 战力技能修正 +20（吸血自愈计入自身强化）');

  // ===== T5 入池规则：只按 2★ + 丧尸大类，任何含 2★ 名额的丧尸图都可能刷出 =====
  const Z = id => DATA.ZONES.find(z=>z.id===id);
  const can = id => Battle.zoneStarPool(Z(id), 2).includes('bloodmouth');
  assert(can('gas') && can('hospital') && can('forest') && can('factory') && can('street') && can('base') && can('temple'), 'T5a 所有含 2★ 名额的丧尸图均可刷出');
  assert(!can('camp') && !can('vault') && !can('casino'), 'T5b 纯劫掠者图不出现');
  assert(!Z('market').starMix[2], 'T5c 废弃超市只有 1★ 名额');

  // ===== T6 百科与特效 =====
  UI.wikiTab = 'enemy'; UI.openWiki();
  const w = elems['wiki-content'].innerHTML;
  assert(w.includes('血口丧尸') && w.includes('血盆大口</b>') && w.includes('冷却 2 回合'), 'T6a 敌人图鉴收录技能与冷却（统一格式）');
  assert(DATA.ATK_FX.zombies.bloodmouth==='bite', 'T6b 攻击特效登记为撕咬');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
