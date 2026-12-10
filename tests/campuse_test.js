/* V298 营地使用消耗品：物资仓库背包道具「使用」按钮 → 选人弹窗 → Game.useItemCamp；
   效果由 EQUIPS[id].campUse 数据驱动（hp/st/cureInjured），状态已满不消耗；useFirstaid 兼容走统一逻辑 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const toasts = [];
UI.toast = m => toasts.push(m);
const body = () => document.getElementById('modal-body').innerHTML;

(async () => {
  // ===== T1 campUse 配置 =====
  const EQ = DATA.EQUIPS;
  assert(EQ.bandage.campUse && EQ.bandage.campUse.hp===25, 'T1a 绷带：回 25❤️');
  assert(EQ.painkiller.campUse && EQ.painkiller.campUse.hp===40, 'T1b 止痛药：回 40❤️');
  assert(EQ.firstaid.campUse && EQ.firstaid.campUse.hp===60 && EQ.firstaid.campUse.cureInjured, 'T1c 急救丸：回 60❤️ + 解重伤');
  assert(EQ.antidote.campUse && EQ.antidote.campUse.hp===50, 'T1d 解毒针：回 50❤️');
  assert(EQ.soup.campUse && EQ.soup.campUse.hp===20 && EQ.bread.campUse.st===20 && EQ.cigarette.campUse.st===15, 'T1e 药汤 20❤️ / 面包 20⚡ / 香烟 15⚡');
  assert(['stone','throwknife','molotov'].every(id=>!EQ[id].campUse), 'T1f 投掷类无 campUse（营地不可用；V338 移除飞镖）');

  // ===== T2 绷带实战：加血扣包 =====
  const c0 = g.chars[0];
  c0.hp = 100; c0.injured = false;
  const st0 = Game.effSt(c0);
  c0.stamina = Math.min(st0, c0.stamina);   // 保留体力现状
  Game.addEquip('bandage', 2);
  const bag0 = Game.bagCount('bandage');
  Game.useItemCamp('bandage', c0.id);
  assert(c0.hp===125, `T2a 绷带 +25❤️（${100}→${c0.hp}）`);
  assert(Game.bagCount('bandage')===bag0-1, 'T2b 背包 -1（实例同步）');
  assert(toasts.some(t=>t.includes('恢复 25 生命')), 'T2c toast 提示');

  // ===== T3 急救丸：回血 + 解重伤；满状态保护 =====
  Game.addEquip('firstaid', 3);
  c0.hp = c0.maxHp;   // 满血
  const n0 = Game.bagCount('firstaid');
  Game.useItemCamp('firstaid', c0.id);
  assert(Game.bagCount('firstaid')===n0, 'T3a 满血且非重伤 → 状态良好不消耗');
  assert(toasts.some(t=>t.includes('状态良好')), 'T3b 提示无需使用');
  c0.injured = true;
  Game.useItemCamp('firstaid', c0.id);
  assert(!c0.injured && c0.hp===c0.maxHp, 'T3c 重伤满血也可使用 → 解除重伤');
  assert(Game.bagCount('firstaid')===n0-1, 'T3d 消耗 1 枚');
  assert(toasts.some(t=>t.includes('伤势已愈')), 'T3e toast 提示伤势已愈');

  // ===== T4 面包：回体力 =====
  Game.addEquip('bread', 1);
  c0.stamina = 10;
  const hpSave = c0.hp;
  Game.useItemCamp('bread', c0.id);
  assert(c0.stamina===30, `T4a 面包 +20⚡（10→${c0.stamina}）`);
  assert(c0.hp===hpSave, 'T4b 生命不变');
  assert(Game.bagCount('bread')===0, 'T4c 背包清空');

  // ===== T5 选人弹窗 =====
  Game.addEquip('painkiller', 1);
  c0.hp = c0.maxHp;
  g.chars.slice(1).forEach(c=>{ if(!c.dead) c.hp = Math.max(1, Game.effHp(c)-50); });
  UI.openCampUse('painkiller');
  assert(body().includes('使用 · 止痛药'), 'T5a 弹窗标题含道具名与数量');
  assert(body().includes('回 40 ❤️'), 'T5b 效果说明');
  assert(body().includes('无需') && body().includes('＋ 使用'), 'T5c 满状态标「无需」/ 可用标「＋ 使用」');
  assert(body().includes(`useItemCamp('painkiller','${g.chars[1].id}')`), 'T5d 选人执行 useItemCamp');
  UI.closeModal();

  // ===== T6 物资仓库「使用」按钮渲染 =====
  Game.addEquip('bandage', 1);
  UI.renderInv();
  const invHtml = document.getElementById('inv-list').innerHTML;
  assert(invHtml.includes("openCampUse('bandage')") && invHtml.includes('>使用<'), 'T6a 背包道具行出现「使用」按钮');
  assert(invHtml.includes("invPickCarry('bandage')"), 'T6b 「携带」按钮保留');

  // ===== T7 人物信息页急救丸按钮兼容（useFirstaid → useItemCamp） =====
  Game.addEquip('firstaid', 1);
  const c1 = g.chars[1]; c1.hp = 50; c1.injured = false;
  const n1 = Game.bagCount('firstaid');
  Game.useFirstaid(c1.id);
  assert(c1.hp===110 && Game.bagCount('firstaid')===n1-1, 'T7a useFirstaid 统一逻辑：50→110（+60）扣 1 枚');
  assert(toasts.some(t=>t.includes('急救丸')), 'T7b toast 提示');

  // ===== T8 无道具拦截 =====
  const bagFirstaid = g.bagInst.filter(e=>e.id==='firstaid').map(e=>e.uid);
  bagFirstaid.forEach(uid=>Game.removeEquipInst(uid));
  const hp1 = c1.hp;
  Game.useFirstaid(c1.id);
  assert(c1.hp===hp1 && toasts.some(t=>t.includes('背包里没有')), 'T8 无急救丸时拦截不生效');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
