/* V390 敌人生成改为「全局物种池」：同星级从全局该物种所有敌人等概率抽取、每只独立掷骰可重复；
   地图 pool 只用来声明本图会出现哪些物种（丧尸 / 劫掠者），不再作为类型白名单 */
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
assert(pool('hospital',2).join(',')==='acid,bomber,brute,gasbag,licker,witch', 'T1a 医院 2★ 候选为全局 6 种丧尸（补齐肥胖/毒气）');
assert(pool('forest',2).join(',')==='acid,bomber,brute,gasbag,licker,witch', 'T1b 林场 2★ 同为大池（不再缺毒气/腐化医者）');
assert(pool('vault',2).join(',')==='raider_mug,raider_pickpocket,raider_snatcher,raider_thug', 'T1c 废弃金库 2★ = 全局 4 种劫掠者');
assert(pool('camp',3).join(',')==='raider_bigbro,raider_drunk,raider_gunner,raider_medic,raider_shield', 'T1d 野外营地 3★ 含大哥/枪手/医师/装甲兵/酒鬼（V432 机枪手升 4★ 后移出）');
assert(pool('base',2).length===10 && pool('base',2).includes('raider_pickpocket'), 'T1e 军事基地 2★ = 6 丧尸 + 4 劫掠者');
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

console.log('--- done ---');
process.exit(0);
