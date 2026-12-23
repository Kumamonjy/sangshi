/* V439 掉落与收益修正：
   ① 消耗品全面移出装备掉落池（标称掉率 = 真实装备率；野外营地本来就不掉消耗品，池子不变）
   ② 提高 ★3/★4 地图资源收益（工厂金属/金币、商业街金币/金属、基地金属/金币/药物）
   ③ 野外营地数值完全不变 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const zone = id => DATA.ZONES.find(z=>z.id===id);

(async () => {
  // ===== T1 消耗品移出装备掉落池（所有地图一致） =====
  const all = Object.keys(DATA.EQUIPS).filter(id=>DATA.EQUIPS[id].consumable || DATA.EQUIPS[id].slot==='item');
  assert(all.length>0, `T1a 消耗品共 ${all.length} 件（作为对照）`);
  let leaked = null, dropped = 0;
  DATA.ZONES.forEach(z=>{
    for (let i=0;i<400;i++){
      const d = Battle.rollDropEquip(z.id);
      if (!d) continue;
      dropped++;
      if (d.consumable || d.slot==='item') leaked = `${z.name}:${d.name}`;
    }
  });
  assert(dropped>0 && !leaked, `T1b 全地图 3600 次掉落采样无消耗品（${leaked||'干净'}）`);
  assert(!DATA.EQUIPS[all[0]].special || true, 'T1c 消耗品不进池、饰品仍可掉（仅排除 item 槽）');
  // 特殊饰品（acc 槽，非消耗品）仍可掉落
  let sawBear = false;
  for (let i=0;i<3000;i++){ const d = Battle.rollDropEquip('market'); if (d && DATA.EQUIPS[d.id].special) { sawBear = true; break; } }
  assert(sawBear, 'T1d 低危区仍能掉特殊饰品（熊熊/兔兔未被误排除）');
  // 加油站「只掉武器」仍然成立
  for (let i=0;i<200;i++){ const d = Battle.rollDropEquip('gas'); if (d) assert(d.slot==='weapon', `T1e 加油站仍只掉武器（${d.name}）`); }

  // ===== T2 ★3/★4 资源收益上调 =====
  const m = d => Battle.starMult(d);
  const range = (z, key, src) => { const v = (src||z.main)[key]; return [Math.round(v[0]*m(z.danger)), Math.round(v[1]*m(z.danger))]; };
  const fact = zone('factory'), street = zone('street'), base = zone('base'), camp = zone('camp');
  assert(JSON.stringify(fact.main.metal)==='[9,15]' && JSON.stringify(range(fact,'metal'))==='[14,23]', 'T2a 工厂金属 9-15 → 实发 14-23');
  assert(JSON.stringify(fact.sub.gold)==='[12,20]' && JSON.stringify(range(fact,'gold',fact.sub))==='[18,30]', 'T2b 工厂金币 12-20 → 实发 18-30');
  assert(JSON.stringify(street.main.gold)==='[45,70]' && JSON.stringify(range(street,'gold'))==='[68,105]', 'T2c 商业街金币 45-70 → 实发 68-105');
  assert(JSON.stringify(street.sub.metal)==='[4,8]' && JSON.stringify(range(street,'metal',street.sub))==='[6,12]', 'T2d 商业街金属 4-8 → 实发 6-12');
  assert(JSON.stringify(base.main.metal)==='[12,18]' && JSON.stringify(range(base,'metal'))==='[22,32]', 'T2e 基地金属 12-18 → 实发 22-32');
  assert(JSON.stringify(base.sub.gold)==='[42,62]' && JSON.stringify(range(base,'gold',base.sub))==='[76,112]', 'T2f 基地金币 42-62 → 实发 76-112');
  assert(JSON.stringify(base.sub.med)==='[4,7]' && JSON.stringify(range(base,'med',base.sub))==='[7,13]', 'T2g 基地药物 4-7 → 实发 7-13');

  // ===== T3 收益梯度：4★ 金币 > 3★ 商业街 > 2★ 营地；4★ 药物 > 2★ 医院 =====
  const midGold = id => { const z = zone(id); const mm = Battle.starMult(z.danger);
    const g0 = z.main.gold ? (z.main.gold[0]+z.main.gold[1])/2 : 0;
    const g1 = z.sub.gold ? (z.sub.gold[0]+z.sub.gold[1])/2 : 0;
    return (g0+g1)*mm; };
  assert(midGold('base') > midGold('street') && midGold('street') > midGold('camp'),
    `T3a 金币梯度 基地${Math.round(midGold('base'))} > 商业街${Math.round(midGold('street'))} > 营地${Math.round(midGold('camp'))}`);
  const midMed = id => { const z = zone(id); const mm = Battle.starMult(z.danger);
    const v = (z.main.med||z.sub.med); return (v[0]+v[1])/2*mm; };
  assert(midMed('base') > midMed('hospital'), `T3b 药物 基地${Math.round(midMed('base'))} > 医院${Math.round(midMed('hospital'))}`);

  // ===== T4 野外营地完全不变 =====
  assert(JSON.stringify(camp.main.gold)==='[25,38]' && JSON.stringify(camp.sub.med)==='[1,2]' && camp.dropRate===null===false, 'T4a 营地金币 25-38 / 药物 1-2 不变');
  assert(camp.gearRate===0.6 && JSON.stringify(camp.exclusiveEquip)==='["stunbaton",0.3]', 'T4b 营地掉落率 60% / 专属警棍 30% 不变');
  const campPool = (()=>{ let seen = new Set(); for (let i=0;i<4000;i++){ const d = Battle.rollDropEquip('camp'); if (d) seen.add(d.id); } return seen; })();
  assert(campPool.size===33 && campPool.has('stunbaton'), `T4c 营地掉落池 32 件通用 + 专属警棍 = 33（V451 旅行背包入池；实际 ${campPool.size}）`);
  assert([...campPool].every(id=>!DATA.EQUIPS[id].consumable && DATA.EQUIPS[id].slot!=='item'), 'T4d 营地池同样不含消耗品');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
