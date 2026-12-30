/* V275 建筑首屏大类化：各建筑面板只留「功能大类按钮 + 升级行 + 一行状态」，操作/详情进弹窗 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // 准备：各建筑 Lv1 + 各职业角色
  ['kitchenLv','dormLv','gymLv','farmLv','hospitalLv','labLv'].forEach(k=>g[k]=1);
  g.workshopLv = 1;
  const mk = (cls,name)=>{ const c = Game.createChar(cls,name); c.stamina=100; c.injured=false; g.chars.push(c); return c; };
  const chef = mk('chef','厨子阿福'), sci = mk('scientist','科学怪人'), doc = mk('doctor','华大夫'),
        farm = mk('civilian','农夫老张'), sol = mk('soldier','兵哥'), nur = mk('nurse','南护士');
  g.res.food = 50; g.res.gold = 500; g.res.med = 30;
  Game.assignKitchen(chef.id); Game.assignFarm(farm.id); Game.assignLab(sci.id);   // 预先指派（一人一岗，互不冲突）

  const panel = () => { UI.renderBuild(); return elems['build-page'].innerHTML; };

  // ===== T1 厨房：首屏大类按钮 + 状态行，操作进弹窗 =====
  UI.campSel='kitchen';
  let p = panel();
  assert(p.includes('UI.openKitchenModal(true)') && p.includes('🍳 生产'), 'T1a 厨房首屏 [指派][生产]（V475 按钮与其它资源建筑统一）');
  assert(!p.includes('Game.cookBread()'), 'T1b 首屏不再有旧烤面包执行按钮');
  assert(p.includes('面包 / 甜品 / 蛋糕'), 'T1b2 首屏说明按 DATA.PRODUCE 自动列出可制造食品');
  assert(p.includes('厨子阿福'), 'T1c 首屏一行状态显示厨师');
  UI.openKitchenModal();
  let mh = elems['modal-body'].innerHTML;
  // V475 一个「生产」入口 → 弹窗内多种食物（V478：行文案「材料 → 恢复效果」，右侧统一「制作」）
  assert(mh.includes('面包') && mh.includes('甜品') && mh.includes('蛋糕'), 'T1d 生产弹窗列出多种可制造食物');
  assert(mh.includes('2🍞') && mh.includes('3🍞') && mh.includes('5🍞'), 'T1d2 各行显示各自材料成本');
  assert(mh.includes('2🍞 → 恢复 20⚡') && mh.includes('3🍞 → 恢复 15⚡ + 30❤️') && mh.includes('5🍞 → 恢复 30⚡ + 50❤️'), 'T1d3 各行「材料 → 恢复效果」，不带 +10⚡（V479）');
  assert((mh.match(/>×1<\/button>/g)||[]).length === 3 && mh.includes('最大'), 'T1d4 右侧按钮统一为「×1 / ×5 / 最大」（V501）');
  assert(mh.includes('厨子阿福') && mh.includes('👨‍🍳'), 'T1e 弹窗显示当值厨师');
  UI.closeModal();

  // ===== T2 农场：首屏 [指派]，弹窗任意职业候选 =====
  UI.campSel='farm';
  p = panel();
  assert(p.includes('UI.openFarmModal(true)') && p.includes('农夫老张'), 'T2a 农场首屏 [指派] + 状态行');
  UI.openFarmModal(true);
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('农夫老张') || mh.includes('兵哥'), 'T2b 弹窗候选含成员');
  assert(mh.includes('任意职业'), 'T2c 农场弹窗说明任意职业');
  UI.closeModal();

  // ===== T3 健身房：首屏 [训练管理]，弹窗指派/撤下 =====
  UI.campSel='gym';
  p = panel();
  assert(p.includes('UI.openGymModal()') && p.includes('🏋️ 训练管理'), 'T3a 健身房首屏 [训练管理]');
  UI.openGymModal();
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('训练位') && mh.includes('craft-pick'), 'T3b 弹窗显示训练位与候选');
  Game.assignGym(sol.id);
  UI.renderGymModal();
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('兵哥') && mh.includes('训练中'), 'T3c 指派后弹窗显示训练中');
  UI.closeModal();

  // ===== T4 实验室：与医院同构 [指派][生产]，旧三按钮删除 =====
  UI.campSel='lab';
  p = panel();
  assert(p.includes("UI.openBuildingModal('lab', true)") && p.includes('🧪 生产') && p.includes('🔨 打造'), 'T4a 实验室首屏 [指派][生产][打造]（V501）');
  assert(!p.includes('Game.makeAntidote()') && !p.includes('Game.makePainkiller()'), 'T4b 旧三生产按钮已删除');
  assert(p.includes('科学怪人'), 'T4c 首屏一行状态显示实验员');
  UI.openBuildingModal('lab');
  mh = elems['modal-body'].innerHTML;
  ['解毒针','强力针'].forEach(n=>assert(mh.includes(n), `T4d 弹窗产物含 ${n}`));
  assert(!mh.includes('止痛药') && !mh.includes('急救丸'), 'T4d2 实验室不再产止痛药/急救丸（V364 医院独占）');
  assert(!mh.includes('华大夫'), 'T4e 实验室弹窗候选不含非科学家（切换正确）');
  UI.closeModal();

  // ===== T5 医院回归：入口统一 openBuildingModal =====
  UI.campSel='hospital';
  p = panel();
  assert(p.includes("UI.openBuildingModal('hospital', true)"), 'T5a 医院首屏入口统一');
  UI.openBuildingModal('hospital', true);
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('华大夫') && mh.includes('南护士'), 'T5b 医院弹窗候选含医生/护士');
  UI.closeModal();

  // ===== T6 防御工事：顶部统一人员分配入口（V367 合并两塔操作员按钮） =====
  g.gold = 999; g.res.gold = 2000; g.res.wood = 100; g.res.metal = 100;
  Game.buildTower('arrow'); Game.buildTower('ballista');
  UI.campSel='defense';
  p = panel();
  assert(p.includes('❤️') && p.includes('🗡️'), 'T6a 属性标签留首屏');
  assert(p.includes('UI.openTowerOpsModal()') && p.includes('防御工事 · 人员'), 'T6b 顶部统一「人员分配」入口');
  assert(!p.includes("UI.openTowerModal('arrow'") && !p.includes("UI.openTowerModal('ballista'"), 'T6b2 塔卡内不再有独立操作员按钮');
  assert(p.includes('箭塔：') && p.includes('弩塔：'), 'T6b3 顶部汇总两塔操作员状态');
  assert(!p.includes('每回合自动选择射程内最近敌人开火'), 'T6c 机制长说明收进弹窗');
  UI.openTowerOpsModal();
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('操作员') && mh.includes('弹药') && mh.includes('箭塔') && mh.includes('弩塔'), 'T6d 合并弹窗含两塔与弹药说明（V333 不再耗体力）');
  UI.toggleTowerOpsAssign('arrow');
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('兵哥') && (mh.includes('南护士')||mh.includes('农夫老张')), 'T6e 塔候选任意职业');
  UI.quickAssignTowerOps(nur.id);
  assert(g.towerArrowOp===nur.id, 'T6f 合并弹窗直选指派箭塔操作员');
  UI.toggleTowerOpsAssign('ballista');
  UI.quickAssignTowerOps(nur.id);
  assert(g.towerBallistaOp===nur.id && g.towerArrowOp===null, 'T6g 同一人改派弩塔自动从箭塔撤下（V367）');
  UI.closeModal();

  // ===== T7 工坊：四按钮 + 工匠状态行，资源 tag 与尾注删除 =====
  UI.campSel='workshop';
  p = panel();
  assert(p.includes('🔨 打造') && p.includes('⬆️ 升级') && p.includes('♻️ 分解') && p.includes('👤 工匠'), 'T7a 工坊首屏四个大类入口');
  assert(!p.includes('💰 ') || !p.includes(`💰 ${g.res.gold}</span>`), 'T7b 首屏资源 tag 行已删除');
  assert(!p.includes('分解返还 50% 材料'), 'T7c 尾部长说明已删除');
  assert(p.includes('⚒️ 工匠：') || p.includes('尚未指派工匠'), 'T7d 工匠状态行保留');

  // ===== T8 寝室：首屏 [入住管理]（回归 dorm 断言的面板态） =====
  UI.campSel='dorm';
  p = panel();
  assert(p.includes('UI.openDormModal()') && p.includes('🛏️ 入住管理'), 'T8 寝室首屏 [入住管理]');

  // ===== T9 V368 P1 界面精简 =====
  // ① 待处理角标：清空厨房当值后，建筑格右上角出现红点；按钮不再内嵌 ⚠️
  Game.unassignDuty('kitchen');
  UI.campSel='kitchen'; p = panel();
  assert((p.match(/warn-dot/g)||[]).length>=1, 'T9a 缺当值者时建筑格显示待处理角标');
  assert(!p.includes('👤 指派 <span'), 'T9b 卡片按钮不再内嵌 ⚠️');
  Game.assignKitchen(chef.id);
  // ② 工坊四入口改 2×2 网格
  UI.campSel='workshop'; p = panel();
  assert(p.includes('grid-template-columns:1fr 1fr'), 'T9c 工坊按钮 2×2 网格');
  assert(p.includes('🔨 打造') && p.includes('👤 工匠'), 'T9d 工坊四入口保留');
  // ③ 防御工事塔卡不再重复操作员状态；玩家可见文本无版本号
  UI.campSel='defense'; p = panel();
  assert(!p.includes('👤 操作员：'), 'T9e 塔卡不再重复操作员状态');
  assert(!/V\d{3}/.test(p), 'T9f 玩家可见文本无版本号');
  // ④ 职务页：未建造建筑折叠为一行
  g.labLv = 0; g.hospitalLv = 0;
  UI.renderDuty();
  const dh = elems['duty-page'].innerHTML;
  assert(dh.includes('未建造') && dh.includes('建造后才能在此指派人员'), 'T9g 未建造建筑折叠为一行');
  assert(!dh.includes("openDutyPicker('lab')"), 'T9h 未建造建筑不再渲染选人按钮');
  // ===== T10 V369 P2：升级缺料提示 + 统一岗位模板 =====
  g.hospitalLv = 1; g.res.gold = 0;
  UI.campSel='kitchen'; p = panel();
  assert(p.includes('材料不足：缺') && p.includes('升级到 Lv.2'), 'T10a 升级按钮补缺料提示');
  g.res.gold = 500;
  Game.assignHospital(doc.id);
  UI.openBuildingModal('hospital');
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('撤下') && mh.includes('医务员'), 'T10b 统一岗位模板：状态行 + 撤下');
  UI.closeModal();
  // ===== T11 V370 收藏室角标：仅当有未研读技能书 =====
  Game.g = Game.newGame(); Game.currentSlot = 1;
  const g2 = Game.g;
  g2.hallLv = 1;
  const bookId = DATA.COLLECTIBLES.find(i=>i.type==='book').id;
  UI.campSel='hall';
  g2.collectibles = [bookId]; g2.bookUses = { [bookId]: 0 };
  UI.renderBuild();
  let hh = elems['build-page'].innerHTML;
  assert(!hh.includes('warn-dot'), 'T11a 研读次数用尽时不显示角标');
  g2.bookUses[bookId] = 2;
  UI.renderBuild(); hh = elems['build-page'].innerHTML;
  assert(hh.includes('warn-dot'), 'T11b 有未研读技能书时显示角标');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
