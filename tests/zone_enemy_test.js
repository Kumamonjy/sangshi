/* V280 外出探索界面显示每张地图的敌人星级构成（starMixStr：⭐×a~b 分区 + 首领标注），数据走 zoneDef 统一配方 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 每张地图卡片显示敌人星级构成 =====
  UI.openZones();
  const body = elems['zone-list'].innerHTML;
  assert(body.includes('敌人构成'), 'T1a 卡片改用「敌人构成」标注（V280）');
  for (const z of DATA.ZONES) {
    const mixStr = UI.starMixStr(z);
    assert(mixStr.includes('⭐') && body.includes(mixStr), `T1 ${z.name} 显示「${mixStr}」`);
  }

  // ===== T2 强敌标注：boss 必出图显示「＋ 5⭐×1（名称）」，普通图不显示 =====
  const base = DATA.ZONES.find(z=>z.id==='base');
  assert(base && base.boss && body.includes('＋ 5⭐×1（暴君变异体）'), 'T2a 军事基地（5⭐ 必出）显示强敌标注');
  const bossN = DATA.ZONES.filter(z=>Battle.zoneDef(z).boss).length;
  assert((body.match(/5⭐×1/g)||[]).length === bossN, `T2b 5⭐ 标注数量 = boss 配置图数量（${bossN}）`);
  const market = DATA.ZONES.find(z=>z.id==='market');
  assert(market && !Battle.zoneDef(market).boss, 'T2c 超市非 boss 图');

  // ===== T4 💀 强敌出没红色警示（V455：boss 图 + bonusPool 图，措辞由「首领」改为「强敌」） =====
  const warnN = DATA.ZONES.filter(z=>{ const d=Battle.zoneDef(z); return d.boss || d.bonusPool; }).length;
  assert((body.match(/强敌出没/g)||[]).length === warnN, `T4a 💀 强敌出没警示数量 = boss/bonusPool 图数量（${warnN}）`);
  assert(body.includes('class="tag red">💀 强敌出没'), 'T4b 警示为红色 tag 样式');
  assert((body.match(/强敌出没/g)||[]).length !== (body.match(/5⭐×1/g)||[]).length, 'T4c 警示（含彩蛋图）与必出标注（仅 boss 图）数量可区分');

  // ===== T3 数据驱动：老存档快照缺 starMix/count 字段时按 id 回查最新配方 =====
  const stale = { ...DATA.ZONES.find(z=>z.id==='forest') };
  delete stale.starMix; delete stale.count;
  const fixed = Battle.zoneDef(stale);
  assert(fixed.starMix && Object.keys(fixed.starMix).length, 'T3a 老快照回查 starMix 配方');
  const ok = body.includes(UI.starMixStr(fixed));
  assert(ok, 'T3b 显示值与 zoneDef 配方一致（单点数据源）');
  assert(UI.starMixStr({count:[4,6]}).includes('1⭐×4~6'), 'T3c 无 starMix 时回退 count 显示');

  // ===== T5 物种大类随构成一起显示（V461：地图只声明星级 + 物种 + 数量） =====
  assert(UI.zoneSpeciesStr({ species:['zombie'] })==='🧟 丧尸' && UI.zoneSpeciesStr({ species:['raider'] })==='🗡️ 劫掠者', 'T5a 物种文案：丧尸 / 劫掠者');
  assert(UI.zoneSpeciesStr(DATA.ZONES.find(z=>z.id==='street'))==='🧟 丧尸 ＋ 🗡️ 劫掠者', 'T5b 混编图显示「丧尸 ＋ 劫掠者」');
  assert(UI.zoneSpeciesStr({})==='🧟 丧尸', 'T5c 未声明物种时默认丧尸');
  for (const z of DATA.ZONES) assert(body.includes(`（${UI.zoneSpeciesStr(z)}）`), `T5 ${z.name} 卡片标注物种（${UI.zoneSpeciesStr(z)}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
