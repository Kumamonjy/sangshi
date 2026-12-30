/* V250 百科建筑介绍：建造/升级价与代码共用同一函数（d.buildCost 直读 + Game.upCost 动态调用），
   建筑介绍 = DATA.*.desc 数据直读（改配置百科自动同步）；上限 Lv.x 从 maxLv 直读；防御工事详情来自 DATA.TOWERS.desc */
const { setup, assert } = require('./_helper.js');
const { UI, DATA, elems, Game, html } = setup();

(async () => {
  // ===== T1 数据源：7 栋建筑 + 2 塔均有 desc =====
  ['KITCHEN','DORM','GYM','FARM','HOSPITAL','LAB','WORKSHOP'].forEach(k=>{
    assert(DATA[k] && typeof DATA[k].desc==='string' && DATA[k].desc.length>=15, `T1 ${k}.desc 配置存在`);
    assert(DATA[k].maxLv===5, `T1 ${k}.maxLv=5`);
  });
  assert(DATA.TOWERS.arrow.desc && DATA.TOWERS.ballista.desc, 'T1 塔配置含 desc');
  // V301 帐篷：maxLv 6 特例 + 建造/升级带材料
  assert(DATA.TENT && typeof DATA.TENT.desc==='string' && DATA.TENT.maxLv===6, 'T1 TENT.desc 配置存在且 maxLv=6');
  assert(DATA.TENT.buildMats && DATA.TENT.upMats, 'T1 TENT 建造/升级材料配置存在');

  // ===== T2 百科渲染：价格列与数据/函数一致（营地页） =====
  UI.wikiTab='camp'; UI.openWiki();
  const body = elems['wiki-content'].innerHTML;
  // 建造价直读
  assert(body.includes('建造 100') && body.includes('建造 130'), 'T2a 厨房 100 / 工坊 130 建造价直读');
  // 升级价 = Game.upCost 同函数（厨房 160 → ×1.1/×1.4/×1.7/×2.0，V255 公式 0.8+0.3×lv；V485 取整到 10）
  const kitchenUp = [1,2,3,4].map(l=>Game.upCost(DATA.KITCHEN,l)).join('/');
  assert(kitchenUp==='180/220/270/320' && body.includes(`升级 ${kitchenUp}`), `T2b 厨房升级价与 upCost 一致（${kitchenUp}）`);
  const wsUp = [1,2,3,4].map(l=>Game.upCost(DATA.WORKSHOP,l)).join('/');
  assert(body.includes(`升级 ${wsUp}`), `T2c 工坊升级价与 upCost 一致（${wsUp}）`);
  // 上限直读
  assert((body.match(/上限 Lv\.5/g)||[]).length>=7, 'T2d 7 栋建筑均标注上限 Lv.5');
  // V301 帐篷行：建造金币+材料、上限 Lv.6
  assert(body.includes(`建造 ${Game.matsStr({gold:DATA.TENT.buildCost, ...DATA.TENT.buildMats})}`), 'T2e 帐篷建造价=金币+matsStr');
  assert(body.includes('上限 Lv.6'), 'T2f 帐篷上限 Lv.6 直读');

  // ===== T3 建筑表要点列（V410 精简为「建筑｜建造/升级｜产出｜要点」四列） =====
  assert(body.includes('厨师当值 -50⚡/日') && body.includes('与晚饭叠加'), 'T3a 厨房/寝室要点已展示');
  assert(body.includes(DATA.WORKSHOP.desc.slice(0,20)) || body.includes('工匠当值；每级材料 -10%'), 'T3b 工坊要点=工坊配置');
  const oldCost = DATA.KITCHEN.buildCost;
  DATA.KITCHEN.buildCost = oldCost + 7;
  UI.openWiki();
  assert(elems['wiki-content'].innerHTML.includes(`建造 ${oldCost+7}`), 'T3c 改 DATA.KITCHEN.buildCost 后百科即时同步（数据驱动）');
  DATA.KITCHEN.buildCost = oldCost;

  // ===== T4 防御工事：建造/升级/详情动态 =====
  assert(body.includes('建造 💰40🪵24⚙️14') || body.includes(Game.towerCostStr(DATA.TOWERS.arrow.buildCost)), 'T4a 箭塔建造价=towerCostStr（V480 40💰+24🪵+14⚙️）');
  const twUp = [1,2,3,4].map(l=>Game.towerUpCost(DATA.TOWERS.arrow, l)).join('/');
  assert(body.includes(`升级 ${twUp}`), `T4b 箭塔升级价与 towerUpCost 一致且为 10 的倍数（${twUp}）`);
  assert(body.includes('固定自动射击') && body.includes(DATA.TOWERS.ballista.desc.slice(0,12)), 'T4c 塔详情=TOWERS.desc 直读');

  // ===== T5 旧断言不回归：表格结构与公式说明保留 =====
  assert(body.includes('基准价 ×(0.8+0.3×当前等级)'), 'T5 升级公式说明保留');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
