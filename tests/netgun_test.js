/* V350 新武器「捕猎网枪」🕸️（攻+5/射程2，技能「撒网」：2格单体 20%攻 + 禁锢1回合，CD3/15⚡，38💰+8🧵+4🪵/12⚡） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const [s1, s2] = g.chars;

(async () => {
  // ===== T1 定义与配方 =====
  const wp = DATA.EQUIPS.netgun;
  assert(wp && wp.slot==='weapon' && wp.stats.atk===5 && wp.range===2 && !!wp.skill, 'T1a 网枪：攻+5 / 射程2 / 自带技能');
  const sk = wp.skill;
  assert(sk && sk.name==='撒网' && sk.shape==='target' && sk.range===2 && sk.mult===0.2, 'T1b 撒网：单体 / 射程2 / 20% 攻击力');
  assert(sk.root && sk.root.turns===1 && sk.cost===15 && sk.cd===3, 'T1c 禁锢 1 回合 / 消耗 15 体力 / 冷却 3 回合');
  const nr = DATA.RECIPES.find(r=>r.id==='netgun');
  assert(nr && nr.cost.gold===38 && nr.cost.fabric===8 && nr.cost.wood===4 && nr.stamina===12, 'T1d 配方 38💰+8🧵+4🪵 / 12⚡（V350）');

  // ===== T2 工坊打造 =====
  g.workshopLv = 1;
  const wc = Game.createChar('civilian','工匠网'); wc.stamina = 200; wc.injured = false; g.chars.push(wc);
  Game.assignWorkshop(wc.id);
  g.res.gold = 300; g.res.fabric = 30; g.res.wood = 30;
  Game.craft('netgun');
  const inst = (g.bagInst||[]).find(e=>e.id==='netgun');
  assert(inst && Game.bagCount('netgun')===1, 'T2a 网枪入包');

  // ===== T3 穿戴生效 =====
  s1.range = 1; s1.critRate = 0;
  const atk0 = Game.effAtk(s1);
  Game.equipChar(s1.id,'weapon',inst.uid);
  assert(Game.effAtk(s1)===atk0+5 && Game.effRange(s1)===2, 'T3a 网枪：攻击+5 / 射程 2 生效');

  // ===== T4 战斗结算：撒网 20% 伤害 + 禁锢 1 回合 =====
  const me = Battle.mkAlly(s1, 5, 5);
  const foe = Battle.mkZombie('walker', 5, 7, 1);   // 曼哈顿距离 2，射程边缘
  me.hp = me.maxHp = 300; foe.hp = foe.maxHp = 300;
  foe.def = 0; me.atk = 40; me.critRate = 0;
  Battle.b = { units:[me, foe], selected:me,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const msk = me.skills.find(x=>x.name==='撒网');
  assert(!!msk, 'T4a 装备后「撒网」进入技能栏');
  me.stamina = 100;
  await Battle.execSkill(me, { sk: msk, cell:[5, 7] });
  assert(foe.hp === 292, `T4b 20% 攻击力 = 8 伤（余 ${foe.hp}）`);
  assert(foe.sts && foe.sts.root && foe.sts.root.t===1, 'T4c 命中后禁锢 1 回合');
  assert(me.stamina === 85, `T4d 消耗 15 体力（余 ${me.stamina}）`);
  assert(Battle.skCd(me, msk)===3, 'T4e 冷却 3 回合');
  Battle.newRoundReset(me);
  assert(Battle.skCd(me, msk)===2, 'T4f 下一回合冷却 2');

  // ===== T5 禁锢语义 =====
  assert(DATA.STATUSES.root && DATA.STATUSES.root.desc.includes('无法移动'), 'T5 禁锢状态定义：无法移动仍可攻击/技能/休息');

  // ===== T6 百科自动收录 =====
  UI.wikiTab='equip'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  assert(wiki.includes('捕猎网枪') && wiki.includes('撒网'), 'T6 百科装备页自动收录网枪与撒网');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
