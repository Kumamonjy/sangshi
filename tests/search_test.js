/* V283 搜索发现（searchDrop）：医院绷带 15% / 林场木棍·棍棒 10% / 工厂铁锹 5%；
   与装备掉落并行判定；林场木材 8~14、工厂金属 7~12、基地金属 9~14 药物 3~6。
   finish 内 random 序列：zoneRewards(K) → rollDropEquip(1~2) → searchDrop(1~2) → collectible(3★图 1) */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

const seqStub = (seq, fallback=0.99) => { let i=0; return () => (i<seq.length ? seq[i++] : fallback); };

(async () => {
  // ===== T1 配置 =====
  const Z = id => Battle.zoneDef(DATA.ZONES.find(z=>z.id===id));
  const hosp = Z('hospital'), forest = Z('forest'), fact = Z('factory'), base = Z('base');
  assert(hosp.searchDrop && hosp.searchDrop.ids==='bandage' && hosp.searchDrop.rate===0.15, 'T1a 医院：绷带 15%');
  assert(forest.searchDrop && JSON.stringify(forest.searchDrop.ids)==='["stick","club"]' && forest.searchDrop.rate===0.10, 'T1b 林场：木棍/棍棒 10%（二选一）');
  assert(fact.searchDrop && fact.searchDrop.ids==='shovel' && fact.searchDrop.rate===0.05, 'T1c 工厂：铁锹 5%');
  assert(!hosp.dropRate && !forest.dropRate, 'T1d 医院/林场保持默认装备掉落率（20%）');
  assert(JSON.stringify(forest.main.wood)==='[8,14]', 'T1e 林场木材 8~14');
  assert(JSON.stringify(fact.main.metal)==='[7,12]', 'T1f 工厂金属 7~12');
  assert(JSON.stringify(base.main.metal)==='[9,14]' && JSON.stringify(base.sub.med)==='[3,6]', 'T1g 基地金属 9~14 / 药物 3~6');
  assert(['market','gas','camp','street'].every(id=>!Z(id).searchDrop), 'T1h 其余地图无搜索掉落');

  // ===== T2 结算实战：命中/未命中/入库 =====
  UI.teamSelected = g.chars.slice(0,1).map(c=>c.id);
  g.chars.forEach(c=>c.stamina=100);
  const b = Battle.b = { zone:null, horde:false, units:[], loot:{gold:0}, killed:[],
    terrain:[], stats:{}, log:[], over:false, subtitleT:null, zLevel:1, speed:1, phase:'enemy', mode:null, doubledReward:false, ruins:{} };
  const run = async (zoneId, seq) => {
    b.zone = DATA.ZONES.find(z=>z.id===zoneId);
    b.over = false;   // 复用战斗态：每次结算前重置
    g.bag = {}; g.bagInst = []; g.collectibles = [];
    Math.random = seqStub(seq);
    await Battle.finish('win');
    Math.random = () => 0.99;
    return Object.keys(g.bag);
  };
  let got = await run('hospital', [0.5,0.5,0.5, 0.9, 0.05]);       // 装备判定0.9不掉 → 搜索0.05<0.15命中
  assert(JSON.stringify(got)==='["bandage"]', `T2a 医院 15% 命中：绷带入背包（实际 ${got}）`);
  got = await run('hospital', [0.5,0.5,0.5, 0.9, 0.50]);
  assert(got.length===0, 'T2b 搜索判定 0.50 ≥ 0.15 未命中');

  // ===== T3 林场二选一 + 工厂铁锹 =====
  const seen = new Set();
  for (const pickR of [0.05, 0.70]) {   // 命中后二选一 pick：0.05→stick、0.70→club
    got = await run('forest', [0.5,0.5,0.5, 0.9, 0.05, pickR]);
    seen.add(...got);
  }
  assert(seen.has('stick') && seen.has('club'), `T3a 林场 10% 命中且木棍/棍棒二选一（采到 ${[...seen].join('+')}）`);
  got = await run('factory', [0.5,0.5,0.5,0.5,0.5, 0.95, 0.04, 0.5]);   // 装备0.95不掉 → 搜索0.04<0.05命中 → 藏品0.5不触发
  assert(JSON.stringify(got)==='["shovel"]', `T3b 工厂 5% 命中：铁锹入背包（实际 ${got}）`);

  // ===== T4 对照：无 searchDrop 地图不触发；与装备掉落并行（商业街） =====
  got = await run('market', [0.5,0.5,0.5, 0.9, 0.05, 0.05]);
  assert(got.length===0, 'T4a 超市无搜索掉落配置 → 不触发');
  got = await run('street', [0.5,0.5,0.5,0.5,0.5, 0.10, 0.70, 0.05]);   // 装备命中 → 0.70≥0.5 非专属 → 通用池
  assert(got.length===1 && !got.includes('crystalshoes') && !got.includes('bandage'), `T4b 商业街 0.10<0.30 装备掉落正常（${got}），无搜索行干扰`);
  got = await run('street', [0.5,0.5,0.5,0.5,0.5, 0.10, 0.02, 0.4]);    // 装备命中后 0.02<0.5 → 水晶鞋专属
  assert(got.length===1 && got[0]==='crystalshoes', 'T4c 商业街专属水晶鞋路径不受影响');

  // ===== T5 结算界面显示「搜索发现」行 =====
  await run('hospital', [0.5,0.5,0.5, 0.9, 0.05]);
  const modal = elems['modal-root'] ? elems['modal-root'].innerHTML : html;
  assert(modal.includes('搜索发现') && modal.includes('绷带'), 'T5 结算弹窗显示「🔍 搜索发现 绷带」');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
