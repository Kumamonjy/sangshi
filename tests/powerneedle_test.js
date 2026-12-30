/* V364 实验室新道具「强力针」：1 格内友方（含自己）攻击力 +10% 持续 5 回合；恢复线改医院独占 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function mkB(units){
  return { units, selected:units[0], terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
    zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, pendingSkill:null, targetMode:null };
}

(async () => {
  // ===== T1 道具定义 =====
  const pn = DATA.EQUIPS.powerneedle, sk = pn && pn.skill;
  assert(pn && pn.name==='强力针' && pn.slot==='item' && pn.icon==='💉' && pn.consumable===true && !pn.stats, 'T1a 强力针=道具槽消耗品（无属性）');
  assert(sk && sk.name==='注射强力针' && sk.type==='buff' && sk.range===1 && sk.includeSelf===true && sk.cost===0 && sk.cd===1 && sk.equipSkill===true,
    'T1b 1 格内含自己 / 0 消耗 / CD1 / 道具技能');
  assert(sk.buff && sk.buff.id==='power' && sk.buff.turns===5, 'T1c 增益：power 5 回合');

  // ===== T2 状态定义 =====
  const S = DATA.STATUSES.power;
  assert(S && S.name==='强攻' && S.atkMod===0.10 && !S.bad && S.desc.includes('10%'), 'T2 强攻状态：攻击 +10% 非负面');

  // ===== T3 effAtk 叠加 =====
  const u0 = { atk:100, sts:{} };
  assert(Battle.effAtk(u0)===100, 'T3a 无状态 100');
  u0.sts.power = { t:5 };
  assert(Battle.effAtk(u0)===110, 'T3b 强攻 +10% → 110');
  u0.sts.strong = { t:2 };
  assert(Battle.effAtk(u0)===132, 'T3c 与强力叠乘 100×1.2×1.1=132');
  u0.sts.weak = { t:1 };
  assert(Battle.effAtk(u0)===106, 'T3d 与虚弱叠乘 132×0.8=105.6→106');

  // ===== T4 生产配置（实验室独占） =====
  const P = DATA.PRODUCE.powerneedle;
  assert(P && P.building==='labLv' && P.duty==='labChef' && P.stamina===10 && P.mats.gold===14 && P.mats.metal===2 && P.mats.med===6,
    'T4a 实验室 10⚡ + 14💰 + 2⚙️ + 6💊（V499 体力统一 10⚡）');
  assert(DATA.PRODUCE.painkiller.building==='hospitalLv' && DATA.PRODUCE.firstaid.building==='hospitalLv', 'T4b 止痛药/急救丸已改医院独占（V364）');

  // ===== T5 生产入包 =====
  g.labLv = 1; g.res.gold = 100; g.res.metal = 10; g.res.med = 10;
  const sci = Game.createChar('scientist','钱博士'); sci.stamina = 9999; sci.injured = false; g.chars.push(sci);
  Game.assignLab(sci.id);
  const chk = Game.canProduce('powerneedle');
  assert(chk.ok && chk.worker===sci, 'T5a canProduce 走实验室通道');
  const n0 = (g.bagInst||[]).filter(e=>e.id==='powerneedle').length;
  Game.produce('powerneedle');
  assert((g.bagInst||[]).filter(e=>e.id==='powerneedle').length===n0+1, 'T5b 生产入包');
  assert(g.res.gold===86 && g.res.metal===8 && g.res.med===4 && sci.stamina===9989, 'T5c 扣 14💰+2⚙️+6💊 + 10⚡（V499）');

  // ===== T6 战斗使用 =====
  Game.carryItem(g.chars[0].id, 'powerneedle');
  const me = Battle.mkAlly(g.chars[0], 5, 5);
  const mate = Battle.mkAlly(g.chars[1], 5, 6);
  Battle.b = mkB([me, mate]);
  const psk = me.skills.find(s=>s.equipSkill && s.name==='注射强力针');
  assert(psk, 'T6a 强力针技能进技能栏');
  Battle.b.pendingSkill = psk;
  const cnt = me.item.count;
  await Battle.doBuff(me, mate);
  assert(mate.sts && mate.sts.power && mate.sts.power.t===5, 'T6b 目标获得强攻 5 回合');
  assert(me.item.count===cnt-1, 'T6c 消耗 1 支强力针');
  assert(me.cds['注射强力针']===1, 'T6d 进入 CD 1');

  // ===== T7 目标集：满血友方 / 自己可选，敌人与远处不可选 =====
  const near = Battle.mkAlly(g.chars[1], 5, 6);
  const far  = Battle.mkAlly(g.chars[2], 5, 9);
  const foe  = Battle.mkZombie('walker', 4, 5, 1);
  near.hp = near.maxHp;   // 满血也应可选（增益不要求掉血）
  Battle.b = mkB([me, near, far, foe]);
  Battle.b.selected = me;
  Battle.b.pendingSkill = psk;
  me.hasAttacked = false; me.cds = {}; me.stamina = 100;
  me.item = { id:'powerneedle', count:2 };
  if (!me.skills.includes(psk)) me.skills.push(psk);   // T6 用尽后技能会被移除，这里补回
  const idx = Battle.unitSkills(me).findIndex(s=>s.name==='注射强力针');
  Battle.pickSkill(idx);
  assert(Battle.b.mode==='skill' && Battle.b.targetMode==='buff', 'T7a 进入 buff 选目标模式');
  const set = (Battle.b.targetSet||[]).map(([r,c])=>`${r},${c}`);
  assert(set.includes('5,5') && set.includes('5,6'), 'T7b 含自己与 1 格内满血友方');
  assert(!set.includes('5,9') && !set.includes('4,5'), 'T7c 不含远处友方与敌人');

  // ===== T8 作用于自己同样生效 =====
  Battle.b = mkB([me, near]);
  Battle.b.pendingSkill = psk;
  me.sts = {}; me.cds = {}; me.item.count = 2;
  await Battle.doBuff(me, me);
  assert(me.sts.power && me.sts.power.t===5, 'T8 对自己使用同样获得强攻');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.log('TEST ERROR', e.stack||e.message); process.exit(1); });
