/* V283 搜索发现（searchDrop）：医院绷带 15% / 林场木棍·棍棒 10% / 工厂铁锹 5%；
   与装备掉落并行判定；林场木材 8~14、工厂金属 7~12、基地金属 9~14 药物 3~6。
   V290 医院：液氮桶 7→8、毒气桶 4→5；物资箱专属开箱绷带 30%（crateSpecial）。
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
  assert(JSON.stringify(fact.main.metal)==='[9,15]', 'T1f 工厂金属 9~15（V439 上调）');
  assert(JSON.stringify(base.main.metal)==='[12,18]' && JSON.stringify(base.sub.med)==='[4,7]', 'T1g 基地金属 12~18 / 药物 4~7（V439 上调）');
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

  // ===== T6 医院桶数与物资箱专属绷带（V290） =====
  const hz = DATA.ZONES.find(z=>z.id==='hospital');
  assert(hz.terrain.iceN===8 && hz.terrain.toxic===5, 'T6a 医院液氮桶 8 / 毒气桶 5（各+1）');
  assert(hz.crateSpecial && hz.crateSpecial.id==='bandage' && hz.crateSpecial.rate===0.3, 'T6b 医院物资箱专属绷带 30%');
  assert(DATA.ZONES.every(z=>['hospital','forest','factory','foodcourt'].includes(z.id) || !z.crateSpecial), 'T6c/T7d 仅医院/林场/工厂/美食城配 crateSpecial');
  // 实战开箱：pickCrate 命中（0.2<0.3）→ 绷带入背包；未命中（0.9）→ 走通用资源池
  const unit = (()=>{ const ch=Game.createChar('soldier','兵A',false); g.chars.push(ch); return Battle.mkAlly(ch, 3, 3); })();
  Battle.b.units.push(unit);
  Battle.b.terrain = Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain'));
  Battle.b.terrain[3][3] = 'crate';
  Battle.b.zoneCfg = hz;
  g.bag = {}; g.bagInst = [];
  Math.random = () => 0.2;   // <0.3 命中绷带（后续 random 也 0.2，资源池分支不触发）
  Battle.pickCrate(unit, 3, 3);
  Math.random = () => 0.99;
  assert(g.bag.bandage===1 && Battle.b.terrain[3][3]==='plain', `T6d 开箱命中：绷带入背包（bag=${g.bag.bandage}）`);
  assert(Battle.b.log.some(l=>JSON.stringify(l).includes('绷带')), 'T6e 战报提示开箱获得绷带');
  Battle.b.terrain[3][3] = 'crate';
  Battle.b.loot = {gold:0,med:0,metal:0,food:0,fabric:0,wood:0};   // 完整资源键（避免 += NaN）
  Math.random = () => 0.90;  // ≥0.3 未命中 → 走通用资源池（恒 0.9 pick 到 wood）
  Battle.pickCrate(unit, 3, 3);
  Math.random = () => 0.99;
  assert(g.bag.bandage===1 && Battle.b.loot.wood>0, 'T6f 未命中走通用资源池（不重复给绷带）');

  // ===== T7 林场/工厂物资箱专属（V291：与搜索发现并行双通道） =====
  assert(hz.crateSpecial && (hz.crateSpecial.id==='bandage'||hz.crateSpecial.ids==='bandage') && hz.crateSpecial.rate===0.3, 'T7a 医院物资箱绷带 30%');
  assert(forest.crateSpecial && JSON.stringify(forest.crateSpecial.ids)==='["stick","club"]' && forest.crateSpecial.rate===0.10, 'T7b 林场物资箱木棍/棍棒 10%（二选一）');
  assert(fact.crateSpecial && fact.crateSpecial.ids==='shovel' && fact.crateSpecial.rate===0.05, 'T7c 工厂物资箱铁锹 5%');
  assert(DATA.ZONES.filter(z=>z.crateSpecial).length===4, 'T7d 医院/林场/工厂/美食城 四处配 crateSpecial');
  const mkCrate = (zoneCfg) => {
    const ch=Game.createChar('soldier','兵B',false); g.chars.push(ch);
    const u2 = Battle.mkAlly(ch, 3, 3);
    Battle.b.units.push(u2);
    Battle.b.terrain = Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain'));
    Battle.b.terrain[3][3] = 'crate';
    Battle.b.zoneCfg = zoneCfg;
    Battle.b.log = [];
    g.bag = {}; g.bagInst = [];
    return u2;
  };
  // 林场：第 1 次随机 0.05<0.10 命中 → 第 2 次随机二选一（0.05→stick / 0.70→club）
  const fSeen = new Set();
  for (const pickR of [0.05, 0.70]) {
    const u2 = mkCrate(forest);
    let calls = 0;
    Math.random = () => (calls++ === 0 ? 0.05 : pickR);
    Battle.pickCrate(u2, 3, 3);
    Math.random = () => 0.99;
    Object.keys(g.bag).forEach(k=>fSeen.add(k));
  }
  assert(fSeen.has('stick') && fSeen.has('club'), `T7e 林场开箱木棍/棍棒二选一（${[...fSeen].join('+')}）`);
  mkCrate(fact);
  Math.random = () => 0.04;   // <0.05 命中铁锹
  Battle.pickCrate(Battle.b.units[Battle.b.units.length-1], 3, 3);
  Math.random = () => 0.99;
  assert(g.bag.shovel===1, 'T7f 工厂开箱铁锹入背包');
  // 医院回归：0.9 未命中 → 通用资源池
  mkCrate(hz);
  Math.random = () => 0.90;
  Battle.pickCrate(Battle.b.units[Battle.b.units.length-1], 3, 3);
  Math.random = () => 0.99;
  assert(!g.bag.bandage && Object.keys(g.bag).length===0, 'T7g 医院 0.9 未命中不开绷带（后续资源池另计）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
