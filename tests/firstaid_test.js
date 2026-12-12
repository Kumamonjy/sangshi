/* V113/V364 急救丸（回60血+解重伤，医院独占）+ 删除药物治重伤 + canProduce 统一判定 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function mkDuty(cls, name){ const c = Game.createChar(cls, name); c.stamina = 9999; c.injured = false; g.chars.push(c); return c; }

(async () => {
  // T1 道具定义
  const fa = DATA.EQUIPS.firstaid;
  assert(fa && fa.consumable && fa.skill.flatHeal===60, 'T1 急救丸定义：消耗品回 60 血');

  // T2 医院独占配置（V364）
  const P = DATA.PRODUCE.firstaid;
  assert(P.building==='hospitalLv' && P.duty==='hospitalDoc', 'T2a 急救丸医院独占（V364 移除实验室通道）');
  assert(P.stamina===15 && P.mats.med===8 && P.mats.gold===10, 'T2b 配方 15⚡ + 8💊 + 10💰（实验室价，V355 药品 2→8）');
  assert(!P.matsByBuilding && Game.produceMats('firstaid','hospitalLv').gold===10 && Game.produceMats('firstaid','labLv').gold===10, 'T2c 医院/实验室同价（V362 移除分通道价，均 8💊+10💰）');

  // T3 医院通道生产 + canProduce 统一判定
  g.hospitalLv = 1; g.res.med = 10; g.res.gold = 100;
  const doc = mkDuty('doctor','杜医');
  Game.assignHospital(doc.id);
  const chk = Game.canProduce('firstaid');
  assert(chk.ok && chk.worker===doc && chk.mats.med===8 && chk.mats.gold===10, 'T3a canProduce 医院通道按同价 10💰+8💊 判定（V362）');
  Game.makeFirstaid();
  assert((g.bagInst||[]).some(e=>e.id==='firstaid'), 'T3b 医院通道生产入包');
  assert(g.res.med===2 && g.res.gold===90 && doc.stamina===9984, 'T3c 医院通道扣 8💊+10💰 + 15⚡（V362 两通道同价）');

  // T4 canProduce 拦截原因（材料不足路径）
  g.res.med = 0;
  const chk2 = Game.canProduce('firstaid');
  assert(!chk2.ok && chk2.lack && (chk2.why||'').includes('急救丸'), 'T4 材料不足时 why 提示急救丸配方');
  g.res.med = 10;

  // T4b 实验室不再生产急救丸（V364 医院独占）
  const hLv = g.hospitalLv, hDoc = g.hospitalDoc;
  g.hospitalLv = 0; g.hospitalDoc = null; g.labLv = 1; g.res.med = 10; g.res.gold = 100;
  const sci = mkDuty('scientist','钱博士'); Game.assignLab(sci.id);
  const n0 = (g.bagInst||[]).filter(e=>e.id==='firstaid').length;
  Game.makeFirstaid();
  assert((g.bagInst||[]).filter(e=>e.id==='firstaid').length===n0 && g.res.med===10 && g.res.gold===100, 'T4b 实验室已建也不产急救丸（医院独占）');
  g.hospitalLv = hLv; g.hospitalDoc = hDoc; g.labLv = 0;

  // T5 营地使用：重伤角色 → 回 60 血 + 解除重伤 + 背包 -1
  g.bagInst = (g.bagInst||[]).filter(e=>e.id!=='firstaid');   // 清空旧急救丸，保证数量确定
  g.bag.firstaid = 0;
  Game.addEquip('firstaid', 1);
  const hurt = g.chars[0];
  hurt.injured = true; hurt.hp = 10;
  Game.useFirstaid(hurt.id);
  assert(!hurt.injured && hurt.hp===70, `T5a 服用急救丸：解除重伤 + 回 60 血（${hurt.hp}）`);
  assert(Game.bagCount('firstaid')===0 && g.bag.firstaid===0, 'T5b 背包急救丸 -1（实例与计数同步）');

  // T6 无药拦截
  hurt.injured = true; hurt.hp = 10;
  Game.useFirstaid(hurt.id);
  assert(hurt.injured && hurt.hp===10, 'T6 无急救丸时使用被拦截');

  // T7 healInjured 已删除
  assert(Game.healInjured===undefined && UI.healInjured===undefined, 'T7a healInjured 函数已移除');
  assert(!html.includes('治疗 (2药物)'), 'T7b 「治疗 (2药物)」按钮已移除');

  // T8 战斗技能：doHeal 60
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const u = Battle.mkAlly(g.chars[1], 5, 5);
  Battle.b.units.push(u);
  u.hp = 30; Battle.b.pendingSkill = fa.skill;
  await Battle.doHeal(u, u);
  assert(u.hp===90, 'T8 战斗中服用急救丸 30→90（+60）');

  // T9 医院卡渲染含急救丸按钮
  g.hospitalLv = 1;
  UI.campSel='hospital';
  UI.renderBuild();
  UI.openHospitalModal();
  const mh = elems['modal-body'].innerHTML;
  assert(mh.includes('急救丸') && mh.includes('生产'), 'T9 医院生产弹窗含急救丸（V273 旧按钮已删，统一走弹窗）');
  UI.closeModal();

  // T10 打造也走 canProduce：无工匠时 craft club 拦截
  const sm = Game.createChar('civilian','工匠甲'); sm.stamina = 9999; g.chars.push(sm);
  g.workshopLv = 1;
  const chk3 = Game.canProduce('club');
  assert(!chk3.ok && (chk3.why||'').includes('工匠'), 'T10a canProduce 覆盖工坊打造（未指派工匠拦截）');
  Game.assignWorkshop(sm.id);
  g.res.gold = 500; g.res.wood = 30; g.res.metal = 30; g.res.fabric = 30;
  assert(Game.canProduce('club').ok, 'T10b 指派工匠后可打造');

  // T11 状态分类：只存在重伤（V115 移除「受伤」黄标 / 医生减半假优惠 / 旧药物文案）
  assert(!html.includes('tag yellow">受伤'), 'T11a 人物页「受伤」黄标已移除');
  assert(html.includes(`const inj = c.injured ? '<span class="tag red">重伤</span>' : '';`), 'T11b 状态标签只保留重伤');
  assert(!html.includes('medNote') && !html.includes('治疗消耗减半'), 'T11c 医生减半假优惠标签已移除');
  assert(!html.includes('药物使用说明') && html.includes('急救丸使用说明'), 'T11d 仓库面板改为急救丸说明');
  assert(!html.includes('治疗重伤所需药物减半'), 'T11e 医生职业描述不再提药物减半');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.log('TEST ERROR', e); process.exit(1); });
