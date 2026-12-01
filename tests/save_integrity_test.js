/* V272 存档完整性审计：
   1) serialize 序列化整个 Game.g（非白名单），schema 字段不应遗漏
   2) 老档（缺后加字段）经 applySave 兜底后，字段全集 ⊇ newGame 字段全集，且关键逻辑不崩
   3) uidCounter / currentSlot 随档恢复 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 newGame schema 快照（当前全部字段） =====
  const schema = Object.keys(g).sort();
  assert(schema.length>=29, `T1a newGame 字段数 ${schema.length}（≥29）`);
  ['day','weather','res','chars','seenMilestones','hordeDone','kitchenLv','kitchenChef','workshopChef',
   'dormLv','dormBeds','gymLv','gymSlots','farmLv','farmWorker','labLv','labChef','hospitalLv','hospitalDoc',
   'todayExplored','bag','bagInst','workshopLv','towerArrowLv','towerBallistaLv','towerArrowOp','towerBallistaOp','tutorial']
   .forEach(k=>assert(schema.includes(k), `T1b 字段 ${k} 在 newGame 初始化`));

  // ===== T2 serialize 保存内容：整体 state + uid + 槽位元数据 =====
  const snap = JSON.parse(Game.serialize());
  assert(Object.keys(snap.state).sort().join(',')===schema.join(','), 'T2a serialize 完整保留 g 字段全集（非白名单裁剪）');
  assert(typeof snap.uid==='number' && snap.uid>1006, 'T2b uidCounter 随档保存且在硬编码装备段（e1001-e1006）之上');
  assert(snap.day===g.day && snap.v===1, 'T2c 元数据（版本/天数）在档内');

  // ===== T3 模拟最早期老档（只剩首版字段）→ 存入槽位 → applySave 兜底 =====
  const old = { day: 5, weather: 'rainy', res: { gold:100, med:1, metal:1, food:10 }, chars: [g.chars[0]] };
  Game.g = old; Game.currentSlot = 1;
  Game.saveToSlot(1, true);      // 模拟旧版本游戏写下的老结构档
  const data = Game.loadFromSlot(1);
  Game.g = Game.newGame();       // 切到无关新状态
  Game.applySave(data, 1);       // 读老档 → 触发迁移兜底
  const ng = Object.keys(Game.newGame()).sort();
  const loaded = Object.keys(Game.g).sort();
  const missing = ng.filter(k=>!loaded.includes(k));
  assert(missing.length===0, `T3a 老档加载后字段全集 ⊇ newGame 字段全集（缺 ${missing.join(',')}）`);
  assert(Array.isArray(Game.g.seenMilestones), 'T3b seenMilestones 兜底为数组（里程碑检查不崩）');
  assert(Game.g.hordeDone===0, 'T3c hordeDone 兜底 0（尸潮触发判断正常）');
  assert(Game.g.tutorial===false, 'T3d tutorial 兜底 false（老玩家不重弹教程）');
  assert(Game.g.kitchenLv===0 && Game.g.workshopLv===0 && Game.g.hospitalLv===0, 'T3e 建筑等级字段兜底 0');

  // ===== T4 关键逻辑在老档修复后不崩 =====
  const pool = DATA.MILESTONES.filter(m=>!Game.g.seenMilestones.includes(m.t));
  assert(Array.isArray(pool), 'T4a 里程碑池过滤正常运行（undefined.includes 已消除）');
  assert(typeof (Game.g.day % DATA.HORDE.interval === 0 && Game.g.hordeDone !== Game.g.day) === 'boolean', 'T4b 尸潮触发判断正常');

  // ===== T5 循环审计：任一 g 运行时赋值字段若不在 newGame 初始化，必须在 applySave 兜底（防未来遗漏） =====
  const code = html;
  const ngStart = code.indexOf('newGame() {');
  const ngSeg = code.slice(ngStart, code.indexOf('return g;', ngStart));
  const objBody = ngSeg.slice(ngSeg.indexOf('const g = {'), ngSeg.indexOf('};', ngSeg.indexOf('const g = {')));
  const initKeys = new Set([...objBody.matchAll(/^ {6}(\w+):/gm)].map(m=>m[1]));
  const runtimeKeys = new Set();
  for (const m of code.matchAll(/\b(?:Game\.g|g)\.(\w+)\s*=[^=]/g)) runtimeKeys.add(m[1]);
  for (const m of code.matchAll(/\b(?:Game\.g|g)\.(\w+)\s*(?:\+\+|--|\+=|-=)/g)) runtimeKeys.add(m[1]);
  const extra = [...runtimeKeys].filter(k=>!initKeys.has(k) && k!=='uidCounter' && k!=='currentSlot');
  assert(extra.every(k=>['recruitCandidates','visitors'].includes(k)), `T5 运行时新增字段仅限已知兜底项（实际 ${extra.join(',')}）`);

  // ===== T6 uid 连续性：新档动态 uid 必须在已有装备实例最大 uid 之上（不撞号） =====
  Game.g = Game.newGame();
  const uid0 = Game.g.bagInst.map(e=>parseInt(e.uid.slice(1)));
  const maxUid = Math.max(...uid0);
  const snap2 = JSON.parse(Game.serialize());
  const fresh = snap2.uid;
  assert(fresh > maxUid, `T6 uidCounter（${fresh}）> 初始装备实例最大 uid（${maxUid}）`);
  const u1 = Game.newUid(), u2 = Game.newUid();
  assert(!Game.g.bagInst.some(e=>e.uid===u1) && u1!==u2, 'T6b 新生成的 uid 不与现有实例重复');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
