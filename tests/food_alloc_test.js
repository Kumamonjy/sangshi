/* V295 晚餐分配弹窗「↩ 返回」按钮：粮食不足时玩家可返回继续当天行动（探险/生产），稍后再过夜；
   返回不结算、不推进天数（nextDay 预检 shortage 零副作用），确认开饭原路径回归 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const body = () => document.getElementById('modal-body').innerHTML;
const modalShown = () => document.getElementById('modal-mask').classList.contains('show');

(async () => {
  // ===== T1 弹窗渲染：返回 + 确认开饭 双按钮 =====
  g.chars.push(...['甲','乙','丙','丁'].map(n=>Game.createChar('soldier', n, false)));
  g.res.food = 3;   // 不够全营吃（5+ 人需求 > 3）→ shortage 场景；够 1 名军人（日耗 3）勾选
  UI.showFoodAlloc({ food:3, pending:0, demand:Game.mealDemand() }, null);
  assert(modalShown(), 'T1a 弹窗打开');
  assert(body().includes('晚餐分配') && body().includes('粮食不够所有人吃'), 'T1b 弹窗文案');
  assert(body().includes('cancelFoodAlloc') && body().includes('↩ 返回'), 'T1c 「↩ 返回」按钮渲染');
  assert(body().includes('confirmFoodAlloc') && body().includes('确认开饭'), 'T1d 「确认开饭」按钮渲染');
  assert(body().includes('外出探险搜集食物'), 'T1e 文案提示可返回继续当天行动');

  // ===== T2 返回：不结算、不推进天数、状态清理 =====
  const day0 = g.day;
  UI.toggleFood(g.chars[g.chars.length-1].id);   // 勾选一名成员，制造待清理状态
  assert(UI.foodSel.size===1, 'T2a 已勾选 1 人');
  UI.cancelFoodAlloc();
  assert(!modalShown(), 'T2b 弹窗关闭');
  assert(g.day === day0, 'T2c 天数未推进（零副作用）');
  assert(UI.foodAllocInfo===null && UI.foodOnDone===null && UI.foodSel.size===0, 'T2d 弹窗状态已清理');
  assert(g.res.food === 3, 'T2e 存粮未被扣减');

  // ===== T3 返回后继续当天行动 → 攒够食物 → 再过夜自动全员开饭 =====
  g.res.food = 999;
  const r = Game.nextDay();
  assert(!r.shortage, 'T3a 食物充足 → 不再弹分配，直接结算');
  assert(g.day === day0+1, 'T3b 正常过夜 +1 天');

  // ===== T4 确认开饭回归：手动名单结算 + onDone 回调 =====
  g.res.food = 3;
  let cbDone = 0;
  UI.showFoodAlloc({ food:3, pending:0, demand:Game.mealDemand() }, ()=>{ cbDone++; });
  UI.toggleFood(g.chars[g.chars.length-1].id);
  UI.confirmFoodAlloc();
  assert(g.day === day0+2, 'T4a 确认开饭后过夜 +1 天');
  assert(cbDone===1, 'T4b onDone 回调执行一次');
  assert(!modalShown(), 'T4c 弹窗关闭');
  assert(UI.foodSel.size===0 && UI.foodAllocInfo===null, 'T4d 状态清理');
  assert(g.res.food === 0, 'T4e 扣除用餐消耗（军人日耗 3 份：3-3=0）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
