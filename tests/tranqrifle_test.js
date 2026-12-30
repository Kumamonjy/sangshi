/* V411 新武器「麻醉猎枪」：实验室专属打造（科学家当值）/ 不可掉落 / 远程麻醉（3格 120% + 眩晕1，25⚡ CD4） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function mkDuty(cls, name){ const c = Game.createChar(cls, name); c.stamina = 9999; c.injured = false; g.chars.push(c); return c; }

(async () => {
  // ===== T1 定义 =====
  const T = DATA.EQUIPS.tranqrifle;
  assert(T && T.name==='麻醉猎枪' && T.slot==='weapon' && T.icon==='💉', 'T1a 麻醉猎枪注册（武器槽 💉）');
  assert(T.stats.atk===10 && !T.stats.critRate && T.range===3, 'T1b 攻击 +10 / 射程 3');
  assert(T.desc.includes('实验室专属打造') && T.desc.includes('不可掉落'), 'T1c desc 标注实验室专属/不可掉落');

  // ===== T2 技能参数 =====
  const sk = T.skill;
  assert(sk.name==='远程麻醉' && sk.shape==='target' && sk.range===3 && sk.mult===1.2, 'T2a 远程麻醉：3 格单体 120%');
  assert(sk.stun && sk.stun.turns===1 && sk.cost===25 && sk.cd===4, 'T2b 眩晕 1 回合 / 25⚡ / CD4');

  // ===== T3 配方：实验室专属，不吃工坊折扣 =====
  const R = DATA.RECIPES.find(r=>r.id==='tranqrifle');
  assert(R && R.building==='labLv' && R.duty==='labChef', 'T3a 配方挂在实验室 + 科学家岗位');
  assert(R.cost.gold===130 && R.cost.metal===20 && R.cost.fabric===14 && R.cost.med===6 && R.stamina===20, 'T3b 打造价 130💰/20⚙️/14🧵/6💊/20⚡');
  g.workshopLv = 5;
  assert(Game.craftCost('tranqrifle').gold===130, 'T3c 工坊满级也不打折（实验室专属配方）');
  g.labLv = 5;
  assert(Game.produceStamina(Game.produceConfig('tranqrifle'))===20, 'T3d 升级不再降体力（固定 20⚡，V412）');
  assert(Game.craftCost('tranqrifle').gold===78, 'T3e 实验室 Lv.5 打造材料 -40%（130→78💰）');
  assert(Game.craftCost('tranqrifle', 1).gold===28, 'T3f 强化 +1 = 78×0.35≈28💰');

  // ===== T4 只能实验室打造：工坊列表不含，实验室弹窗含 =====
  UI.craftTab = 'weapon'; UI.openCraftModal();
  assert(!elems['modal-body'].innerHTML.includes('麻醉猎枪'), 'T4a 工坊打造列表不含麻醉猎枪');
  UI.openBuildingModal('lab');
  UI.openBmCat('weapon');
  const lm = elems['modal-body'].innerHTML;
  assert(lm.includes('麻醉猎枪') && lm.includes('专属打造') && lm.includes('>打造<'), 'T4b 实验室弹窗武器页签含麻醉猎枪与「打造」按钮（V501 命名统一）');

  // ===== T5 canProduce 三级拦截：无实验室 / 无科学家 / 材料体力够 =====
  g.labLv = 0; g.labChef = null;
  let chk = Game.canProduce('tranqrifle');
  assert(!chk.ok && chk.why.includes('实验室'), 'T5a 未建实验室时拦截');
  g.labLv = 1;
  chk = Game.canProduce('tranqrifle');
  assert(!chk.ok && chk.why.includes('科学家'), 'T5b 实验室无科学家当值时拦截');
  const sci = mkDuty('scientist','林博士');
  Game.assignLab(sci.id);
  g.res.gold = 500; g.res.metal = 50; g.res.fabric = 50; g.res.med = 20;
  chk = Game.canProduce('tranqrifle');
  assert(chk.ok && chk.worker===sci && chk.mats.gold===130, 'T5c 科学家当值 + 材料充足后可打造');

  // ===== T6 打造执行：扣材料/体力、入背包 =====
  Game.produce('tranqrifle');
  const inst = (g.bagInst||[]).find(e=>e.id==='tranqrifle');
  assert(inst, 'T6a 打造后进入背包');
  assert(g.res.gold===370 && g.res.metal===30 && g.res.fabric===36 && g.res.med===14, 'T6b 扣 130💰/20⚙️/14🧵/6💊');
  assert(sci.stamina===9999-20, 'T6c 扣科学家 20⚡');

  // ===== T7 战斗：3 格 120% + 眩晕 =====
  const atk0 = Game.effAtk(sci);
  Game.equipChar(sci.id, 'weapon', inst.uid);
  assert(Game.effAtk(sci)===atk0+10, 'T7a 攻击力 +10 生效');
  assert(Game.effRange(sci)===3, 'T7b 射程 3');
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const u = Battle.mkAlly(sci, 5, 5);
  const foe = Battle.mkZombie('walker', 5, 8, 1);   // 距离 3
  Battle.b.units.push(u, foe);
  u.stamina = 100; u.critRate = 0;
  const hp0 = foe.hp;
  await Battle.execSkill(u, { sk, dir:[5,8] });
  const dmg = Math.max(1, Math.round(u.atk*1.2) - foe.def);
  assert(foe.hp===hp0-dmg, `T7c 3 格目标受到 round(atk×1.2)-防 伤害（-${dmg}）`);
  assert(foe.sts && foe.sts.stun && foe.sts.stun.t===1, 'T7d 目标眩晕 1 回合');
  assert(u.stamina===75 && u.cds['远程麻醉']===4, 'T7e 消耗 25⚡ / 进 CD 4 回合');

  // ===== T8 强化只在实验室：工坊升级列表不含，实验室含 =====
  g.bagInst.push({ uid:'tq_x', id:'tranqrifle', lv:0 });
  UI.openUpgradeModal();
  assert(!elems['modal-body'].innerHTML.includes('麻醉猎枪'), 'T8a 工坊升级弹窗不含麻醉猎枪');
  UI.openBuildingModal('lab');
  assert(elems['modal-body'].innerHTML.includes('实验室装备强化'), 'T8b 实验室弹窗提供强化入口');
  Game.upgradeEquip('tq_x');
  const up = g.bagInst.find(e=>e.uid==='tq_x');
  assert(up && up.lv===1, 'T8c 在实验室升级到 +1');
  assert(UI.bmKey==='lab', 'T8d 升级后停留在实验室弹窗（不回工坊）');

  // ===== T9 不可掉落：任意区域采样 0 件 + 百科标注实验室打造 =====
  let hits = 0;
  DATA.ZONES.forEach(Z=>{ for (let i=0;i<400;i++){ const e = Battle.rollDropEquip(Z); if (e && e.id==='tranqrifle') hits++; } });
  assert(hits===0, `T9a 全区域 400×${DATA.ZONES.length} 次采样不掉落（实际 ${hits}）`);
  assert((DATA.CRAFT_ONLY||[]).includes('tranqrifle'), 'T9b CRAFT_ONLY 清单含麻醉猎枪');
  UI.wikiTab = 'equip'; UI.wikiEquipSlot = 'weapon'; UI.openWiki();
  const w = elems['wiki-content'].innerHTML;
  assert(w.includes('💉 麻醉猎枪') && w.includes('实验室打造'), 'T9c 百科装备页获取途径 =「实验室打造」');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
