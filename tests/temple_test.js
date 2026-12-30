/* V446 新增 3★ 地图「神庙」：纯丧尸（2★×3~5 / 3★×3 / 4★×1），通关 100% 掉生命玉佩或体力玉佩之一（随机） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const zone = id => DATA.ZONES.find(z=>z.id===id);

(async () => {
  // ===== T1 区域配置 =====
  const T = zone('temple');
  assert(T && T.name==='神庙' && T.icon==='🛕' && T.danger===3, 'T1a 神庙为 3★ 地图（🛕）');
  assert(JSON.stringify(T.count)==='[7,8]', 'T1b 敌人总数 7-8');
  assert(JSON.stringify(T.starMix[2])==='[3,4]' && JSON.stringify(T.starMix[3])==='[3,3]' && JSON.stringify(T.starMix[4])==='[1,1]',
    'T1c 星级配额 2★×3~4 / 3★×3 / 4★×1（V494）');
  assert(!T.boss && !T.bonusPool, 'T1d 无首领 / 无彩蛋池');
  assert(JSON.stringify(T.guaranteedEquip)==='["jade","jadeStam"]', 'T1e 通关必掉两枚玉佩之一');

  // ===== T2 双资源（药物 + 木材）=====
  assert(JSON.stringify(T.main.med)==='[4,7]' && JSON.stringify(T.sub.wood)==='[10,14]', 'T2a 主要产出药物 4-7 / 次要产出木材 10-14');
  let medOk = 0, woodOk = 0, both = 0;
  for (let i=0;i<300;i++){
    const r = Battle.zoneRewards(T);
    if (r.med>=6 && r.med<=11) medOk++;
    if (r.wood>=15 && r.wood<=21) woodOk++;
    if (r.med>=6 && r.wood>=15) both++;
  }
  assert(medOk===300 && woodOk===300 && both===300, `T2b ×1.5 实发药物 6-11、木材 15-21 且每局同时产出（${medOk}/${woodOk}/${both}）`);

  // ===== T3 敌人全为丧尸，4★ 只能是腐蚀喷吐者 =====
  [2,3,4].forEach(st=>{
    const pool = Battle.zoneStarPool(T, st);
    assert(pool.length>0 && pool.every(k=>DATA.ZOMBIES[k].species==='zombie'), `T3 星级${st} 候选全为丧尸（${pool.join(',')}）`);
  });
  assert(Battle.zoneStarPool(T, 4).join()==='acidspitter', `T3b 4★ 只有腐蚀喷吐者（${Battle.zoneStarPool(T,4).join(',')}）`);

  // ===== T4 地形配方：毒气桶 8 / 油桶 2 / 其余自定 =====
  assert(JSON.stringify(T.terrain)==='{"ruin":14,"rubble":10,"water":4,"crate":5,"barrel":2,"toxic":8}',
    'T4a 地形配方 ruin14/rubble10/water4/crate5/barrel2/toxic8');
  assert(T.terrain.toxic===8 && T.terrain.barrel===2, 'T4b 毒气桶 8 个 / 油桶 2 个');

  // ===== T5 实战生成：数量、星级、物种、地形 =====
  const c = Game.createChar('soldier','拜神者',false); c.level = 10; Game.recalc(c); g.chars.push(c);
  let total = 0;
  for (let n=0;n<8;n++){
    UI.teamSelected = [c.id];
    await Battle.start(T);
    const foes = Battle.b.units.filter(u=>u.side==='enemy');
    const by = st => foes.filter(u=>DATA.ZOMBIES[u.zombieType].star===st).length;
    assert(foes.length>=7 && foes.length<=9, `T5a 第${n+1}场敌人数 ${foes.length}（7-9）`);
    assert(by(2)>=3 && by(2)<=5 && by(3)===3 && by(4)===1,
      `T5b 第${n+1}场 2★${by(2)}（3~5）/ 3★${by(3)}（=3）/ 4★${by(4)}（=1）`);
    assert(foes.every(u=>DATA.ZOMBIES[u.zombieType].species==='zombie'), `T5c 第${n+1}场全部为丧尸（${foes.map(u=>u.zombieType).join(',')}）`);
    assert(foes.filter(u=>DATA.ZOMBIES[u.zombieType].star===4).every(u=>u.zombieType==='acidspitter'), 'T5d 4★ 均为腐蚀喷吐者');
    assert(!foes.some(u=>DATA.ZOMBIES[u.zombieType].boss), 'T5e 不出现首领级敌人');
    if (n===0){
      const cnt = t => Battle.b.terrain.flat().filter(x=>x===t).length;
      assert(cnt('toxic')===8 && cnt('barrel')===2 && cnt('ruin')===14 && cnt('rubble')===10 && cnt('water')===4 && cnt('crate')===5,
        `T5f 地形 toxic8/barrel2/ruin14/rubble10/water4/crate5（${cnt('toxic')}/${cnt('barrel')}/${cnt('ruin')}/${cnt('rubble')}/${cnt('water')}/${cnt('crate')}）`);
      assert(cnt('pcrate')===1, `T5g 精品物资箱仍为全图 1 处（${cnt('pcrate')}）`);
    }
    total += foes.length;
  }
  assert(total>=56, `T5h 8 场共生成 ${total} 只敌人`);

  // ===== T6 掉落采样：必掉、只有两枚玉佩、各约一半 =====
  let tot = 0, j = 0, js = 0, other = 0;
  for (let i=0;i<4000;i++){
    const d = Battle.rollDropEquip('temple');
    tot++;
    if (!d) continue;
    if (d.id==='jade') j++;
    else if (d.id==='jadeStam') js++;
    else other++;
  }
  assert(tot===4000 && other===0, `T6a 神庙每局必掉装备且只有玉佩（其它 ${other}）`);
  assert(j+js===4000, 'T6b 4000 次全部命中玉佩');
  const r = j/(j+js);
  assert(r>0.42 && r<0.58, `T6c 生命玉佩 ${(r*100).toFixed(1)}% / 体力玉佩 ${(100-r*100).toFixed(1)}% ≈ 各半`);

  // ===== T7 其它地图不掉玉佩 =====
  let leak = 0;
  DATA.ZONES.filter(z=>z.id!=='temple').forEach(z=>{
    for (let i=0;i<300;i++){
      const d = Battle.rollDropEquip(z.id);
      if (d && (d.id==='jade' || d.id==='jadeStam')) leak++;
    }
  });
  assert(leak===0, `T7 其它 10 张地图 3000 次采样不掉玉佩（实际 ${leak}）`);

  // ===== T8 探索页 / 百科自动收录 =====
  elems['zone-list'] = mkEl();
  UI.openZones();
  const zl = elems['zone-list'].innerHTML;
  assert(zl.includes('神庙') && zl.includes('💊 6-11') && zl.includes('🪵 15-21'), 'T8a 探索页神庙卡片：药物 6-11 / 木材 15-21');
  assert(zl.includes('2⭐×3~4') && zl.includes('3⭐×3') && zl.includes('4⭐×1'), 'T8b 探索页星级配额 2⭐3~4 / 3⭐3 / 4⭐1（V494）');
  UI.wikiTab = 'map'; UI.openWiki();
  const wm = elems['wiki-content'].innerHTML;
  assert(wm.includes('（12 张）') && wm.includes('🛕 神庙') && wm.includes('🍜 美食城'), 'T8c 百科地图页收录神庙与美食城，总数 12 张');
  assert(wm.includes('100%') && wm.includes('生命玉佩') && wm.includes('体力玉佩'), 'T8d 百科标注 100% 必掉两枚玉佩之一');
  assert(wm.includes('神庙 通关 <b>100%</b> 必掉生命玉佩 / 体力玉佩（随机一件）'), 'T8e 地图页专属掉落说明由 DATA 生成（含神庙）');
  assert(wm.includes('赌场 掉装备时 <b>30%</b> 为左轮手枪'), 'T8f 地图页专属掉落说明含赌场左轮 30%');
  assert(wm.includes('搜索发现 / 开箱专属') && wm.includes('搜索 <b>15%</b> 得绷带') && wm.includes('搜索 <b>5%</b> 得铁锹'),
    'T8g 地图页按 DATA 列出各图搜索发现 / 开箱专属');
  UI.wikiTab = 'equip'; UI.openWiki();
  const we = elems['wiki-content'].innerHTML;
  assert(we.includes('🛕 神庙 100% 必掉'), 'T8h 装备图鉴获取途径写明「神庙 100% 必掉」');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
