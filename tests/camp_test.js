/* V187 新探险地图「野外营地」（⛺ d2）：敌人全为劫掠者、金币同级最丰、V409 起 60% 掉非消耗品装备（d≤2 分层自动排除高阶武器） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 地图定义 =====
  const camp = DATA.ZONES.find(z=>z.id==='camp');
  assert(camp && camp.name==='野外营地' && camp.danger===2 && camp.boss===false && !camp.bossType, 'T1a 野外营地：2 星难度 / 无 Boss（V319 取消匪首）');
  assert(camp.gearDrop===true && camp.gearRate===0.6 && camp.noConsumable===true, 'T1b gearDrop+gearRate：60% 概率掉非消耗品装备（V409）');

  // ===== T2 敌人构成：只声明「星级 + 劫掠者大类 + 数量」，类型从全局同星劫掠者里抽 =====
  const RAIDER_TYPES = ['raider_mug','raider_thug','raider_snatcher','raider_drunk','raider_gunner','raider_medic','raider_shield','raider_pickpocket','raider_boss','raider_bigbro','raider_grunt'];
  assert(JSON.stringify(camp.species)==='["raider"]' && !camp.pool, 'T2a 只声明物种大类 raider（V461 移除按类型加权的地图池）');
  const pool2 = Battle.zoneStarPool(camp, 2), pool3 = Battle.zoneStarPool(camp, 3);
  assert(pool2.every(k=>RAIDER_TYPES.includes(k)) && pool3.every(k=>RAIDER_TYPES.includes(k)), 'T2b 各星级候选全为劫掠者');
  assert(pool2.length===4 && pool3.length===5, `T2c 2★ 4 种 / 3★ 5 种劫掠者全部等概率可刷（实际 ${pool2.length}/${pool3.length}）`);
  UI.teamSelected = g.chars.slice(0,3).map(c=>c.id);   // 出战 3 人（start 需要 teamSelected）
  const enemyTypes = new Set();
  Battle.start(camp);
  Battle.b.units.filter(u=>u.side==='enemy').forEach(u=>enemyTypes.add(u.zombieType));
  assert([...enemyTypes].every(t=>RAIDER_TYPES.includes(t)) && !enemyTypes.has('raider_boss'), 'T2c 生成的敌人全为劫掠者（V319 不再出现匪首）');

  // ===== T3 产出曲线：金币厚、其他薄 =====
  const gas = DATA.ZONES.find(z=>z.id==='gas');
  assert(camp.main.gold[0]===25 && camp.main.gold[1]===38, 'T3a 主产出金币 25-38（V292 上调，匹配 BOSS 图定位）');
  assert(camp.main.gold[0] > gas.main.gold[1], 'T3b 金币下限高于加油站上限（同级图更丰厚）');
  const subs = Object.values(camp.sub);
  assert(subs.every(r=>r[1]<=3), 'T3c 副产出区间均 ≤3（其他资源偏少）');
  assert(camp.sub.med && camp.sub.med[0]===1, 'T3d 含少量药品');

  // ===== T4 60% 掉装备（V409：40%→60%，且排除消耗品；专属加权 30% 出电击警棍） =====
  const TOP = DATA.TOP_EQUIPS;
  const drops = Array.from({length:400}, ()=>Battle.rollDropEquip(camp)).filter(Boolean);
  const hitCnt = Array.from({length:400}, ()=>Battle.rollDropEquip(camp) ? 1 : 0).reduce((a,b)=>a+b,0);
  assert(hitCnt>=195 && hitCnt<=285, `T4a 营地掉落概率 60%（400 次命中 ${hitCnt}，期望≈240）`);
  const baton = drops.filter(d=>d.id==='stunbaton').length;
  const otherTOP = drops.filter(d=>TOP.includes(d.id) && d.id!=='stunbaton').length;
  assert(otherTOP===0, 'T4b 除警棍外不掉其他高阶装备（手枪/消防斧/长矛/木弓/铁锹/复合弓）');
  assert(baton>=40 && baton<=115, `T4c 营地专属加权：掉装备时约 30% 为电击警棍（命中 ${baton}，期望≈${Math.round(hitCnt*0.3)}）`);
  const cons = drops.filter(d=>d.consumable || d.slot==='item');
  assert(cons.length===0, `T4d 只会掉装备，不掉消耗品（异常：${cons.map(d=>d.name).join('、')||'无'}）`);

  // ===== T5 胜利结算实际掉一件入包（stub Math.random 强制命中 40% 检定） =====
  const bagCnt0 = (g.bagInst||[]).length;
  Battle.b.units.filter(u=>u.side==='enemy').forEach(u=>{ u.hp=0; u.dead=true; });
  const _mr = Math.random; Math.random = ()=>0.01;
  Battle.finish('win');
  Math.random = _mr;
  assert((g.bagInst||[]).length===bagCnt0+1, 'T5 胜利结算背包恰好 +1 件装备');

  // ===== T6 普通图不受影响 =====
  const hospital = DATA.ZONES.find(z=>z.id==='hospital');
  assert(!hospital.gearDrop, 'T6a 普通图无必掉标记');
  let dropCnt = 0;
  for (let i=0;i<300;i++) if (Battle.rollDropEquip('hospital')) dropCnt++;
  assert(dropCnt<90 && dropCnt>10, `T6b 普通图掉落仍受 20% 概率控制（300 次中 ${dropCnt} 次）`);

  // ===== T7 wiki 收录 =====
  UI.wikiTab='map'; UI.openWiki();
  const wh = elems['wiki-content'].innerHTML;
  assert(wh.includes('野外营地') && wh.includes('⛺'), 'T7a 百科地图页收录野外营地');
  assert(wh.includes('60%</b> 非消耗品装备'), 'T7b 地图说明含 60% 非消耗品掉落提示（V409/V449 统一格式）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
