/* V498 急救：医院「⛑️ 急救」——医生 100⚡+10💊 → 目标 +100❤️/+50⚡ 并解除重伤（次数不限） */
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
  g.hospitalLv = 1; g.res.med = 30;
  let A = Game.firstAidAmt();
  assert(A.hp===100 && A.st===50 && A.costSt===100 && A.costMed===10, 'T1a 急救：+100❤️/+50⚡，消耗 100⚡+10💊');
  g.hospitalLv = 4; A = Game.firstAidAmt();
  assert(A.hp===100 && A.st===50, 'T1b 恢复量不随医院等级变化（固定 100/50）');
  g.hospitalLv = 1;
  assert(DATA.PRODUCE.firstaid.stamina===10 && DATA.PRODUCE.firstaid.mats.med===12 && DATA.PRODUCE.firstaid.mats.gold===20, 'T1c 急救丸 10⚡+12💊+20💰（V499 体力统一 10⚡）');

  /* ===== T2 未建医院 ===== */
  g.hospitalLv = 0; g.res.med = 30;
  Game.firstAid(doc.id, target.id);
  assert(g.res.med===30 && toast.includes('尚未建造'), 'T2a 未建医院：拦截且不扣资源');
  g.hospitalLv = 1;

  /* ===== T3 急救人资格：必须是医生 ===== */
  Game.firstAid(nurse.id, target.id);
  assert(toast.includes('必须是医生'), 'T3a 护士不能当急救人（仅医生）');
  const civ = pick('civilian');
  Game.firstAid(civ.id, target.id);
  assert(toast.includes('必须是医生') && g.res.med===30, 'T3b 非医生不能当急救人');
  doc.stamina = 200; doc.injured = true;
  Game.firstAid(doc.id, target.id);
  assert(toast.includes('重伤') && g.res.med===30, 'T3c 重伤医生不能急救他人');
  doc.injured = false;
  doc.stamina = 99;
  Game.firstAid(doc.id, target.id);
  assert(toast.includes('体力不足') && g.res.med===30, 'T3d 体力不足 100 被拒');

  /* ===== T4 药物不足 ===== */
  doc.stamina = 200; g.res.med = 9;
  Game.firstAid(doc.id, target.id);
  assert(toast.includes('药物不足') && doc.stamina===200, 'T4a 药物不足：拦截且不扣体力');

  /* ===== T5 成功结算：回血回体力 + 解除重伤 ===== */
  g.res.med = 30;
  target.hp = 10; target.stamina = 0; target.injured = true;
  Game.firstAid(doc.id, target.id);
  const mHp = Game.effHp(target), mSt = Game.effSt(target);
  assert(target.hp===Math.min(mHp,110) && target.stamina===Math.min(mSt,50), 'T5a 目标 +100❤️/+50⚡（不超上限）');
  assert(target.injured===false, 'T5b 重伤状态被解除');
  assert(doc.stamina===100 && g.res.med===20, 'T5c 急救人 -100⚡，药物 -10💊');
  assert(toast.includes('重伤已解除'), 'T5d 提示包含重伤已解除');
  assert(UI.aidTarget===null, 'T5e 结算后清空被急救者选择');

  /* ===== T6 次数不限：同一目标同一天可连续急救（未重伤也生效） ===== */
  doc.stamina = 500;
  target.hp = 10; target.stamina = 0; target.injured = false;
  Game.firstAid(doc.id, target.id);
  const hp1 = target.hp;
  target.hp = 10; target.stamina = 0;
  Game.firstAid(doc.id, target.id);
  assert(hp1>10 && target.hp>10 && g.res.med===0, 'T6a 同一目标同一天可多次急救（无每日限制）');
  assert(doc.stamina===300, 'T6b 每次急救扣 100⚡');

  /* ===== T7 上限钳制：接近满血时只补差值 ===== */
  g.res.med = 20; doc.stamina = 500;
  const t2 = Game.createChar('soldier'); g.chars.push(t2);
  const cap2 = Game.effHp(t2);
  t2.hp = cap2 - 30; t2.stamina = Game.effSt(t2); t2.injured = false;
  Game.firstAid(doc.id, t2.id);
  assert(t2.hp===cap2 && t2.stamina===Game.effSt(t2), 'T7a 回血/回体力不超过上限');

  /* ===== T8 死亡角色不可作为急救对象 ===== */
  g.res.med = 20; doc.stamina = 500;
  const dead = Game.createChar('civilian'); g.chars.push(dead); dead.dead = true;
  Game.firstAid(doc.id, dead.id);
  assert(toast.includes('不存在') && g.res.med===20, 'T8a 死亡角色不可被急救');

  /* ===== T9 界面：按钮 / 两段列表 / 确认后才结算 ===== */
  assert(html.includes('UI.openFirstAidModal()') && html.includes('⛑️ 急救'), 'T9a 医院卡片含急救按钮');
  g.hospitalLv = 1; g.res.med = 30;
  doc.stamina = 500;
  const t3 = Game.createChar('soldier'); g.chars.push(t3);
  t3.hp = 20; t3.stamina = 10; t3.injured = true;
  UI.aidSel = doc.id; UI.aidTarget = null;
  UI.openFirstAidModal();
  let mh = elems['modal-body'].innerHTML;
  assert(mh.includes('急救人') && mh.includes('被急救者') && mh.includes(doc.name), 'T9b 弹窗含急救人/被急救者两段');
  assert(mh.includes(`UI.aidTarget='`), 'T9c 点目标只记录选择');
  assert(!mh.includes(`Game.firstAid('${doc.id}','`), 'T9d 目标行不含直接结算调用');
  assert(mh.includes('请选择被急救者') && !mh.includes('确认急救'), 'T9e 未选被急救者时无确认按钮');
  UI.aidTarget = t3.id;
  UI.openFirstAidModal();
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('确认急救') && mh.includes(`Game.firstAid('${doc.id}','${t3.id}')`), 'T9f 两者都选中后底部出现确认按钮');
  assert(t3.hp===20 && t3.injured===true && g.res.med===30, 'T9g 仅选中不结算');
  UI.modal('');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
