/* 区域敌人构成（星级 + 物种大类 + 数量）+ 丧尸等级=队伍平均等级 验证 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const Z = id => DATA.ZONES.find(z=>z.id===id);

(async () => {
  // ===== T1 区域配置 =====
  assert(DATA.ZONES.length===12 && DATA.ZONES.every(z=>Array.isArray(z.species) && z.species.length && z.count && z.count[0]<=z.count[1]), 'T1a 12 区域均只声明物种大类与数量区间（V461 移除类型白名单）');
  assert(DATA.ZONES.every(z=>!z.pool), 'T1a2 地图配置中不再存在按具体敌人类型加权的 pool');
  assert(Z('gas') && Z('gas').danger===1 && Z('gas').main.gold, 'T1d 新增 1★ 加油站（金币主产）');
  assert(Z('forest') && Z('forest').danger===2 && Z('forest').main.wood[0]>=6, 'T1e 新增 2★ 林场（木材主产）');
  assert(DATA.ZONES.every(z=>z.unlockDay===undefined), 'T1f 全部区域开局即解锁（无 unlockDay 门槛）');
  assert(JSON.stringify(Z('factory').bonusPool)==='{"behemoth":0.2}' && !Z('factory').boss, 'T1b 工厂 20% 彩蛋暴君且非必出');
  assert(Z('base').boss===true, 'T1c 军事基地 boss 必出');

  // ===== T2 丧尸等级 = 队伍平均等级 =====
  const [a,b0] = g.chars;
  a.level = 1; b0.level = 4;
  const c2 = Game.createChar('civilian'); g.chars.push(c2); c2.level = 2;
  UI.teamSelected = [a.id, b0.id, c2.id];
  a.stamina = b0.stamina = c2.stamina = 100;
  Battle.start(Z('market'));
  assert(Battle.b.zLevel === 1, 'T2a 平均 (1+4+2)/3=2.33 → floor 2 -1 = Lv.1');
  assert(Battle.b.units.filter(u=>u.side==='ally').length===3, 'T2b 出战3人');
  const zlv = Battle.b.units.filter(u=>u.side==='enemy')[0].level;
  assert(zlv === 1, 'T2c 丧尸等级=1');
  const z5 = Battle.mkZombie('walker', 0, 0, 5);
  assert(z5.maxHp===Math.round(DATA.ZOMBIES.walker.base.maxHp*1.4) && z5.atk===Math.round(DATA.ZOMBIES.walker.base.atk*1.4), 'T2d 丧尸属性按基础值 +10%/级');

  // ===== T3 工厂编队：概率池 + 数量区间 =====
  let sawBehemoth = 0, counts = new Set();
  for (let i=0;i<120;i++) {
    UI.teamSelected = [a.id, b0.id, c2.id];
    a.stamina = b0.stamina = c2.stamina = 100;
    Battle.start(Z('factory'));
    const foes = Battle.b.units.filter(u=>u.side==='enemy');
    counts.add(foes.length);
    if (foes.some(u=>u.zombieType==='behemoth')) sawBehemoth++;
  }
  assert(sawBehemoth > 0, 'T3a 工厂可遭遇暴君（120 场出现 ' + sawBehemoth + ' 次）');
  assert([...counts].every(n=>n>=8 && n<=10), 'T3b 工厂丧尸数量 8~9（V494 上调；bonusPool 暴君彩蛋额外 +1，上限 10；出现: ' + [...counts].sort().join(',') + '）');
  assert(sawBehemoth < 60, 'T3c 暴君非必出（占比 ' + Math.round(sawBehemoth/1.2) + '%）');

  // ===== T4 军事基地：暴君必出 1 只 + pool 抽取 =====
  UI.teamSelected = [a.id, b0.id, c2.id];
  a.stamina = b0.stamina = c2.stamina = 100;
  Battle.start(Z('base'));
  const bosses = Battle.b.units.filter(u=>u.zombieType==='behemoth');
  assert(bosses.length===1, 'T4a 军事基地恰好 1 只暴君');
  const types = new Set(Battle.b.units.filter(u=>u.side==='enemy').map(u=>u.zombieType));
  /* V390 类型来自「全局物种池」：用 zoneStarPool 汇总本站点各星级候选（Boss 单独生成） */
  const allowBase = new Set([1,2,3,4].flatMap(st=>Battle.zoneStarPool(Battle.zoneDef(Z('base')), st)));
  allowBase.add('behemoth');
  assert([...types].every(t=>allowBase.has(t)), 'T4b 类型均在基地全局物种池内（含 V261 强酸/V278 装甲·机枪手·医师/V281 装甲兵/V282 炸弹狂人/V285 蛮牛丧尸）');

  // ===== T5 丧尸潮预警 A/B 已删除（V223）：hordeWarning 不再影响数量 =====
  g.hordeWarning = true;
  UI.teamSelected = [a.id, b0.id, c2.id];
  a.stamina = b0.stamina = c2.stamina = 100;
  Battle.start(Z('market'));
  const foes5 = Battle.b.units.filter(u=>u.side==='enemy').length;
  assert(foes5 >= 4 && foes5 <= 5, 'T5 hordeWarning 已废弃：丧尸数量 4~5（V223 删除预警选项）');

  // ===== T6 市场只有 walker/runner/rat =====
  let marketOK = true;
  for (let i=0;i<40;i++) {
    UI.teamSelected = [a.id, b0.id, c2.id];
    a.stamina = b0.stamina = c2.stamina = 100;
    Battle.start(Z('market'));
    if (Battle.b.units.filter(u=>u.side==='enemy').some(u=>!['walker','runner','rat'].includes(u.zombieType))) marketOK = false;
  }
  assert(marketOK, 'T6 市场仅出现游荡丧尸/丧尸犬/丧尸老鼠（V279）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
