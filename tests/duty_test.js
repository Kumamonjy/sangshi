/* 职务互斥（一人一天一个建筑职务）+ 统一结算 验证 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const [s1, s2] = g.chars;
// 建满四建筑 + 招厨师
g.kitchenLv = 2; g.farmLv = 2; g.dormLv = 2; g.gymLv = 2; g.res.gold = 1000;
const chef = Game.createChar('chef'); g.chars.push(chef);
const c3 = Game.createChar('civilian'); g.chars.push(c3);

(async () => {
  // ===== T1 dutyOf 四分支 =====
  Game.assignKitchen(chef.id);
  assert(Game.dutyOf(chef.id)==='厨房当值', 'T1a 厨师 dutyOf=厨房当值');
  Game.assignFarm(c3.id);
  assert(Game.dutyOf(c3.id)==='农场耕作', 'T1b 农场 dutyOf=农场耕作');
  Game.assignBed(s1.id);
  assert(Game.dutyOf(s1.id)==='寝室床位', 'T1c 床位 dutyOf=寝室床位');
  Game.assignGym(s2.id);
  assert(Game.dutyOf(s2.id)==='健身房训练', 'T1d 健身房 dutyOf=健身房训练');

  // ===== T2 跨建筑自动换岗（V342：已任职者可直接改派，按最后一次操作为准） =====
  const toastHist = [];
  const origToast = UI.toast.bind(UI);
  UI.toast = m => { toastHist.push(String(m)); origToast(m); };
  const h0 = toastHist.length;
  Game.assignFarm(s1.id);         // 床位→农场：自动撤下床位
  assert(g.farmWorker===s1.id && !g.dormBeds.includes(s1.id) && toastHist.slice(h0).some(m=>m.includes('调岗')), 'T2a 床位占用者改派农场：自动换岗+床位空缺');
  Game.assignGym(c3.id);          // 原农场工被顶替后空闲 → 健身房
  assert(g.gymSlots.includes(c3.id) && g.farmWorker===s1.id, 'T2b 被顶替的农场工可改派健身房');
  Game.assignBed(s2.id);          // 健身房→床位：自动撤下训练位
  assert(g.dormBeds.includes(s2.id) && !g.gymSlots.includes(s2.id), 'T2c 健身房当值者改派床位：自动换岗+训练位空缺');
  Game.assignFarm(chef.id);       // 厨房→农场：自动撤下厨房
  assert(g.farmWorker===chef.id && g.kitchenChef===null, 'T2d 厨师改派农场：厨房自动空缺');

  // ===== T3 撤职后可换岗 =====
  Game.unassignGym(c3.id);
  Game.unassignFarm();
  Game.assignGym(c3.id);
  assert(g.gymSlots.includes(c3.id), 'T3a 撤出农场后可进健身房');
  Game.unassignGym(c3.id);
  Game.assignFarm(c3.id);
  assert(g.farmWorker===c3.id, 'T3b 退出健身房后可耕作');
  // 恢复其余三人岗位，供 T4 统一结算
  Game.assignKitchen(chef.id);
  Game.assignBed(s1.id);
  Game.assignGym(s2.id);

  // ===== T4 统一结算：一次 nextDay 全建筑生效 =====
  g.chars.forEach(c=>{ if(!c.dead){ c.stamina = Math.max(c.stamina, 100); c.hp = c.maxHp; } });
  g.res.food = 50;
  const r = await Game.nextDay();
  assert(r.kitchen && r.kitchen.produced===8, 'T4a 厨房 Lv.2 产 8 食物');
  assert(r.farm && r.farm.produced===4, 'T4b 农场 Lv.2 产 4 食物');
  assert(r.dorm && r.dorm.slept.includes(s1.name), 'T4c 寝室床位恢复生效');
  assert(r.gym && r.gym.trained.includes(s2.name), 'T4d 健身房训练生效');
  assert(r.cost>0, `T4e 全员吃饭消耗 ${r.cost}`);
  assert(g.day > 1, 'T4f 天数推进');

  // ===== T5 UI：指派页与建筑页分工（V335 简化版：建筑行+选人弹窗） =====
  UI.renderDuty();
  const dutyHtml = elems['duty-page'] ? elems['duty-page'].innerHTML : '';
  assert(dutyHtml.includes('🍳 厨房') && dutyHtml.includes('农场'), 'T5a 指派页每建筑独立模块（建筑名标题）纵向排列');
  assert(dutyHtml.includes(c3.name) && dutyHtml.includes('撤下'), 'T5b 指派页显示当值者与撤下按钮');
  UI.openDutyPicker('gym');
  const pickHtml = elems['modal-body'] ? elems['modal-body'].innerHTML : '';
  assert(pickHtml.includes('现任：农场耕作') && pickHtml.includes('指派'), 'T5c 选人弹窗显示现任职务标签且可指派（V342）');
  UI.closeModal();

  // ===== T6 V342 自动换岗：已任厨房的角色直接指派健身房 → 厨房自动空缺、按最后操作为准 =====
  const gymCfgOk = g.gymLv > 0 || (g.gymLv = 1);
  c3.stamina = 100;
  Game.assignDuty('gym', c3.id);   // 农场工→健身房：自动调岗
  assert(g.farmWorker===null && Game.dutyOf(c3.id)==='健身房训练', 'T6a 农场工直接转岗健身房，农场自动空缺');
  Game.unassignDuty('gym', c3.id);
  Game.assignDuty('farm', c3.id);   // 还原农场岗位
  assert(g.farmWorker===c3.id && Game.dutyOf(c3.id)==='农场耕作', 'T6b 还原岗位：换回农场成功');
  assert(typeof UI.openDuty==='function' && typeof UI.renderDuty==='function' && typeof UI.openDutyPicker==='function', 'T5d 主界面指派入口函数存在');
  UI.campSel='kitchen';
  UI.renderBuild();
  const all = Object.values(elems).map(e=>e.innerHTML||'').join('');
  assert(!all.includes('队内厨师'), 'T5e 建筑页不再显示队内厨师卡片');
  assert(all.includes('UI.openKitchenModal()'), 'T5f 建筑页厨房含「指派/烤面包」弹窗入口（V275 操作进弹窗）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
