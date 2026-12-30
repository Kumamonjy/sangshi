/* V264 出战编队上限 6→8 人：toggleTeam 限制 / 出战页文案 / 出生落位 8 列 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // 造 9 名可出战幸存者
  const cs = [];
  for (let i=0;i<9;i++){ const c = Game.createChar('soldier','队员'+i, false); c.stamina=999; c.injured=false; g.chars.push(c); cs.push(c); }

  // ===== T1 选择上限：8 人可选，第 9 人拒绝 =====
  UI.teamZone = DATA.ZONES[0]; UI.teamSelected = [];
  const toasts = []; const origToast = UI.toast; UI.toast = m=>{ toasts.push(m); };
  cs.slice(0,8).forEach(c=>UI.toggleTeam(c.id));
  assert(UI.teamSelected.length===8, 'T1a 可连续选择 8 人');
  UI.toggleTeam(cs[8].id);
  assert(UI.teamSelected.length===8 && toasts.some(m=>m.includes('8 人')), 'T1b 第 9 人被拒并提示「最多选择 8 人出战」');
  UI.toast = origToast;

  // ===== T2 出战页文案 =====
  UI.renderTeam();
  const tl = elems['team-limit'].innerHTML;
  assert(tl.includes('最多 8 人'), 'T2 出战页显示「最多 8 人」（V501 chips）');

  // ===== T3 出生落位：8 人全部在界内且互不重叠 =====
  const b = { units:[], terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')), ruins:{}, over:false };
  Battle.b = b;
  Battle.spawnTeam(b, cs.slice(0,8));
  const allies = b.units.filter(u=>u.side==='ally');
  assert(allies.length===8, `T3a 8 人全部落位（${allies.length}）`);
  assert(allies.every(u=>u.row>=0&&u.row<Battle.ROWS&&u.col>=0&&u.col<Battle.COLS), 'T3b 落位均在地图界内');
  assert(allies.every(u=>u.row>=Battle.ROWS-3 && u.row<=Battle.ROWS-1), 'T3c 全部落在底部三行（V473）');
  const keys = allies.map(u=>u.row+','+u.col);
  assert(new Set(keys).size===8, 'T3d 落位互不重叠');

  // ===== T4 源码锚点 =====
  assert(html.includes('const lim = DATA.RULES.teamMax;') && html.includes('${DATA.RULES.teamMax} 人出战'), 'T4 限制常量与提示同源为 DATA.RULES.teamMax（8）');
  assert(html.includes('Battle.ROWS-3'), 'T4b 出生行区间锚定底部三行');

  // ===== T5 阵型随机（V473）：同一队伍多次开战落在不同格 =====
  const seen = new Set();
  for (let t=0;t<30;t++){
    const bb = { units:[], terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')), ruins:{}, over:false };
    Battle.b = bb;
    Battle.spawnTeam(bb, cs.slice(0,2));
    const a = bb.units.filter(u=>u.side==='ally');
    assert(a.every(u=>u.row>=Battle.ROWS-3), `T5a 第 ${t+1} 次落位仍在底部三行`);
    a.forEach(u=>seen.add(u.row+','+u.col));
  }
  assert(seen.size>=5, `T5b 30 次开战落点足够分散（共 ${seen.size} 个不同格）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
