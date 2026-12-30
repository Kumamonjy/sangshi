/* V412 医院/实验室与工坊对齐：升级效果改为「材料 -10%/级」（不再 -2⚡体力）；弹窗加等级折扣提示 / 金币排序 / 分类页签 */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 折扣公式：Lv.1 无折扣，Lv.5 -40%（逐项向上取整）=====
  g.hospitalLv = 1; g.labLv = 1;
  let m = Game.produceMats('bandage', 'hospitalLv');
  assert(m.fabric===2 && m.med===3, 'T1a Lv.1 无折扣（绷带 2🧵+3💊）');
  g.hospitalLv = 5;
  m = Game.produceMats('bandage', 'hospitalLv');
  assert(m.fabric===2 && m.med===2, 'T1b 医院 Lv.5：绷带 2🧵+3💊 → 2🧵+2💊');
  m = Game.produceMats('firstaid', 'hospitalLv');
  assert(m.med===8 && m.gold===12, `T1c 急救丸 Lv.5：12💊+20💰 → ${m.med}💊+${m.gold}💰（V498）`);
  g.labLv = 5;
  m = Game.produceMats('antidote', 'labLv');
  assert(m.gold===6 && m.metal===2 && m.med===4, 'T1d 实验室 Lv.5：解毒针 10💰+2⚙️+6💊 → 6💰+2⚙️+4💊');
  assert(Game.buildDiscount('labLv')===0.6 && Game.buildDiscount('workshopLv')===1, 'T1e 折扣函数：实验室 Lv.5 = 0.6；工坊未建按 Lv.1');

  // ===== T2 体力不再随等级下降 =====
  assert(Game.produceStamina(DATA.PRODUCE.antidote)===10 && Game.produceStamina(DATA.PRODUCE.bandage)===10, 'T2a 生产体力统一固定 10⚡（V499，与等级无关）');
  assert(Game.produceStamina(DATA.PRODUCE.antidote, 'labLv')===10, 'T2b 旧调用方式仍返回 10⚡（兼容）');

  // ===== T3 实际生产按折后材料扣费 =====
  const sci = Game.createChar('scientist', '林博士'); sci.stamina = 9999; g.chars.push(sci);
  Game.assignLab(sci.id);
  g.res.gold = 6; g.res.metal = 2; g.res.med = 4;
  const chk = Game.canProduce('antidote');
  assert(chk.ok && chk.mats.gold===6 && chk.mats.med===4 && chk.stamina===10, 'T3a canProduce 使用折后材料 + 固定体力');
  Game.produce('antidote');
  assert((g.bagInst||[]).some(e=>e.id==='antidote'), 'T3b 生产成功入包');
  assert(g.res.gold===0 && g.res.metal===0 && g.res.med===0 && sci.stamina===9989, 'T3c 实扣 6💰+2⚙️+4💊 / 10⚡（V499）');
  const chk2 = Game.canProduce('antidote');
  assert(!chk2.ok && chk2.why.includes('材料不足'), `T3d 缺料时给出提示（${chk2.why}）`);
  const lackTxt = Game.produceConfig('antidote').lackMsg('labLv');
  assert(lackTxt.includes('6') && lackTxt.includes('4'), `T3e 缺料文案使用折后数量（${lackTxt}）`);

  // ===== T4 建筑卡：升级说明改为材料 -10%，并显示当前折扣 tag =====
  g.labLv = 5; g.hospitalLv = 5;
  UI.campSel = 'lab'; UI.renderBuild();
  let bh = elems['build-page'].innerHTML;
  assert(bh.includes('每升 1 级生产/打造材料消耗 -10%') && bh.includes('材料 -40%'), 'T4a 实验室卡：材料 -10%/级 + 当前 -40%');
  assert(!bh.includes('体力 -2⚡') && !bh.includes('生产体力'), 'T4b 实验室卡不再出现「生产体力 -2⚡」');
  UI.campSel = 'hospital'; UI.renderBuild();
  bh = elems['build-page'].innerHTML;
  assert(bh.includes('每升 1 级生产材料消耗 -10%') && bh.includes('材料 -40%'), 'T4c 医院卡：材料 -10%/级 + 当前 -40%');

  // ===== T5 功能弹窗对齐工坊：折扣提示 + 金币排序 + 分类页签 =====
  UI.openBuildingModal('lab');
  let mm = elems['modal-body'].innerHTML;
  assert(mm.includes('实验室 Lv.5（材料 -40%）'), 'T5a 实验室弹窗标题行显示当前折扣');
  assert(mm.includes('💰 金币') && mm.includes('UI.toggleBmSort()'), 'T5b 金币排序按钮（与工坊一致）');
  assert(mm.includes('🧪 消耗品 2') && mm.includes('🗡️ 武器 1'), 'T5c 分类页签：消耗品 2 / 武器 1');
  assert(mm.includes(UI.fmtMatsColored(Game.produceMats('antidote', 'labLv'))), 'T5d 列表显示折后解毒针材料（工坊同款彩色成本行）');
  UI.openBmCat('weapon');
  mm = elems['modal-body'].innerHTML;
  assert(mm.includes('麻醉猎枪') && !mm.includes('解毒针'), 'T5e 切到武器页签只显示麻醉猎枪');
  UI.openBuildingModal('hospital');
  mm = elems['modal-body'].innerHTML;
  assert(mm.includes('医院 Lv.5（材料 -40%）') && mm.includes('💰 金币'), 'T5f 医院弹窗同样有折扣提示与排序按钮');

  // ===== T6 医院 Lv.5 实际生产扣费 =====
  const doc = Game.createChar('doctor', '杜医'); doc.stamina = 9999; g.chars.push(doc);
  Game.assignHospital(doc.id);
  g.res.fabric = 2; g.res.med = 2;
  Game.produce('bandage');
  assert(g.res.fabric===0 && g.res.med===0 && doc.stamina===9989, 'T6 医院 Lv.5 绷带只扣 2🧵+2💊（原 3💊）/ 10⚡');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
