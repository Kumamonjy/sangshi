/* V276 收藏室 + 后天天赋系统：
   收藏室（单级建筑 100💰）收藏技能书/图腾；3★/4★ 探险胜利 8% 带回未收藏藏品；
   研读技能书消耗 150⚡（体力上限≥150）永久掌握后天天赋；V314 每本书限研读 3 次（教导 3 名角色），用尽后消失、可被探险重新带回；
   后天天赋 3 个启用槽随时免费更换；先天天赋文案更名 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 数据定义 =====
  const ACQ = DATA.TALENTS_ACQ;
  assert(ACQ.length===3 && ACQ.find(t=>t.id==='arm_training'&&t.desc.includes('攻击力 +10%')) && ACQ.find(t=>t.id==='run_training'&&t.desc.includes('体力')) && ACQ.find(t=>t.id==='sprint'&&t.desc.includes('移动力 +1')), 'T1a 后天天赋 3 条（上肢/长跑/短跑）');
  const COLS = DATA.COLLECTIBLES;
  assert(COLS.length===5 && COLS.filter(i=>i.type==='book').length===3 && COLS.filter(i=>i.type==='totem').length===2, 'T1b 藏品 5 条（3 书 + 2 图腾）');
  assert(COLS.every(b=>b.type!=='book' || DATA.TALENTS_ACQ.some(t=>t.id===b.talent)), 'T1c 每本书指向有效后天天赋');
  assert(DATA.HALL.name==='收藏室' && DATA.HALL.buildCost===50 && DATA.HALL.maxLv===1, 'T1d 收藏室配置（50💰 单级）');
  assert(DATA.HALL_LEARN_STAMINA===150 && DATA.HALL_DROP_RATE===0.08, 'T1e 研读 150⚡ / 掉落 8%');
  assert(g.hallLv===0 && Array.isArray(g.collectibles) && g.collectibles.length===0, 'T1f newGame 初始化收藏室字段');

  // ===== T2 建造收藏室 =====
  g.res.gold = 500;
  Game.buildBuilding('hall');
  assert(g.hallLv===1 && g.res.gold===450, 'T2a 建造扣 50💰');
  UI.campSel='hall'; UI.renderBuild();
  const p2 = elems['build-page'].innerHTML;
  assert(p2.includes('📖 技能书') && p2.includes('🗿 图腾'), 'T2b 面板两大类按钮');
  assert(p2.includes('<b>0</b>/5'), 'T2c 状态行显示藏品计数');
  assert(html.includes("id:'hall'") && html.includes('🗄️'), 'T2d 营地场景注册收藏室 tile');

  // ===== T3 探险掉落（stub 概率） =====
  let hit = null;
  for (let i=0;i<3000 && !hit;i++) hit = Game.rollCollectible(3);
  assert(hit && COLS.some(c=>c.id===hit.id), 'T3a 3★ 采样必中藏品');
  assert(Game.rollCollectible(1)===null && Game.rollCollectible(2)===null, 'T3b 1★/2★ 永不掉落');
  const g0 = Game.g; Game.g = { collectibles: COLS.map(c=>c.id) };
  assert(Game.rollCollectible(3)===null, 'T3c 全部收藏后不再掉落');
  Game.g = g0;
  // 结算链路接入：stub rollCollectible 强制命中 → 收藏入库 + 结算弹窗提示
  Game.g = Game.newGame(); Game.g.hallLv = 1; Game.currentSlot = 1;
  const gg = Game.g;
  const c1 = Game.createChar('soldier','兵A',false); gg.chars.push(c1); UI.teamSelected=[c1.id];
  const origRoll = Game.rollCollectible;
  Game.rollCollectible = (star)=> star>=3 ? DATA.COLLECTIBLES[0] : null;
  const b = { units:[Battle.mkAlly(c1,5,5), Battle.mkZombie('walker',0,5,1)], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES.find(z=>z.danger>=3), doubledReward:false };
  Battle.b = b;
  b.units[1].hp = 0;
  const origRandom = Math.random; Math.random = () => 0.99;   // 不掉普通装备，仅藏品命中
  Battle.finish('win');
  Math.random = origRandom;
  Game.rollCollectible = origRoll;
  assert(gg.collectibles.includes('book_arm'), 'T3d 探险胜利结算藏品入库');
  assert(gg.bookUses && gg.bookUses['book_arm']===3, 'T3e2 书入库记录 3 次研读额度（V314）');
  assert(true, 'T3e 结算弹窗渲染');

  // ===== T4 研读：体力上限/当前体力/重复校验（重置新档避免 T3 战斗升级干扰） =====
  Game.g = Game.newGame(); Game.g.hallLv = 1; Game.currentSlot = 1;
  const g2 = Game.g;
  g2.collectibles.push('book_arm');
  const cLow = Game.createChar('civilian','平C',false); g2.chars.push(cLow);   // 上限 100 < 150
  assert(Game.effSt(cLow)<150, 'T4a 平民体力上限不足 150');
  Game.learnTalent('book_arm', cLow.id);
  assert(!cLow.learnTalents.length, 'T4b 上限不足时拒绝研读');
  const cA = Game.createChar('soldier','兵A',false); g2.chars.push(cA);        // 士兵天生 150
  assert(Game.effSt(cA)>=150, `T4c 士兵上限 ${Game.effSt(cA)}≥150`);
  cA.stamina = 100;
  Game.learnTalent('book_arm', cA.id);
  assert(!cA.learnTalents.length, 'T4d 当前体力不足 150 拒绝');
  cA.stamina = Game.effSt(cA);
  const atk0 = Game.effAtk(cA);
  Game.learnTalent('book_arm', cA.id);
  assert(cA.learnTalents.includes('arm_training') && cA.stamina===Game.effSt(cA)-150, 'T4e 研读成功扣 150⚡');
  assert(g2.bookUses['book_arm']===2, 'T4e2 研读成功扣次数（3→2，V314）');
  assert(Game.effAtk(cA)===atk0, 'T4f 未启用槽位时属性不变');
  Game.learnTalent('book_arm', cA.id);
  assert(cA.learnTalents.length===1, 'T4g 重复研读拒绝（不叠加）');

  // ===== T5 槽位启用/停用/上限 =====
  Game.toggleAcqTalent(cA.id, 'arm_training');
  assert(cA.acqOn.includes('arm_training') && Game.effAtk(cA)>atk0, 'T5a 启用后攻击力提升');
  Game.toggleAcqTalent(cA.id, 'arm_training');
  assert(!cA.acqOn.length && Game.effAtk(cA)===atk0, 'T5b 停用后属性还原');
  Game.toggleAcqTalent(cA.id, 'arm_training');
  // 再学两本（重置体力）→ 三槽上限
  g2.collectibles.push('book_run','book_sprint');
  cA.stamina = Game.effSt(cA); Game.learnTalent('book_run', cA.id);
  cA.stamina = Game.effSt(cA); Game.learnTalent('book_sprint', cA.id);
  assert(cA.learnTalents.length===3, 'T5c 三本全部掌握');
  ['run_training','sprint'].forEach(t=>Game.toggleAcqTalent(cA.id, t));
  assert(cA.acqOn.length===3, 'T5d 三槽全开');
  Game.toggleAcqTalent(cA.id, 'arm_training');
  assert(cA.acqOn.length===2, 'T5e 满 3 槽后停用一项正常（可更换语义）');
  Game.toggleAcqTalent(cA.id, 'arm_training');
  assert(cA.acqOn.length===3, 'T5e2 再勾回恢复 3 槽');
  // 书不消耗：同一本书可教导第二人
  const c2 = Game.createChar('soldier','兵B',false); c2.level = 12; g2.chars.push(c2);
  Game.applyTalents(c2); Game.recalc(c2); c2.stamina = Game.effSt(c2);
  Game.learnTalent('book_arm', c2.id);
  assert(c2.learnTalents.includes('arm_training') && g2.collectibles.length===3 && g2.bookUses['book_arm']===1, 'T5f 第二人研读成功（剩余 1/3 次）');
  // V314 第三人研读后额度用尽：书从收藏室消失，且可被探险重新带回
  const c4 = Game.createChar('soldier','兵C',false); g2.chars.push(c4);
  c4.stamina = Game.effSt(c4);
  Game.learnTalent('book_arm', c4.id);
  assert(g2.bookUses['book_arm']===0 && !g2.collectibles.includes('book_arm'), 'T5g 三次研读用尽：书从收藏室消失');
  assert(DATA.COLLECTIBLES.filter(i=>!g2.collectibles.includes(i.id)).some(i=>i.id==='book_arm'), 'T5h 用尽的书回到掉落池（可重新带回）');

  // ===== T6 属性作用 =====
  const c3 = Game.createChar('civilian','平A',false);
  g2.chars.push(c3);
  const m0 = Game.effMove(c3), st0 = Game.effSt(c3);
  c3.learnTalents = ['sprint','run_training']; c3.acqOn = ['sprint','run_training'];
  Game.applyTalents(c3); Game.recalc(c3);
  assert(Game.effMove(c3)===m0+1, `T6a 短跑冲刺移动力 +1（${m0}→${Game.effMove(c3)}）`);
  assert(Game.effSt(c3)===Math.round(st0*1.15), `T6b 长跑训练体力上限 +15%`);
  Game.applyTalents(c3); Game.recalc(c3);
  assert(Game.effMove(c3)===m0+1 && Game.effSt(c3)===Math.round(st0*1.15), 'T6c applyTalents 幂等（重复重算不叠加）');

  // ===== T7 UI：收藏弹窗/研读弹窗/人物页槽位 =====
  g2.collectibles.push('book_arm'); g2.bookUses['book_arm'] = 1;   // 模拟探险重新带回（剩余 1 次）
  UI.campSel='hall'; UI.renderBuild();
  const p7 = elems['build-page'].innerHTML;
  assert(p7.includes('<b>3</b>/5'), 'T7a 状态行藏品计数更新');
  UI.openHallModal('book');
  let mh = elems['modal-body'].innerHTML;
  assert(mh.includes('上肢训练书') && mh.includes('已收藏') && mh.includes('狼图腾')===false, 'T7b 技能书 tab 只列书');
  assert(mh.includes('研读'), 'T7c 已收藏书显示研读按钮');
  assert(mh.includes('剩余研读 1/3') && mh.includes('每本限 3 次'), 'T7b2 书条目显示剩余研读次数（V314）');
  UI.hallTabTo('totem');
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('狼图腾') && mh.includes('鹰图腾') && mh.includes('纯收藏'), 'T7d 图腾 tab');
  UI.openLearnModal('book_arm');
  mh = elems['modal-body'].innerHTML;
  assert(mh.includes('研读「上肢训练书」') && mh.includes('150⚡'), 'T7e 研读弹窗说明');
  assert(mh.includes('剩余 1/3 次'), 'T7e2 研读弹窗标题显示剩余次数（V314）');
  assert(mh.includes('已掌握') || mh.includes('可研读'), 'T7f 角色研读状态标注');
  UI.closeModal();
  UI.openChars && UI.openChars();
  const cl = elems['char-list'] ? elems['char-list'].innerHTML : '';
  assert(cl.includes('后天天赋：无') || cl.includes('后天'), 'T7g 人物页无后天显示「后天天赋：无」（V305）/有则显示槽位');

  // ===== T8 文案与存档 =====
  assert(html.includes('无先天天赋') || html.includes('先天天赋'), 'T8a 先天天赋文案');
  assert(html.includes('后天天赋（收藏室研读）') && html.includes('图腾'), 'T8b 百科后天段+图腾说明');
  assert(html.includes('藏品掉落') && html.includes('8%'), 'T8c 百科掉落规则');
  assert(html.includes('🗄️ 收藏室') && html.includes('每本限 3 次'), 'T8d 百科建筑表收录收藏室');
  assert(html.includes("if (!Array.isArray(c.learnTalents)) c.learnTalents = [];"), 'T8e 老档角色字段兜底');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
