/* V442 设施弹窗收拢：厨房/农场共用 dutyPanel；寝室/帐篷/健身房共用 BOARD_MODAL + renderBoardModal */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const body = () => elems['modal-body'].innerHTML;

const chef = Game.createChar('chef','老张'); g.chars.push(chef);
const doc  = Game.createChar('doctor','白医'); g.chars.push(doc);
const sol  = Game.createChar('soldier','小虎'); g.chars.push(sol);
g.kitchenLv = 2; g.farmLv = 2; g.dormLv = 2; g.tentLv = 2; g.gymLv = 2;

// ===== A 厨房：dutyPanel + 烤面包 =====
UI.openKitchenModal(true);
let h = body();
assert(h.includes('🍳 厨房 Lv.2') && h.includes('每日 8 🍞'), 'A1 厨房标题与产出说明');
assert(h.includes('未指派厨师——点右侧按钮直接安排当值'), 'A2 空态提示来自 dutyPanel 统一文案');
assert(h.includes("UI.quickAssignKitchen('"+chef.id+"')") && !h.includes(doc.id), 'A3 候选只含厨师职业');
assert(h.includes('面包') && h.includes('2🍞 → 恢复 20⚡') && h.includes('固定消耗当值厨师 10⚡'), 'A4 面包行（2 食物 → 恢复 20⚡；体力只在顶部说明里提）');
assert(!h.includes('2🍞 + 10⚡') && (h.match(/>×1<\/button>/g)||[]).length === 3, 'A4b V479 行内不再写 +10⚡，右侧统一批量按钮（V501 ×1/×5/最大）');
UI.quickAssignKitchen(chef.id);
h = body();
assert(h.includes('老张') && h.includes('Game.unassignKitchen()'), 'A5 指派后显示当值者与撤下按钮');

// ===== B 农场：任意职业可耕作 =====
UI.openFarmModal(true);
h = body();
assert(h.includes('🌾 农场 Lv.2') && h.includes('每日 -50⚡'), 'B1 农场标题与消耗说明');
assert(h.includes(doc.id) && h.includes(sol.id), 'B2 候选含任意职业（不筛职业）');
UI.quickAssignFarm(doc.id);
assert(body().includes('白医') && body().includes('Game.unassignFarm()'), 'B3 指派耕作者成功');

// ===== C 寝室：入住/退房/重伤标签/容量 =====
UI.openDormModal();
h = body();
assert(h.includes('🛏️ 寝室 Lv.2') && h.includes('床位 0/2'), 'C1 寝室标题与容量');
assert(h.includes('床位全部空置。'), 'C2 空态文案');
assert(h.includes("Game.assignBed('"+sol.id+"')"), 'C3 候选可点击入住');
Game.assignBed(sol.id);
UI.openDormModal();
h = body();
assert(h.includes('床位 1/2') && h.includes('Game.unassignBed(') && h.includes(sol.id), 'C4 入住后显示退房按钮');
g.chars.find(c=>c.id===sol.id).injured = true;
UI.openDormModal();
assert(body().includes('重伤（睡满自愈）'), 'C5 重伤者在床位行显示标签');

// ===== D 帐篷：与寝室同构但独立字段 =====
UI.openTentModal();
h = body();
assert(h.includes('⛺ 帐篷 Lv.2') && h.includes('铺位 0/2') && h.includes('铺位全部空置。'), 'D1 帐篷标题/容量/空态');
Game.assignTent(doc.id); UI.openTentModal();
assert(body().includes('铺位 1/2') && body().includes('Game.unassignTent(') && body().includes(doc.id), 'D2 帐篷入住与退房');

// ===== E 健身房：训练位 + 停训判定 =====
UI.openGymModal();
h = body();
assert(h.includes('🏋️ 健身房 Lv.2') && h.includes('训练位 0/2') && h.includes('训练位全部空置。'), 'E1 健身房标题/容量/空态');
g.chars.find(c=>c.id===doc.id).stamina = 10;
UI.openGymModal();
assert(body().includes('⚡不足/重伤'), 'E2 体力不足的候选标注为不可训练');
Game.assignGym(chef.id); UI.openGymModal();
assert(body().includes('训练位 1/2') && body().includes('训练中') && body().includes('Game.unassignGym('), 'E3 训练位显示状态与撤下');
g.chars.find(c=>c.id===chef.id).stamina = 5;
UI.openGymModal();
assert(body().includes('停训'), 'E4 体力不足时显示停训标签');

// ===== F 容量满时不再显示候选 =====
g.gymLv = 1;
const gymHtml = (UI.renderGymModal(), body());
assert(!gymHtml.includes("Game.assignGym('"+sol.id+"')"), 'F 训练位满时隐藏候选列表');

// ===== G 配置与存档字段一致 + 旧入口仍可用 =====
['dorm','tent','gym'].forEach(k=>{
  const C = UI.BOARD_MODAL[k];
  assert(C && C.icon && C.lvKey && C.listKey && C.assignCall && C.unassignCall, `G1 ${k} 配置完整`);
  assert(typeof g[C.lvKey]==='number', `G2 ${k} 等级字段 ${C.lvKey} 存在`);
});
const viaNew = (UI.renderBoardModal('dorm'), body());
const viaOld = (UI.renderDormModal(), body());
assert(viaNew===viaOld, 'G3 旧入口 renderDormModal 与 renderBoardModal 输出一致');

console.log('--- done ---');
process.exit(0);
