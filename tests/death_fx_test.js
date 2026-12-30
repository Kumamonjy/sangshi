/* V504 死亡特效：灰烬消散（全局统一、不区分敌我、不留尸体残留）
   —— 死亡瞬间单位节点会被 renderMap 移除，特效改挂独立 .battle-fx-layer 的影子节点 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const sleep = ms => new Promise(r=>setTimeout(r, ms));

/* 极简战斗现场（Death FX 只用到 units / log / stats） */
function mkBattle() {
  const c = Game.createChar('soldier','兵',false);
  g.chars.push(c);
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    fire:{}, thunder:{}, mode:null, turn:1, phase:'player', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
    zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, pendingSkill:null, targetMode:null };
  return c;
}
/* 给 mock DOM 挂一个地图容器：battle-map 需要 parentElement 和 children[行*列] */
function mountMap() {
  const map = elems['battle-map'];
  const wrap = mkEl();
  map.parentElement = wrap;
  map.children = [];
  const idx = 5*Battle.COLS + 5;
  for (let i=0;i<=idx;i++) map.children.push(mkEl());
  return { map, wrap };
}

(async () => {
  /* ===== T1 特效定义与挂点 ===== */
  assert(html.includes('.death-fx') && html.includes('@keyframes ashGone') && html.includes('@keyframes ashFly'), 'T1a 灰烬消散 CSS（影子图标淡出 + 灰屑飞散）');
  assert(html.includes('  fxDeath(u) {') && html.includes('Battle.fxDeath(v)'), 'T1b 统一死亡出口 handleDeath 调用 fxDeath');
  assert(!/fxDeath[\s\S]{0,600}?side===/.test(html.slice(html.indexOf('  fxDeath(u) {'), html.indexOf('  fxDeath(u) {')+900)), 'T1c 特效不区分敌我（无阵营分支）');
  assert(!html.includes('death-fx corpse') && !html.includes('残留尸体'), 'T1d 不做尸体残留');

  /* ===== T2 所有死亡路径共用同一特效（敌 / 我方 / 佣兵 / 工事） ===== */
  mkBattle();
  const seen = [];
  const origFx = Battle.fxDeath;
  Battle.fxDeath = (u)=>{ seen.push(u); return true; };
  const mkDead = (side, extra) => Object.assign({ uid:side+'-'+(seen.length), side, name:side+'单位', icon:'🧟', row:1, col:1, hp:0, maxHp:100, sts:{} }, extra||{});
  Battle.handleDeath(mkDead('enemy'));
  Battle.handleDeath(mkDead('ally', { ref:{} }));
  Battle.handleDeath(mkDead('ally', { merc:true, ref:{} }));
  Battle.handleDeath(mkDead('ally', { isTower:true }));
  Battle.fxDeath = origFx;
  assert(seen.length===4 && seen.map(u=>u.side).join()==='enemy,ally,ally,ally', 'T2a 敌方 / 我方 / 佣兵 / 防御工事死亡都触发灰烬消散');
  assert(seen[0].icon==='🧟' && seen[3].icon==='🧟', 'T2b 特效统一取单位图标（不区分敌我配色）');

  /* ===== T3 fxDeath 实际渲染：影子图标 + 7 粒灰屑 ===== */
  const { wrap } = mountMap();
  Battle._deathFx = 0;
  const ok = Battle.fxDeath({ row:5, col:5, icon:'🪖', side:'ally' });
  assert(ok === true && Battle._deathFx === 1, 'T3a 生成 1 个灰烬特效并计入并发');
  const layer = wrap.children[0];
  assert(layer && layer.className === 'battle-fx-layer' && layer.children.length === 1, 'T3b 特效挂在独立特效层（不受 renderMap 重建影响）');
  const ghost = layer.children[0];
  assert(ghost.className === 'death-fx' && ghost.innerHTML.includes('🪖'), 'T3c 影子图标使用单位 emoji');
  assert((ghost.innerHTML.match(/<i /g)||[]).length === 7, 'T3d 7 粒灰屑飘散');

  /* ===== T4 并发上限 4（爆炸/雷击多杀时保护性能） ===== */
  Battle._deathFx = 4;
  assert(Battle.fxDeath({ row:5, col:5, icon:'🧟' }) === false && Battle._deathFx === 4, 'T4a 达到 4 个并发时跳过（只保留飘字）');
  Battle._deathFx = 3;
  assert(Battle.fxDeath({ row:5, col:5, icon:'🧟' }) === true && Battle._deathFx === 4, 'T4b 第 4 个仍可播放');
  Battle._deathFx = 0;                                   // 复位（清掉前面手动计数，避免干扰回收断言）
  Battle.fxDeath({ row:5, col:5, icon:'🧟' });
  const live = Battle._deathFx;
  await sleep(760);
  assert(live === 1 && Battle._deathFx === 0, 'T4c 700ms 后自动回收并发计数');

  /* ===== T5 边界：缺参 / 无 DOM 时安全返回 ===== */
  Battle._deathFx = 0;
  assert(Battle.fxDeath(null) === false, 'T5a 空单位安全返回');
  const bakParent = elems['battle-map'].parentElement;
  elems['battle-map'].parentElement = null;
  assert(Battle.fxDeath({ row:0, col:0, icon:'🧟' }) === false && Battle._deathFx === 0, 'T5b 无地图容器时不报错、不占并发');
  elems['battle-map'].parentElement = bakParent;

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e); process.exit(1); });
