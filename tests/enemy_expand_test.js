/* V278 敌人扩充：丧尸 3 种（装甲/扑袭/寒颤）+ 劫掠者 3 种（医师/机枪手/匪首 Boss）
   寒颤尸命中冰冻 1 回合；机枪手直线扫射流血；医师治疗同伙；匪首坐镇野外营地（哨援召唤+重斩） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function freshBattle(allies, enemies, zid='camp') {
  Battle.b = { units:[...allies, ...enemies], selected:allies[0]||null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
    zLevel:1, speed:1, zone:DATA.ZONES.find(z=>z.id===zid), doubledReward:false, pendingSkill:null, targetMode:null };
  return Battle.b;
}
const mkAllyAt = (cls,name,r,c) => { const ch = Game.createChar(cls,name,false); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };

(async () => {
  // ===== T1 数据定义 =====
  const ZM = DATA.ZOMBIES;
  assert(ZM.armored && ZM.armored.base.def===35 && ZM.armored.base.maxHp>=250 && ZM.armored.skills[0].shape==='target' && ZM.armored.skills[0].mult>=1.3, 'T1a 装甲丧尸：高防坦克（V459 防御 28→35）+重锤镇压');
  assert(ZM.pouncer && ZM.pouncer.base.move===5 && ZM.pouncer.base.maxHp<=160 && ZM.pouncer.skills[0].bleed && ZM.pouncer.skills[0].mult>=1.4, 'T1b 扑袭尸：move5 皮薄攻高+流血扑击');
  assert(ZM.chiller && ZM.chiller.skills[0].freeze && ZM.chiller.skills[0].freeze.turns===1, 'T1c 寒颤尸：命中冰冻 1 回合');
  assert(ZM.raider_medic && ZM.raider_medic.skills[0].type==='heal' && ZM.raider_medic.skills[0].mult===1.5 && ZM.raider_medic.skills[0].range===2 && ZM.raider_medic.skills[0].includeSelf, 'T1d 劫掠医师：战地急救（heal 1.5x range2 含自己）');
  assert(ZM.raider_mg && ZM.raider_mg.skills[0].shape==='line' && ZM.raider_mg.skills[0].lineLen===4 && ZM.raider_mg.skills[0].bleed && ZM.raider_mg.base.range===4, 'T1e 机枪手：直线扫射 4 格+流血（V432 普攻射程 4 / V433 技能 4 格）');
  assert(ZM.raider_boss && ZM.raider_boss.star===5 && !ZM.raider_boss.boss && ZM.raider_boss.species==='raider' && ZM.raider_boss.skills.length===2
    && ZM.raider_boss.skills.find(s=>s.type==='attack'&&s.mult>=1.6) && ZM.raider_boss.skills.find(s=>s.type==='summon'&&s.summonType==='raider_mug'&&s.requireHpLost), 'T1f 匪首：⭐5 双技能（重斩+哨援召唤劫匪）');
  assert(ZM.armored.species==='zombie' && ZM.pouncer.species==='zombie' && ZM.chiller.species==='zombie', 'T1g 新丧尸默认 species=zombie（图鉴自动分组）');

  // ===== T2 区域投放：只看星级 + 物种大类（同星同物种等概率，不做类型白名单） =====
  const Z = id => DATA.ZONES.find(z=>z.id===id);
  const can = (id, st, k) => Battle.zoneStarPool(Z(id), st).includes(k);
  assert(can('hospital',3,'chiller') && can('forest',3,'pouncer'), 'T2a 医院 3★ 可刷寒颤尸 / 林场 3★ 可刷扑袭尸');
  assert(can('factory',3,'armored') && can('factory',3,'chiller') && can('street',3,'armored') && can('street',3,'pouncer'), 'T2b 工厂/商业街可刷装甲丧尸与扑袭尸');
  assert(can('base',4,'raider_mg') && can('casino',4,'raider_mg') && can('base',3,'armored') && can('base',3,'raider_medic'), 'T2c 军事基地/赌场 4★ 可刷机枪手、军事基地 3★ 可刷装甲/医师');
  assert(!Z('street').starMix[4], 'T2c2 商业街无 4★ 名额，机枪手不会在那里出现');
  assert(can('camp',3,'raider_medic'), 'T2d 野外营地 3★ 可刷劫掠医师');
  const camp = DATA.ZONES.find(z=>z.id==='camp');
  assert(camp.boss===false && !camp.bossType, 'T2e 野外营地不再出现匪首（V319 取消 Boss 配置）');

  // ===== T3 mkZombie 单位聚合与阵营标签 =====
  const zA = Battle.mkZombie('armored', 0, 5, 1);
  assert(zA.hp===280 && zA.def===35 && zA.clsTag==='丧尸', 'T3a 装甲丧尸单位生成（1级无成长，V459 防35）');
  const zB = Battle.mkZombie('raider_boss', 0, 5, 1);
  assert(zB.name==='匪首' && zB.clsTag==='匪徒' && zB.star===5 && zB.skills.length===2, 'T3b 匪首单位：⭐5 / 匪徒标签 / 双技能（V455 去 Boss 后缀）');
  assert(Battle.mkZombie('raider_medic', 0, 5, 1).clsTag==='匪徒' && Battle.mkZombie('raider_mg', 0, 5, 1).clsTag==='匪徒', 'T3c 劫掠者单位标签=匪徒');

  // ===== T4 寒颤尸冰冻 =====
  const a1 = mkAllyAt('soldier','甲', 4, 5);
  const zC = Battle.mkZombie('chiller', 5, 5, 1);
  freshBattle([a1], [zC], 'hospital');
  await Battle.execSkill(zC, { sk: ZM.chiller.skills[0], target: a1 });
  assert(a1.sts.frozen && a1.sts.frozen.t===1 && a1.hp<a1.maxHp, `T4a 寒颤触碰命中：冰冻 1 回合+伤害 ${a1.maxHp-a1.hp}`);
  assert(a1.sts && a1.sts.frozen, 'T4b 冰冻状态挂载成功（本回合无法行动）');

  // ===== T5 机枪手直线扫射 =====
  const a2 = mkAllyAt('soldier','乙', 3, 5);
  const a3 = mkAllyAt('soldier','丙', 4, 5);
  const zG = Battle.mkZombie('raider_mg', 5, 5, 1);
  freshBattle([a2, a3], [zG], 'street');
  await Battle.execSkill(zG, { sk: ZM.raider_mg.skills[0], dir: [4,5] });   // 朝上方扫射
  assert(a2.sts.bleed && a2.sts.bleed.t===2 && a3.sts.bleed && a3.sts.bleed.t===2 && a2.hp<a2.maxHp && a3.hp<a3.maxHp, 'T5a 机枪扫射直线贯穿：2 目标全部命中+流血 2 回合');

  // ===== T6 劫掠医师治疗 =====
  const wk = Battle.mkZombie('raider_mug', 5, 5, 1);
  wk.hp = 50;
  const med = Battle.mkZombie('raider_medic', 6, 5, 1);
  const a4 = mkAllyAt('soldier','丁', 1, 5);
  freshBattle([a4], [wk, med], 'camp');
  const healAmt = Math.round(1.5 * Battle.effAtk(med));
  const plan = Battle.aiPlanZombie(med, Battle.b.units.filter(x=>x.side==='ally'&&x.hp>0));
  assert(plan && plan.act.type==='heal' && plan.act.target===wk, 'T6a AI 优先治疗重伤同伙（而非普攻玩家）');
  await Battle.aiExecuteZombie(med, { type:'heal', sk: ZM.raider_medic.skills[0], target: wk });
  assert(wk.hp===50+healAmt, `T6b 战地急救回复 ${healAmt} 生命`);
  assert(med.cds['战地急救']===3, 'T6c 治疗进入 CD3');

  // ===== T7 匪首哨援+满血约束 =====
  const boss = Battle.mkZombie('raider_boss', 5, 5, 1);
  const a5 = mkAllyAt('soldier','戊', 1, 5);
  freshBattle([a5], [boss], 'camp');
  let pl = Battle.aiPlanZombie(boss, [a5]);
  assert(pl && pl.act.type!=='summon', 'T7a 满血时哨援不触发（requireHpLost）');
  boss.hp = boss.maxHp - 100;
  pl = Battle.aiPlanZombie(boss, [a5]);
  assert(pl && pl.act.type==='summon', 'T7b 受伤后哨援成为首选（9000+ 价值）');
  const b7 = freshBattle([a5], [boss], 'camp');
  await Battle.aiExecuteZombie(boss, { type:'summon', sk: ZM.raider_boss.skills.find(s=>s.type==='summon'), spots:[[4,4],[4,6]], n:2 });
  assert(b7.units.filter(u=>u.zombieType==='raider_mug').length===2, 'T7c 吹哨增援召唤 2 名劫匪');
  assert(boss.cds['吹哨增援']===5, 'T7d 哨援进入 CD5');

  // ===== T8 营地部署（V319 取消匪首） =====
  const b8 = freshBattle([], [], 'camp');
  Battle.spawnEnemies(b8, camp, 1, 0, 3);
  assert(b8.units.filter(u=>u.side==='enemy').length===3, `T8a 野外营地只刷 3 匪徒、无首领（实际 ${b8.units.filter(u=>u.side==='enemy').length}）`);
  assert(!b8.units.some(u=>u.zombieType==='raider_boss'), 'T8b 营地不再出现匪首（Boss 保留在其他系统可用）');
  const b9 = freshBattle([], [], 'hospital');
  Battle.spawnEnemies(b9, DATA.ZONES.find(z=>z.id==='hospital'), 1, 0, 2);
  assert(!b9.units.some(u=>u.boss), 'T8c 非 Boss 区域不刷首领');

  // ===== T9 图鉴/文案 =====
  assert(['装甲丧尸','扑袭尸','寒颤尸','劫掠医师','劫掠机枪手','匪首'].every(n=>html.includes(n)), 'T9a 百科图鉴自动收录 6 新敌');
  assert(html.includes('野外营地、废弃金库与危险度 3+ 区域'), 'T9b 劫掠者出没文案（含野外营地与金库）');
  assert(html.includes("Z.bossType||'behemoth'"), 'T9c 探索界面 Boss 名称按 bossType 显示');
  assert(html.includes('使其冰冻 1 回合'), 'T9d 寒颤尸技能文案');
  assert(html.includes('5⭐ 强敌 10~12💰'), 'T9e 击杀赏金文案覆盖 5⭐（V455 去 Boss 描述）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
