/* V496 护理：医院「⚕️ 护理」——医生/护士 50⚡+3💊 → 目标 +100❤️/+50⚡（随等级），每人每天一次 */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
let toast = '';
UI.toast = m => { toast = String(m); };

function pick(cls) {
  let c = g.chars.find(x=>x.cls===cls);
  if (!c) { c = Game.createChar(cls); g.chars.push(c); }
  return c;
}
const doc = pick('doctor'), nurse = pick('nurse');
const target = g.chars.find(c=>c.id!==doc.id && c.id!==nurse.id);

(async () => {
  /* ===== T1 数值与配置 ===== */
  g.hospitalLv = 1; g.res.med = 10;
  let A = Game.nurseAmt();
  assert(A.hp===100 && A.st===50 && A.costSt===50 && A.costMed===3, 'T1a Lv.1：+100❤️/+50⚡，消耗 50⚡+3💊');
  g.hospitalLv = 3; A = Game.nurseAmt();
  assert(A.hp===120 && A.st===60, 'T1b 随等级提升：Lv.3 +120❤️/+60⚡');
  g.hospitalLv = 1;
  assert(g.nurseDay===0 && Array.isArray(g.nursed) && g.nursed.length===0, 'T1c 新档带护理记录字段');

  /* ===== T2 未建医院 ===== */
  g.hospitalLv = 0; g.res.med = 9;
  Game.nurse(doc.id, target.id);
  assert(g.res.med===9 && toast.includes('尚未建造'), 'T2a 未建医院：拦截且不扣资源');
  g.hospitalLv = 1;

  /* ===== T3 护理者资格 ===== */
  const civ = pick('civilian');
  Game.nurse(civ.id, target.id);
  assert(toast.includes('医生或护士'), 'T3a 非医生/护士不可护理');
  doc.injured = true;
  Game.nurse(doc.id, target.id);
  assert(toast.includes('重伤') && g.res.med===9, 'T3b 重伤护理者被拒');
  doc.injured = false;
  doc.stamina = 49;
  Game.nurse(doc.id, target.id);
  assert(toast.includes('体力不足') && g.res.med===9, 'T3c 体力不足 50 被拒');
  doc.stamina = Game.effSt(doc); doc.hp = 200;

  /* ===== T4 药物不足 ===== */
  g.res.med = 2;
  Game.nurse(doc.id, target.id);
  assert(toast.includes('药物不足') && doc.stamina===Game.effSt(doc), 'T4a 药物不足：拦截且不扣体力');

  /* ===== T5 成功结算（含上限） ===== */
  g.res.med = 10;
  target.hp = 10; target.stamina = 0; target.injured = false;
  Game.nurse(doc.id, target.id);
  const maxHp = Game.effHp(target), maxSt = Game.effSt(target);
  assert(target.hp === Math.min(maxHp, 110) && target.stamina === Math.min(maxSt, 50), 'T5a 目标 +100❤️/+50⚡（不超上限）');
  assert(doc.stamina === Game.effSt(doc) - 50 && g.res.med === 7, 'T5b 护理者 -50⚡，药物 -3💊');
  assert(Game.nursedToday(target.id), 'T5c 目标被标记为今日已护理');

  /* ===== T6 每人每天一次；护理者可连续护理多人 ===== */
  doc.stamina = Game.effSt(doc);   // T5 已消耗 50⚡，这里回满以验证「同一护理者连续护理」
  target.hp = 10;
  Game.nurse(doc.id, target.id);
  assert(target.hp===10 && toast.includes('已经接受过'), 'T6a 同一目标当天第二次被拒');
  const t2 = Game.createChar('soldier'); g.chars.push(t2);
  t2.hp = 10; t2.stamina = 0; t2.injured = false;
  Game.nurse(doc.id, t2.id);
  assert(t2.hp > 10 && g.res.med === 4, 'T6b 同一护理者当天可护理第二人');

  /* ===== T7 跨天重置 ===== */
  g.day++;
  target.hp = 10;
  doc.stamina = Game.effSt(doc); g.res.med = 10;
  Game.nurse(doc.id, target.id);
  assert(target.hp > 10 && Game.nursedToday(target.id), 'T7a 进入下一天后可再次护理');

  /* ===== T8 重伤可护理但不解除 ===== */
  target.injured = true; target.hp = 1;
  g.day++; g.res.med = 10; doc.stamina = Game.effSt(doc);
  Game.nurse(doc.id, target.id);
  assert(target.hp === 101 && target.injured === true, 'T8a 重伤者回血但重伤状态保留');

  /* ===== T9 可护理自己 ===== */
  doc.hp = 1; doc.stamina = Game.effSt(doc) - 10;
  g.day++; g.res.med = 10;
  Game.nurse(doc.id, doc.id);
  assert(doc.hp === 101 && doc.stamina === Game.effSt(doc) - 10, 'T9a 护理者可护理自己（体力扣后再+50）');

  /* ===== T10 界面：按钮 / 两段列表 / 标记 ===== */
  assert(html.includes("UI.openNurseModal()") && html.includes('⚕️ 护理'), 'T10a 医院卡片含护理按钮');
  g.day++; g.nurseDay = g.day; g.nursed = [target.id];
  doc.stamina = Game.effSt(doc); g.res.med = 10;
  const t3 = Game.createChar('soldier'); g.chars.push(t3);
  t3.hp = 50; t3.stamina = 10; t3.injured = false;
  UI.nurseSel = doc.id; UI.nurseTarget = null;
  UI.openNurseModal();
  let mh = elems['modal-body'].innerHTML;
  assert(mh.includes('护理者') && mh.includes('被治疗者') && mh.includes(doc.name), 'T10b 弹窗含护理者/被治疗者两段');
  assert(mh.includes('今日已护理'), 'T10c 已护理目标有标记');
  assert(mh.includes(`UI.nurseTarget='`), 'T10d 点目标只记录选择，不直接结算（V497）');
  assert(!mh.includes(`Game.nurse('${doc.id}','`), 'T10e 目标行不含直接结算调用（V497）');
  assert(mh.includes('请选择被治疗者') && !mh.includes('确认护理'), 'T10f 未选被治疗者时无确认按钮（V497）');

  /* ===== T11 两步选择 + 底部确认后才结算 ===== */
  UI.nurseTarget = t3.id;
  UI.openNurseModal();
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('确认护理') && mh.includes(`Game.nurse('${doc.id}','${t3.id}')`), 'T11a 两者都选中后底部出现「确认护理」');
  assert(mh.includes('已选'), 'T11b 已选护理者/被治疗者显示已选标记');
  assert(t3.hp===50 && t3.stamina===10 && g.res.med===10, 'T11c 仅选中不结算（防误触）');
  Game.nurse(doc.id, t3.id);
  const mHp3 = Game.effHp(t3), mSt3 = Game.effSt(t3);
  assert(t3.hp===Math.min(mHp3, 150) && t3.stamina===Math.min(mSt3, 60) && g.res.med===7, 'T11d 点确认后才结算');
  assert(UI.nurseTarget===null, 'T11e 结算后清空被治疗者选择');
  UI.modal('');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
