/* V442 重构：
   ① 死亡结算统一到 Battle.handleDeath（普攻/状态/固定伤害/爆炸共用：击杀统计、自爆、工事摧毁、重伤）
   ② 槽位名 / 属性中文名 / 强度权重统一到 DATA.SLOTS、DATA.STAT_NAMES、DATA.EQ_POWER_W */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

const mkBattle = () => { Battle.b = { units:[], selected:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
  zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false }; };
const logs = () => (Battle.b.log||[]).flatMap(e=>e.msgs||[]);
const killOf = u => ((Battle.b.stats[u.uid]||{}).kill)||0;

(async () => {
  const c = Game.createChar('soldier','甲'); c.stamina = 9999; c.talents = []; Game.applyTalents(c); Game.recalc(c); g.chars.push(c);
  mkBattle();
  const hero = Battle.mkAlly(c, 5, 5);
  hero.critRate = 0; Battle.b.units.push(hero);

  // ===== A1 普攻致死：击杀统计 + 战报 + 自爆 =====
  const z1 = Battle.mkZombie('bomber', 5, 7, 1);   // 自爆丧尸
  z1.hp = 1; Battle.b.units.push(z1);
  await Battle.applyDamage(hero, z1, 999, false, 1, null);
  assert(z1.hp===0 && z1.exploded===true, 'A1a 普攻击杀自爆丧尸会引爆');
  assert(killOf(hero)===1, `A1b 击杀统计 +1（${killOf(hero)}）`);
  assert(logs().some(x=>x.m.includes('被击杀')), 'A1c 战报写明被击杀');

  // ===== A2 状态致死（毒发）：同样统计击杀 + 引爆 + 保留「毒发身亡」文案 =====
  const z2 = Battle.mkZombie('bomber', 5, 9, 1);
  z2.hp = 10; z2.sts = { poison:{ t:3, from:hero.uid } }; Battle.b.units.push(z2);
  Battle.b.log = [];
  await Battle.statusDamage(z2, 'poison', '毒发');
  assert(z2.hp===0 && z2.exploded===true, 'A2a 毒发身亡同样触发自爆');
  assert(killOf(hero)===2, `A2b 毒发击杀计入统计（${killOf(hero)}）`);
  assert(logs().some(x=>x.m.includes('毒发身亡')), 'A2c 毒发身亡文案保留');

  // ===== A3 固定伤害技能致死：统计 + 引爆 =====
  const z3 = Battle.mkZombie('bomber', 5, 3, 1);
  z3.hp = 5; Battle.b.units.push(z3);
  hero.hasAttacked = false; hero.cds = {}; hero.stamina = 100;
  await Battle.execSkill(hero, { sk: DATA.CLASSES.nurse.skills.find(s=>s.fixedDmg), targets:[z3] });
  assert(z3.hp===0 && z3.exploded===true, 'A3a 固定伤害击杀也会引爆');
  assert(killOf(hero)===3, `A3b 固定伤害击杀计入统计（${killOf(hero)}）`);

  // ===== A4 我方被状态打死：重伤、体力清零 =====
  const ally2 = Battle.mkAlly(c, 2, 2); ally2.hp = 5; ally2.stamina = 60;
  ally2.sts = { poison:{ t:3, from:z1.uid } }; Battle.b.units.push(ally2);
  await Battle.statusDamage(ally2, 'poison', '毒发');
  assert(ally2.hp===0 && ally2.stamina===0, 'A4a 我方毒发倒下 → 生命/体力清零');
  assert(c.stamina===0, 'A4b 体力同步回角色（重伤）');

  // ===== A5 工事被击毁：不计击杀 =====
  const tw = { uid:'tw1', name:'箭塔', icon:'🏯', side:'ally', isTower:true, hp:1, maxHp:100, sts:{}, cds:{} };
  Battle.b.units.push(tw);
  const before = killOf(hero);
  Battle.rawDamage(tw, 999, hero);
  Battle.handleDeath(tw, { src: hero });
  assert(tw.hp===0 && killOf(hero)===before, 'A5a 击毁工事不增加击杀数');
  assert(logs().some(x=>x.m.includes('被摧毁')), 'A5b 工事摧毁有战报');

  // ===== A6 重复调用安全（自爆只触发一次） =====
  const first = Battle.handleDeath(z1, { src: hero });
  assert(first===false && z1.hp===0, 'A6 死亡后再调用 handleDeath 不重复结算');

  // ===== B1 槽位名统一取自 DATA.SLOTS =====
  assert(DATA.SLOTS.every(s=>UI.slotCn(s.id)===s.name), 'B1a 所有槽位名与 DATA.SLOTS 一致');
  assert(UI.slotCn('backpack')==='背包' && UI.slotCn('zzz')==='zzz', 'B1b 背包=背包 / 未知槽位回退 id');

  // ===== B2 属性行 / 对比共用映射 =====
  assert(UI.eqStatsStr(DATA.EQUIPS.canvasbag, 0)==='体+15　回体+5', `B2a 帆布背包属性行（${UI.eqStatsStr(DATA.EQUIPS.canvasbag,0)}）`);
  assert(UI.eqStatsStr(DATA.EQUIPS.revolver, 0)==='攻+50　暴击+10%', `B2b 左轮属性行（${UI.eqStatsStr(DATA.EQUIPS.revolver,0)}）`);
  const diff = UI.equipDiff({ id:'revolver', lv:0 }, { id:'pistol', lv:0 });
  assert(diff.includes('攻击+25') && diff.includes('暴击+7%'), `B2c 对比用全名（${diff.replace(/<[^>]+>/g,'')}）`);

  // ===== B3 强度分权重来自 DATA.EQ_POWER_W =====
  const W = DATA.EQ_POWER_W;
  const s = Game.itemStats('crystalshoes', 0);
  const exp = Math.round((s.hp||0)*W.hp + (s.def||0)*W.def + (s.critRate||0)*W.critRate + (s.critDmg||0)*W.critDmg);
  assert(UI.equipPower({ id:'crystalshoes', lv:0 })===exp, `B3a 强度分 = 权重折算（${exp}）`);
  assert(W.atk===3 && W.def===4 && W.move===30 && W.range===12, 'B3b 权重表含射程/移速项');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
