/* V434 敌人平衡调整（P0/P1）：
   腐蚀喷吐者 防50→10 / 攻45→70（技能 110%→70%）· 炸弹狂人 攻45→70（手雷 200%→130%）
   机枪扫射 70%→60% + 机枪手经验 26→32、赏金 8~11 · 酒鬼 固定40→80%攻击力
   尖啸者经验 20→27、赏金 5~7 · 毒气丧尸移速 1→2 · AI 规划扣除「敌我不分」技能误伤 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1,
  zone:DATA.ZONES[0], doubledReward:false, fires:{}, ice:{} });
const ally = (uid,r,c) => Battle.mkAlly({ uid, name:'幸存者'+uid, cls:'civilian', level:1, exp:0, av:'🧍',
  hp:300, maxHp:300, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, r, c);

(async () => {
  const Z = DATA.ZOMBIES;

  // ===== T1 4★ 攻击力不再低于 3★ =====
  const star = id => Z[id].star;
  const atkOf = id => Z[id].base.atk;
  const s4 = Object.keys(Z).filter(id=>star(id)===4);
  const s3 = Object.keys(Z).filter(id=>star(id)===3);
  const max3 = Math.max(...s3.map(atkOf));
  assert(s4.every(id=>atkOf(id)>=max3), `T1a 4★ 攻击力均 ≥ 3★ 上限（${max3}）；4★ = ${s4.map(id=>atkOf(id)).join('/')}`);

  // ===== T2 腐蚀喷吐者：防10 / 攻70 / 技能70% =====
  const AS = Z.acidspitter;
  assert(AS.base.def===10 && AS.base.atk===70, 'T2a 防御 50→10、攻击 45→70');
  assert(AS.skills[0].mult===0.7 && AS.skills[0].desc.includes('70%'), 'T2b 腐蚀喷流 110%→70%（随攻提升抵消）');
  Battle.b = mkB();
  const sp = Battle.mkZombie('acidspitter', 5, 5, 1); sp.critRate = 0; sp.cds = {};
  const t1 = ally('t1', 5, 6); t1.def = 10;
  Battle.b.units.push(sp, t1);
  const hp0 = t1.hp;
  await Battle.execSkill(sp, { sk: AS.skills[0], dir:[5,7] });
  assert(hp0-t1.hp === Math.round(70*0.7)-10, `T2c 直线伤害 = 70×70% − 防10 = ${Math.round(70*0.7)-10}（实际 ${hp0-t1.hp}）`);

  // ===== T3 炸弹狂人：攻70 / 手雷130% =====
  const BB = Z.raider_bomber;
  assert(BB.base.atk===70 && BB.skills[0].mult===1.3, 'T3a 攻击 45→70、手雷 200%→130%');
  assert(Math.round(BB.base.atk*BB.skills[0].mult)===91 && Math.round(45*2.0)===90, 'T3b 单目标手雷伤害基本不变（90→91）');
  Battle.b = mkB();
  const bz = Battle.mkZombie('raider_bomber', 5, 5, 1); bz.critRate = 0;
  const t2 = ally('t2', 4, 5);
  Battle.b.units.push(bz, t2);
  const hp1 = t2.hp;
  await Battle.execSkill(bz, { sk: BB.skills[0], cell:[4,5] });
  assert(hp1-t2.hp===91, `T3c 手雷命中 -91（实际 -${hp1-t2.hp}）`);

  // ===== T4 机枪手：扫射 60% / 经验 32 / 赏金 8~11 =====
  const MG = Z.raider_mg;
  assert(MG.skills[0].mult===0.6 && MG.exp===32 && MG.gold[0]===8 && MG.gold[1]===11, 'T4a 扫射 70%→60%、经验 26→32、赏金 8~11');
  assert(MG.base.atk===100 && MG.base.range===4, 'T4b 攻 100 / 射程 4 不变');

  // ===== T5 酒鬼：固定40 → 80% 攻击力（随等级成长） =====
  const DK = Z.raider_drunk;
  assert(!DK.skills[0].fixedDmg && DK.skills[0].mult===0.8, 'T5a 燃烧瓶改为 80% 攻击力（非固定值）');
  const dk1 = Battle.mkZombie('raider_drunk', 0, 5, 1);
  const dk10 = Battle.mkZombie('raider_drunk', 0, 5, 10);
  const dummy = { side:'ally', hp:500, maxHp:500, def:0, isDefending:false };
  const d1 = Battle.expectedDamage(dk1, dummy, 0.8);
  const d10 = Battle.expectedDamage(dk10, dummy, 0.8);
  assert(d10 > d1 && d1 >= 44, `T5b 等级越高伤害越高（Lv1 ${d1} → Lv10 ${d10}），不再固定 40`);
  assert(DK.skills[0].burn.turns===2 && DK.skills[0].fire.turns===2, 'T5c 燃烧 2 / 火焰 2 不变');

  // ===== T6 尖啸者收益 / 毒气丧尸移速 =====
  assert(Z.shrieker.exp===24 && Z.shrieker.gold[0]===6 && Z.shrieker.gold[1]===8, 'T6a 尖啸者经验 24、赏金 6~8（V458 收益对齐 3⭐ 档）');
  assert(Z.gasbag.base.move===2, 'T6b 毒气丧尸移速 1→2');
  assert(Z.gasbag.base.range===2 && Z.gasbag.base.atk===35, 'T6c 毒气丧尸射程/攻击不变');

  // ===== T7 AI 规划扣除误伤（敌我不分技能不再隔着同伴开火） =====
  const skMG = MG.skills[0];
  Battle.b = mkB();
  const mg = Battle.mkZombie('raider_mg', 5, 5, 1);
  const p1 = ally('p1', 5, 7), p2 = ally('p2', 5, 8);
  Battle.b.units.push(mg, p1, p2);
  const planFree = Battle.aiPlanZombie(mg, [p1, p2], true);
  assert(planFree && planFree.act.type==='skill' && planFree.act.sk.name==='机枪扫射', 'T7a 两个目标在直线上 → 选扫射');
  const vFree = Battle.aiSkillDamage(mg, skMG, [p1, p2]).total;
  const mate = Battle.mkZombie('raider_mug', 5, 6, 1);   // 同伴站在枪线上
  Battle.b.units.push(mate);
  const vMate = Battle.aiSkillDamage(mg, skMG, [p1, p2]).total;
  assert(vMate < vFree, `T7b 枪线上有同伴 → 技能价值被折价（${vFree} → ${vMate}）`);
  const planMate = Battle.aiPlanZombie(mg, [p1, p2], true);
  assert(planMate && planMate.act.type==='basic', `T7c 折价后改为普攻（实际 ${planMate && planMate.act.type}）`);

  // 毒气丧尸 hostileOnly：只伤幸存者，同伴在范围内不被折价
  const skGB = Z.gasbag.skill;
  Battle.b = mkB();
  const gb = Battle.mkZombie('gasbag', 5, 5, 1);
  const p3 = ally('p3', 5, 6);
  Battle.b.units.push(gb, p3);
  const vNoMate = Battle.aiSkillDamage(gb, skGB, [p3]).total;
  Battle.b.units.push(Battle.mkZombie('walker', 5, 4, 1));
  const vWithMate = Battle.aiSkillDamage(gb, skGB, [p3]).total;
  assert(vWithMate === vNoMate && vNoMate > 0, `T7d hostileOnly 技能不折价（${vNoMate} → ${vWithMate}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
