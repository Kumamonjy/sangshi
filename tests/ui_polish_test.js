/* V501 界面优化：建筑卡自动定位/收起、编队 chips、命名统一、弹窗统一 X、toast 格式、批量生产、二次确认 */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  /* ===== T1 建筑卡：自动定位 + 收起 ===== */
  g.kitchenLv = 1;
  UI.campSel = null; UI.renderBuild();
  let bh = elems['build-page'].innerHTML;
  assert(bh.includes("UI.pickBuild('kitchen')"), 'T1a 营地格点击走 pickBuild（渲染后自动滚动）');
  UI.pickBuild('kitchen');
  bh = elems['build-page'].innerHTML;
  assert(bh.includes('id="build-card"') && bh.includes('UI.closeBuildCard()'), 'T1b 面板带 build-card 锚点与收起按钮');
  UI.closeBuildCard();
  assert(UI.campSel===null && !elems['build-page'].innerHTML.includes('id="build-card"'), 'T1c 收起后回到营地提示');

  /* ===== T2 防御工事角标统一为 Lv. ===== */
  g.towerArrowLv = 2; g.towerBallistaLv = 3;
  UI.renderBuild();
  bh = elems['build-page'].innerHTML;
  assert(bh.includes('防御工事') && bh.includes('Lv.2–3') && !bh.includes('已建2/2'), 'T2a 两塔不同级显示 Lv.2–3');
  g.towerBallistaLv = 2; UI.renderBuild();
  assert(elems['build-page'].innerHTML.includes('Lv.2'), 'T2b 同级显示 Lv.2');

  /* ===== T3 编队页头部改 chips ===== */
  UI.teamZone = DATA.ZONES[0]; UI.teamSelected = []; UI.dangerMode = false;
  UI.renderTeam();
  const tl = elems['team-limit'].innerHTML;
  assert(tl.includes('hs-chip') && tl.includes('最多 8 人') && tl.includes('回合×3'), 'T3a 编队头部为 chips（区域/人数/体力）');
  UI.dangerMode = true; UI.renderTeam();
  assert(elems['team-limit'].innerHTML.includes('危险模式'), 'T3b 开启危险模式后 chips 标注');
  UI.dangerMode = false;

  /* ===== T4 实验室：生产 / 打造 两个独立入口 ===== */
  g.labLv = 1; UI.campSel = 'lab'; UI.renderBuild();
  bh = elems['build-page'].innerHTML;
  assert(bh.includes("UI.openBuildingModal('lab', false, 'item')") && bh.includes("UI.openBuildingModal('lab', false, 'weapon')"), 'T4a 实验室卡片拆成生产/打造两个入口');
  assert(!bh.includes('生产 / 打造'), 'T4b 不再出现合并文案');
  UI.openBuildingModal('lab', false, 'weapon');
  let mh = elems['modal-body'].innerHTML;
  assert(mh.includes('打造') && mh.includes('麻醉猎枪') && !mh.includes('解毒针'), 'T4c 打造入口默认选中武器页');
  UI.openBuildingModal('lab', false, 'item');
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('解毒针') && !mh.includes('麻醉猎枪'), 'T4d 生产入口默认选中消耗品页');
  UI.closeModal();

  /* ===== T5 动作命名统一 ===== */
  assert(!html.includes('>制作<') && !html.includes('>制造<'), 'T5a 不再使用「制作/制造」作为动作按钮');
  assert(html.includes("onclick=\"Game.produceMany('${id}',1)\">×1</button>"), 'T5b 生产按钮统一为 ×1/×5/最大');

  /* ===== T6 批量生产 ===== */
  const chef = Game.createChar('chef'); chef.stamina = 500; g.chars.push(chef); g.kitchenChef = chef.id;
  g.res.food = 11; g.bagInst = []; g.bag = {};
  UI.openKitchenModal();
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes("Game.produceMany('bread',5)") && mh.includes('×5') && mh.includes('最大'), 'T6a 厨房行含 ×1/×5/最大');
  Game.produceMany('bread', 5);
  assert(Game.bagCount('bread')===5 && g.res.food===1 && chef.stamina===450, 'T6b 批量 ×5 正确扣料扣体力');
  assert((elems['toast'].textContent||'').includes('生产 5 件'), 'T6c 批量结果提示');
  g.res.food = 3;
  Game.produceMany('bread', 99);
  assert(Game.bagCount('bread')===6 && g.res.food===1, 'T6d 「最大」按余量停止（只多做 1 个）');
  assert((elems['toast'].textContent||'').includes('已停止'), 'T6d2 余量不足时提示已停止');

  /* ===== T7 弹窗统一右上角 X ===== */
  UI.modal('<h3>测试</h3><div>内容</div>');
  assert(elems['modal-body'].innerHTML.startsWith('<span class="modal-x" onclick="UI.closeModal()">✕</span>'), 'T7a 所有弹窗自动带右上 X');
  UI.closeModal();

  /* ===== T8 toast 统一「emoji + 空格 + 正文」 ===== */
  UI.toast('⚕️护理完成');
  assert(elems['toast'].textContent==='⚕️ 护理完成', 'T8a emoji 后自动补空格');
  UI.toast('💊   材料不足');
  assert(elems['toast'].textContent==='💊 材料不足', 'T8b 折叠多余空格');
  UI.toast('被治疗者不存在');
  assert(elems['toast'].textContent==='被治疗者不存在', 'T8c 无 emoji 文案保持原样');

  /* ===== T9 统一二次确认 ===== */
  let ranA = 0, ranB = 0;
  UI.ask('确认删除？', () => ranA++);
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('确认操作') && mh.includes('确认') && mh.includes('取消'), 'T9a 确认弹窗含取消/确认');
  UI.doConfirm();
  assert(ranA===1, 'T9b 点确认才执行');
  UI.ask('确认删除？', () => ranA++, () => ranB++);
  UI.cancelConfirm();
  assert(ranA===1 && ranB===1, 'T9c 取消不执行并回调原弹窗');

  /* ===== T10 高代价操作接入确认 ===== */
  assert(html.includes("UI.ask('分解「"), 'T10a 分解装备需确认');
  assert(html.includes("UI.ask('卖出") && html.includes("UI.ask('买入"), 'T10b 商人买卖需确认');
  assert(html.includes("UI.ask('花费"), 'T10c 招募需确认');
  assert(html.includes("UI.ask('升级到 Lv."), 'T10d 建筑升级需确认');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
