/* V390 敌人生成改为「全局物种池」：同星级从全局该物种所有敌人等概率抽取、每只独立掷骰可重复；
   V461 地图配置进一步收敛为「星级配额 starMix + 物种大类 species + 数量 count」，删除旧的按类型加权 pool */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });
const Z = id => Battle.zoneDef(DATA.ZONES.find(z=>z.id===id));
const pool = (id, st) => Battle.zoneStarPool(Z(id), st).slice().sort();
const spawn = id => { Battle.b = mkB(); Battle.spawnEnemies(Battle.b, Z(id), 1); return Battle.b.units.filter(u=>u.side==='enemy'); };
const multiset = arr => arr.reduce((m,k)=>(m[k]=(m[k]||0)+1, m), {});

// ===== T1 候选 = 全局该物种该星级的全部敌人 =====
const z2 = Object.keys(DATA.ZOMBIES).filter(k=>{ const z=DATA.ZOMBIES[k]; return z.star===2 && z.species==='zombie' && !z.boss && !z.summonOnly; }).sort().join(',');
assert(pool('hospital',2).join(',')===z2, 'T1a 医院 2★ 候选 = 全局全部 2★ 丧尸');
assert(pool('forest',2).join(',')===z2, 'T1b 林场 2★ 同为大池（不按类型设白名单）');
assert(pool('vault',2).join(',')==='raider_mug,raider_pickpocket,raider_snatcher,raider_thug', 'T1c 废弃金库 2★ = 全局 4 种劫掠者');
assert(pool('camp',3).join(',')==='raider_bigbro,raider_drunk,raider_gunner,raider_medic,raider_shield', 'T1d 野外营地 3★ 含大哥/枪手/医师/装甲兵/酒鬼（V432 机枪手升 4★ 后移出）');
const z2n = z2.split(',').length;
assert(pool('base',2).length===z2n+4 && pool('base',2).includes('raider_pickpocket'), `T1e 军事基地 2★ = ${z2n} 丧尸 + 4 劫掠者`);
assert(pool('base',4).join(',')==='acidspitter,raider_axe,raider_bomber,raider_mg,raider_rifleman', 'T1f 军事基地 4★ = 全局 4★ 池（斧王/炸弹狂人/步枪手/机枪手/腐蚀喷吐者）');

// ===== T2 Boss 永不进入星级候选池 =====
const allPools = [1,2,3,4].flatMap(st=>DATA.ZONES.flatMap(z=>Battle.zoneStarPool(Battle.zoneDef(z), st)));
assert(!allPools.includes('behemoth') && !allPools.includes('raider_boss'), 'T2a 所有星级候选都不含 Boss');
assert(allPools.every(k=>{ const z=DATA.ZOMBIES[k]; return z && z.star && !z.boss; }), 'T2b 候选均为有星级的非 Boss 敌人');

// ===== T3 物种不串场：丧尸图不刷劫掠者，劫掠者图不刷丧尸 =====
let bad = 0;
for (let i=0;i<40;i++) {
  spawn('hospital').forEach(u=>{ if ((DATA.ZOMBIES[u.zombieType]||{}).species!=='zombie') bad++; });
  spawn('vault').forEach(u=>{ if ((DATA.ZOMBIES[u.zombieType]||{}).species!=='raider') bad++; });
  spawn('camp').forEach(u=>{ if ((DATA.ZOMBIES[u.zombieType]||{}).species!=='raider') bad++; });
}
assert(bad===0, 'T3 纯丧尸图/纯劫掠者图不会串入另一种物种');

// ===== T4 老池裁剪的类型现在确实会出现（医院出现肥胖/毒气） =====
const seen = {};
for (let i=0;i<40;i++) spawn('hospital').forEach(u=>{ seen[u.zombieType]=1; });
assert(seen.brute && seen.gasbag && seen.licker, 'T4 医院实战可出现肥胖丧尸与毒气丧尸（旧白名单不可能）');

// ===== T5 可重复：同一场允许出现完全相同的敌人 =====
let dupFound = false;
for (let i=0;i<30 && !dupFound;i++) {
  const ms = multiset(spawn('vault').map(u=>u.zombieType));
  if (Object.values(ms).some(n=>n>1)) dupFound = true;
}
assert(dupFound, 'T5 同场出现重复敌人类型（独立掷骰）');

// ===== T6 混合图两种物种都会出现 =====
let z1=0, r1=0;
for (let i=0;i<40;i++) spawn('street').forEach(u=>{ if ((DATA.ZOMBIES[u.zombieType]||{}).species==='zombie') z1=1; else r1=1; });
assert(z1 && r1, 'T6 商业街（混编图）丧尸与劫掠者都会出现');

// ===== T7 数量与星级配额仍严格一致（抽类型不影响数量） =====
for (const id of ['market','hospital','forest','camp','vault','factory','street','base']) {
  const Z0 = Z(id), es = spawn(id).filter(u=>u.zombieType!==(Z0.bossType||'behemoth') || !Z0.boss);
  const total = Object.values(Z0.starMix).reduce((n,[a,b])=>n+a, 0);
  const max = Object.values(Z0.starMix).reduce((n,[a,b])=>n+b, 0);
  assert(es.length>=total && es.length<=max, `T7 ${Z0.name} 敌人数落在配额区间 ${total}-${max}（实际 ${es.length}）`);
}

// ===== T8 地图配置只声明「星级 + 物种大类 + 数量」（V461） =====
assert(DATA.ZONES.every(z=>!z.pool), 'T8a 所有地图均无按具体类型加权的 pool 字段');
assert(DATA.ZONES.every(z=>Array.isArray(z.species) && z.species.length && z.species.every(sp=>['zombie','raider'].includes(sp))), 'T8b species 只声明物种大类（zombie / raider）');
assert(DATA.ZONES.every(z=>z.count && z.starMix), 'T8c 数量由 count + starMix 星级配额决定');
// 用户举例：废弃加油站 1★/2★ 名额下，全局任意 1★/2★ 丧尸都可能出现
const global = st => Object.keys(DATA.ZOMBIES).filter(k=>{ const z=DATA.ZOMBIES[k]; return z.star===st && z.species==='zombie' && !z.boss && !z.summonOnly; }).sort();
assert(pool('gas',1).join(',')===global(1).join(','), 'T8d 加油站 1★ = 全局全部 1★ 丧尸');
assert(pool('gas',2).join(',')===global(2).join(','), 'T8e 加油站 2★ = 全局全部 2★ 丧尸（含肥胖/毒气/强酸/腐化医者）');
let gasSeen = {};
for (let i=0;i<80;i++) spawn('gas').forEach(u=>{ gasSeen[u.zombieType]=1; });
assert(global(1).every(k=>gasSeen[k]) && global(2).every(k=>gasSeen[k]), 'T8f 加油站实战 80 场覆盖全部 1★/2★ 丧尸');
// 新增一个同星敌人后，所有对应地图自动纳入（无需逐图登记）
DATA.ZOMBIES.__probe__ = { name:'探针丧尸', icon:'🧫', desc:'测试', species:'zombie', star:2,
  base:{ maxHp:100, atk:10, def:0, range:1, move:2, critRate:0, critDmg:150 }, exp:1, gold:[1,1] };
DATA.ZOMBIES.__probe2__ = { name:'探针匪徒', icon:'🧫', desc:'测试', species:'raider', star:2,
  base:{ maxHp:100, atk:10, def:0, range:1, move:2, critRate:0, critDmg:150 }, exp:1, gold:[1,1] };
const zombieMaps = DATA.ZONES.filter(z=>z.starMix[2] && z.species.includes('zombie'));
const raiderMaps = DATA.ZONES.filter(z=>z.starMix[2] && z.species.includes('raider'));
assert(zombieMaps.length>=6 && zombieMaps.every(z=>Battle.zoneStarPool(z,2).includes('__probe__')), 'T8g 新增 2★ 丧尸自动进入所有含 2★ 名额的丧尸图');
assert(raiderMaps.length>=4 && raiderMaps.every(z=>Battle.zoneStarPool(z,2).includes('__probe2__')), 'T8h 新增 2★ 劫掠者自动进入所有含 2★ 名额的劫掠者图');
assert(!Battle.zoneStarPool(Z('hospital'),2).includes('__probe2__') && !Battle.zoneStarPool(Z('camp'),2).includes('__probe__'), 'T8i 物种大类仍然隔离（丧尸图不刷劫掠者，反之亦然）');
delete DATA.ZOMBIES.__probe__; delete DATA.ZOMBIES.__probe2__;

console.log('--- done ---');
process.exit(0);
