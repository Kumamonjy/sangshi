/* V353 新敌人「扒手」（⭐2 劫掠者，妙手空空：1格 120% 攻 + 窃取仓库 10 金币 CD3）
   + 变异词条系统（狂暴/再生/剧毒/迅猛，入场 15% 概率随机 1 个，需与普通敌人可区分） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function mkB(units){
  return { units, selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, fires:{} };
}
const mkA = (name,uid,r,c) => Battle.mkAlly({ uid, name, cls:'civilian', level:1, exp:0, av:'🧍',
  hp:250, maxHp:250, stamina:100, maxStamina:100, atk:20, def:5, range:1, move:3, critRate:0, critDmg:150 }, r, c);

(async () => {
  // ===== T1 扒手定义 =====
  const PP = DATA.ZOMBIES.raider_pickpocket;
  assert(!!PP && PP.name === '扒手' && PP.icon === '🪝', 'T1a 扒手已注册（🪝 扒手）');
  assert(PP.species === 'raider', 'T1b 扒手属劫掠者种类（图鉴归入 🗡️ 劫掠者 分组）');
  const pb = PP.base;
  assert(pb.maxHp===150 && pb.atk===45 && pb.def===5 && pb.move===4 && pb.range===1, 'T1c 基础值 150 生命 / 45 攻 / 5 防 / 移速 4 / 射程 1');
  assert(pb.critRate===5 && pb.critDmg===150, 'T1d 暴击 5% / 暴伤 150%');
  assert(PP.star === 2, 'T1e 星级 ⭐⭐（主力）');

  // ===== T2 技能「妙手空空」 =====
  const sk = PP.skills[0];
  assert(sk.name==='妙手空空' && sk.type==='attack' && sk.shape==='target' && sk.range===1, 'T2a 妙手空空：1 格单体攻击技能');
  assert(sk.mult===1.2 && sk.stealGold===10, 'T2b 120% 攻击力 + 窃取 10 金币');
  assert(sk.cost===0 && sk.cd===3, 'T2c 无消耗 / 冷却 3 回合');

  // ===== T3 投放地图：只看星级 + 物种大类（劫掠者图为家，混编图同样可能刷出） =====
  const zone = id => DATA.ZONES.find(z=>z.id===id);
  const can = id => Battle.zoneStarPool(zone(id), 2).includes('raider_pickpocket');
  assert(can('camp') && can('street') && can('base') && can('vault') && can('casino'), 'T3a 所有含劫掠者的 2★ 图都可能刷出扒手');
  assert(!can('market') && !can('hospital') && !can('factory') && !can('temple'), 'T3b 纯丧尸/低星图不出现扒手');

  // ===== T4 战斗内表现：伤害 120% + 仓库金币 -10 =====
  Battle.b = mkB([]);
  const pp = Battle.mkZombie('raider_pickpocket', 5, 5, 1);
  pp.critRate = 0;                        // 固定不暴击
  Battle.b.units.push(pp);
  const p1 = mkA('受害者','p1',5,6);
  Battle.b.units.push(p1);
  g.res.gold = 100;
  const cast = Battle.aiSkillDamage(pp, sk, [p1]);
  assert(cast && cast.shape==='target' && cast.total>0, 'T4a AI 会评估「妙手空空」');
  const hp0 = p1.hp, gold0 = g.res.gold;
  await Battle.aiExecuteZombie(pp, { type:'skill', sk, cast });
  const expDmg = Math.max(1, Math.round(pp.atk*1.2) - p1.def);
  assert(p1.hp === hp0 - expDmg, `T4b 伤害 = 120% 攻 - 防（-${expDmg}）`);
  assert(g.res.gold === gold0 - 10, 'T4c 仓库金币 -10');
  assert(pp.cds['妙手空空']===3, 'T4d 进入 CD 3');

  // ===== T5 仓库不足：有多少偷多少，不为负 =====
  Battle.b = mkB([]);
  const pp2 = Battle.mkZombie('raider_pickpocket', 5, 5, 1);
  pp2.critRate = 0;
  Battle.b.units.push(pp2);
  const p2 = mkA('穷光蛋','p2',5,6);
  Battle.b.units.push(p2);
  g.res.gold = 4;
  const cast2 = Battle.aiSkillDamage(pp2, sk, [p2]);
  await Battle.aiExecuteZombie(pp2, { type:'skill', sk, cast:cast2 });
  assert(g.res.gold === 0, 'T5a 仓库仅 4 金币时只偷 4，不会变负');
  const cast3 = Battle.aiSkillDamage(pp2, sk, [p2]);
  assert(cast3, 'T5b 仓库已空仍可施放');
  await Battle.aiExecuteZombie(pp2, { type:'skill', sk, cast:cast3 });
  assert(g.res.gold === 0 && p2.hp < p2.maxHp, 'T5c 空仓库仍造成伤害、金币保持 0');

  // ===== T6 变异词条定义 =====
  const A = DATA.AFFIXES;
  assert(DATA.AFFIX_RATE===0.15, 'T6a 兜底概率 15%（特殊战场）');
  assert(JSON.stringify(DATA.AFFIX_RATES)===JSON.stringify({1:0.10,2:0.10,3:0.15,4:0.20,5:0.25}), 'T6a2 按地图星级分档 10/10/15/20/25%');
  assert(Object.keys(A).length===5, 'T6b 共 5 个词条');
  assert(A.berserk.name==='狂暴' && A.berserk.atkMod===0.30, 'T6c 狂暴：攻击力 +30%');
  assert(A.regen.name==='再生' && A.regen.healPct===0.05, 'T6d 再生：每回合恢复 5% 生命');
  assert(A.venom.name==='剧毒' && A.venom.poisonTurns===2, 'T6e 剧毒：攻击附带中毒 2 回合');
  assert(A.swift.name==='迅猛' && A.swift.moveMod===1, 'T6f 迅猛：移动力 +1');
  assert(A.thick.name==='血厚' && A.thick.hpMod===0.30, 'T6g 血厚：生命值上限 +30%');

  // ===== T7 概率开关：0 必不中 / 1 必中 =====
  Battle.AFFIX_RATE = 0;
  const n0 = Battle.mkZombie('walker', 5, 5, 1);
  assert(Battle.rollAffix(n0) === null && !n0.affix, 'T7a 概率 0 时不会变异');
  Battle.AFFIX_RATE = 1;
  const n1 = Battle.mkZombie('walker', 5, 5, 1);
  const got = Battle.rollAffix(n1);
  assert(!!got && n1.affix === got, 'T7b 概率 1 时必得词条');
  const again = Battle.rollAffix(n1);
  assert(again === null, 'T7c 同一单位只掷一次（不叠加词条）');
  Battle.AFFIX_RATE = 0;   // 复原，避免影响后续断言

  // ===== T8 词条数值与区分度 =====
  const base = Battle.mkZombie('walker', 5, 5, 1);
  const z1 = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(z1, 'berserk');
  assert(z1.atk === Math.round(base.atk*1.3), `T8a 狂暴：攻击 ${base.atk} → ${z1.atk}`);
  assert(z1.name === '【狂暴】游荡丧尸', 'T8b 名称加【狂暴】前缀');
  assert(z1.clsTag === '狂暴·丧尸', 'T8c 标签追加词条名');
  const z2 = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(z2, 'swift');
  assert(z2.move === base.move + 1, `T8d 迅猛：移速 ${base.move} → ${z2.move}`);
  const z3 = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(z3, 'regen');
  assert(z3.affix==='regen' && z3.atk===base.atk, 'T8e 再生不改面板，靠回合结算生效');
  const z4 = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(z4, 'venom');
  assert(z4.affix==='venom' && z4.atk===base.atk, 'T8f 剧毒不改面板，靠命中附加');
  const z5 = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(z5, 'thick');
  assert(z5.maxHp === base.maxHp + Math.round(base.maxHp*0.3) && z5.hp === z5.maxHp, `T8g 血厚：生命上限 ${base.maxHp} → ${z5.maxHp}（+30%，入场满血）`);
  assert(z5.atk===base.atk && z5.move===base.move, 'T8h 血厚不改攻击与移速');
  const z6 = Battle.mkZombie('walker', 5, 5, 1);
  z6.hp = Math.round(z6.maxHp*0.5);
  Battle.rollAffix(z6, 'thick');
  assert(z6.maxHp > base.maxHp && z6.hp === Math.round(base.maxHp*0.5) + Math.round(base.maxHp*0.3), 'T8i 血厚不治疗：当前生命与上限同步加厚');

  // ===== T8b 分档概率：按地图星级取表（V463） =====
  Battle.AFFIX_RATE = null;   // 关闭测试覆盖，读真实分档
  const rateOf = id => Battle.affixRate(DATA.ZONES.find(z=>z.id===id));
  assert(rateOf('market')===0.10 && rateOf('gas')===0.10, 'T8j 1★ 图 10%');
  assert(rateOf('hospital')===0.10 && rateOf('forest')===0.10 && rateOf('camp')===0.10 && rateOf('vault')===0.10, 'T8k 2★ 图 10%');
  assert(rateOf('factory')===0.15 && rateOf('casino')===0.15 && rateOf('temple')===0.15, 'T8l 3★ 图 15%');
  assert(rateOf('base')===0.20, 'T8m 4★ 图 20%');
  assert(Battle.affixRate({ danger:5 })===0.25 && Battle.affixRate(DATA.HORDE)===DATA.AFFIX_RATE, 'T8n 5★ 25% / 无星级战场（尸潮）走兜底');
  Battle.AFFIX_RATE = 1;
  assert(Battle.affixRate(DATA.ZONES[0])===1, 'T8o Battle.AFFIX_RATE 覆盖优先（测试置 0 可关闭）');
  Battle.AFFIX_RATE = null;

  // ===== T8c 采样：4★ 图变异率显著高于 1★ 图 =====
  const sample = (zoneId, n) => {
    const Z = Battle.zoneDef(DATA.ZONES.find(z=>z.id===zoneId));
    let hit = 0;
    for (let i=0;i<n;i++) { const u = Battle.mkZombie('walker', 5, 5, 1); if (Battle.rollAffix(u, null, Battle.affixRate(Z))) hit++; }
    return hit;
  };
  const r1 = sample('gas', 4000), r4 = sample('base', 4000);
  assert(r1>=320 && r1<=480, `T8p 1★ 图 4000 次变异 ${r1}（期望 400 = 10%）`);
  assert(r4>=680 && r4<=920, `T8q 4★ 图 4000 次变异 ${r4}（期望 800 = 20%）`);

  // ===== T9 剧毒：攻击命中 → 中毒 2 回合 =====
  Battle.b = mkB([]);
  const vn = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(vn, 'venom');
  vn.critRate = 0;
  Battle.b.units.push(vn);
  const p3 = mkA('中毒者','p3',5,6);
  Battle.b.units.push(p3);
  await Battle.doAttack(vn, p3);
  assert(p3.sts && p3.sts.poison && p3.sts.poison.t===2, 'T9a 剧毒普攻命中 → 中毒 2 回合');
  const plain = Battle.mkZombie('walker', 6, 5, 1);
  plain.critRate = 0;
  Battle.b.units.push(plain);
  const p4 = mkA('对照者','p4',6,6);
  Battle.b.units.push(p4);
  await Battle.doAttack(plain, p4);
  assert(!p4.sts || !p4.sts.poison, 'T9b 普通敌人普攻不附带中毒（区分度）');

  // ===== T10 再生：每回合结束恢复 5% 生命 =====
  Battle.b = mkB([]);
  const rg = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(rg, 'regen');
  rg.hp = Math.round(rg.maxHp * 0.5);
  Battle.b.units.push(rg);
  const before = rg.hp;
  Battle.AFFIX_RATE = 0;
  Battle.tickStatuses('enemy');
  assert(rg.hp === before + Math.max(1, Math.round(rg.maxHp*0.05)), `T10a 再生回合结束回复 5%（${before} → ${rg.hp}）`);
  rg.hp = rg.maxHp;
  Battle.tickStatuses('enemy');
  assert(rg.hp === rg.maxHp, 'T10b 满血时不溢出');

  // ===== T11 渲染区分度：紫框 + 词条徽标 =====
  Battle.b = mkB([]);
  const vis = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(vis, 'berserk');
  Battle.b.units.push(vis);
  Battle.renderMap();
  const mh = elems['battle-map'].innerHTML;
  assert(mh.includes('unit enemy') && mh.includes('affixed'), 'T11a 变异敌人带 affixed 类（紫色霓虹描边）');
  assert(mh.includes('class="affx"') && mh.includes(A.berserk.icon), 'T11b 头顶显示词条图标徽标');
  const plainZ = Battle.mkZombie('walker', 6, 5, 1);
  Battle.b.units.push(plainZ);
  Battle.renderMap();
  assert((elems['battle-map'].innerHTML.match(/affixed/g)||[]).length === 1, 'T11c 普通敌人不带 affixed（仅变异体 1 个）');

  // ===== T12 百科收录：扒手 + 词条说明 =====
  UI.wikiTab='enemy'; UI.openWiki();
  const eh = elems['wiki-content'].innerHTML;
  assert(eh.includes('扒手') && eh.includes('妙手空空') && eh.includes('🪝'), 'T12a 敌人图鉴劫掠者分组含扒手');
  assert(eh.includes('变异词条') && eh.includes('1★/2★ 10%') && eh.includes('3★ 15%') && eh.includes('4★ 20%') && eh.includes('5★ 25%'), 'T12b 图鉴说明按地图星级分档的变异概率');
  assert(['狂暴','再生','剧毒','迅猛','血厚'].every(n=>eh.includes(n)), 'T12c 图鉴列出全部 5 个词条');
  UI.wikiTab='map'; UI.openWiki();
  assert(elems['wiki-content'].innerHTML.includes('野外营地'), 'T12d 地图页正常渲染');

  // ===== T13 奖励加成：击杀变异敌人经验与赏金更高（V354） =====
  assert(A.berserk.rewardMul===2.0 && A.regen.rewardMul===1.8 && A.venom.rewardMul===1.6 && A.swift.rewardMul===1.5 && A.thick.rewardMul===1.5, 'T13a 词条奖励倍率 狂暴×2 / 再生×1.8 / 剧毒×1.6 / 迅猛×1.5 / 血厚×1.5');
  const plainU = Battle.mkZombie('walker', 5, 5, 1);
  assert(Battle.affixRewardMul(plainU) === 1, 'T13b 普通敌人无加成（×1）');
  const berserkU = Battle.mkZombie('walker', 5, 5, 1);
  Battle.rollAffix(berserkU, 'berserk');
  assert(Battle.affixRewardMul(berserkU) === 2, 'T13c 狂暴敌人奖励 ×2');

  // ===== T14 真实结算：变异击杀按倍率放大经验与赏金 =====
  Battle.b = mkB([]);
  Battle.b.turn = 1;
  const a1 = Battle.mkAlly(g.chars[0], 5, 5);
  Battle.b.units.push(a1);
  const zPlain = Battle.mkZombie('walker', 0, 3, 1); zPlain.hp = 0;
  const zAff = Battle.mkZombie('walker', 0, 4, 1); Battle.rollAffix(zAff, 'berserk'); zAff.hp = 0;
  Battle.b.units.push(zPlain, zAff);
  const origGold = Battle.rollKillGold;
  Battle.rollKillGold = () => 10;                     // 固定基础赏金 10，便于断言
  const modals = [];
  UI.modal = html => modals.push(String(html));
  const goldBefore = g.res.gold;
  await Battle.finish('win');
  Battle.rollKillGold = origGold;
  const rh = modals.join('');
  // walker exp=10：普通 10 + 狂暴 20 = 30；赏金 10 + 20 = 30
  assert(rh.includes('按击败丧尸结算经验：每人 +30'), 'T14a 变异击杀经验计入总量（10 + 20 = 30）');
  assert(/击杀赏金（2 只）<\/span><b>[^<]*\+30/.test(rh), 'T14b 变异击杀赏金计入总量（10 + 20 = 30）');
  assert(rh.includes('其中变异击杀（1 只）'), 'T14c 结算页显示变异击杀明细');
  assert(rh.includes('经验 +10') && rh.includes('+10'), 'T14d 明细显示加成增量（经验 +10 / 金币 +10）');
  assert(g.res.gold >= goldBefore + 30, 'T14e 击杀赏金已入库（≥ +30）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message, '\n', e.stack); process.exit(1); });
