/* V253 百科/探索页/战斗生成 地形数量同源验证：
   DATA.ZONES[].terrain 为单一配置，百科敌情表 [wiki map] 与外出探索页均调 UI.terrainStr(Z.terrain)，
   战斗生成 Battle.buildTerrain 逐类型按 count 放置——改配置三处必须同步。
   （注：雨天 rainRiver 会按雨势额外加 2-8 格河水，属天气机制非区域配方，本测试固定晴天排除干扰） */
const { setup, assert } = require('./_helper.js');
const { UI, Battle, DATA, elems, Game } = setup();
const strip = h => (h||'').replace(/<[^>]+>/g,'');   // 图标可能带 filter span，断言用纯文本

(async () => {
  Game.newGame && (Game.g = Game.newGame(), Game.currentSlot = 1);
  const Z0 = DATA.ZONES[0];

  // ===== T1 统一函数：terrainStr 直读配置 =====
  assert(strip(UI.terrainStr({ water: 10, barrel: 2 })).includes('🌊10') && strip(UI.terrainStr({ water: 10, barrel: 2 })).includes('🛢️2'), 'T1 terrainStr {water:10,barrel:2} → 🌊10 🛢️2');
  assert(UI.terrainStr(Z0.terrain).length > 0, 'T1b 区域配置渲染非空');

  // ===== T2 外出探索页 = terrainStr(Z.terrain) =====
  Z0.terrain.water = 99;
  UI.openZones && UI.openZones();
  const zp = elems['zone-list'] ? elems['zone-list'].innerHTML : '';
  assert(strip(zp).includes('🌊99'), 'T2 探索页地形预览随配置即时变化');
  Z0.terrain.water = 8;

  // ===== T3 百科敌情与地形表 = terrainStr(Z.terrain) =====
  Z0.terrain.barrel = 77;
  UI.wikiTab = 'map'; UI.openWiki();
  const wiki = elems['wiki-content'] ? elems['wiki-content'].innerHTML : '';
  assert(strip(wiki).includes('🛢️77'), 'T3 百科敌情地形表随配置即时变化');
  Z0.terrain.barrel = 1;

  // ===== T4 战斗生成按配置放地形（固定晴天排除雨天河水干扰；zoneDef 按 id 优先取 DATA.ZONES 统一配置） =====
  Game.g.weather = 'sunny';
  UI.teamSelected = (Game.g.chars||[]).slice(0,1).map(c=>c.id);
  if (!UI.teamSelected.length) { const c = Game.createChar('soldier','测试员',false); Game.g.chars.push(c); UI.teamSelected = [c.id]; }
  Battle.start(DATA.ZONES[0]);
  const count = {};
  Battle.b.terrain.flat().forEach(t=>{ count[t]=(count[t]||0)+1; });
  const exp = DATA.ZONES[0].terrain;
  assert(Object.entries(exp).every(([k,v])=>count[k]===v), `T4 战斗地图各地形数量与 DATA.ZONES[0].terrain 完全一致（${JSON.stringify({exp, got:count})}）`);

  // ===== T5 zoneDef 兜底：老存档缺 terrain 字段时用默认值，不炸 =====
  const old = Battle.zoneDef({ id:'nonexistent' });
  assert(old.terrain && old.terrain.water===8, 'T5 zoneDef 缺配置时默认地形兜底');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
