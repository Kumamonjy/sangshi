/* V268 外出探索界面显示每张地图的敌人数量（🧟 N~M 只 + 首领标注），数据走 zoneDef 统一配方（老存档快照回查同步） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 每张地图卡片显示敌人数量区间 =====
  UI.openZones();
  const body = elems['zone-list'].innerHTML;
  for (const z of DATA.ZONES) {
    const Z = Battle.zoneDef(z);
    const tag = `🧟 ${Z.count[0]}~${Z.count[1]} 只`;
    assert(body.includes(tag), `T1 ${z.name} 显示「${tag}」`);
  }

  // ===== T2 首领标注：boss 必出图显示「＋ 👑 首领×1」，普通图不显示 =====
  const base = DATA.ZONES.find(z=>z.id==='base');
  assert(base && base.boss && body.includes('＋ 👑 首领×1'), 'T2a 军事基地（boss 必出）显示首领标注');
  const bossN = DATA.ZONES.filter(z=>Battle.zoneDef(z).boss).length;
  assert((body.match(/首领×1/g)||[]).length === bossN, `T2b 首领标注数量 = boss 配置图数量（${bossN}）`);
  const market = DATA.ZONES.find(z=>z.id==='market');
  assert(market && !Battle.zoneDef(market).boss, 'T2c 超市非 boss 图');

  // ===== T3 数据驱动：老存档快照缺 count 字段时按 id 回查最新配方 =====
  const stale = { ...DATA.ZONES.find(z=>z.id==='forest') };
  delete stale.count;
  const fixed = Battle.zoneDef(stale);
  assert(Array.isArray(fixed.count) && fixed.count.length===2, 'T3a 老快照回查 count 配方');
  const ok = body.includes(`🧟 ${fixed.count[0]}~${fixed.count[1]} 只`);
  assert(ok, 'T3b 显示值与 zoneDef 配方一致（单点数据源）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
