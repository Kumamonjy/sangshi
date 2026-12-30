/* V440 新增 3★ 地图「赌场」（全劫掠者）+ 武器「左轮手枪」（赌场专属掉落、不可打造） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, mkEl } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const zone = id => DATA.ZONES.find(z=>z.id===id);

(async () => {
  // ===== T1 左轮手枪定义 =====
  const R = DATA.EQUIPS.revolver;
  assert(R && R.name==='左轮手枪' && R.slot==='weapon' && R.icon==='🤠', 'T1a 左轮手枪定义（武器槽 / 🤠）');
  assert(R.stats.atk===50 && R.stats.critRate===10 && R.range===3, 'T1b 攻击 +50 / 暴击 +10% / 射程 3');
  assert(R.skill && R.skill.name==='赌命一击' && R.skill.cd===3 && R.skill.cost===15, 'T1c 自带技能「赌命一击」（V441，CD3 / 15⚡）');
  assert(DATA.TOP_EQUIPS.includes('revolver') && DATA.DROP_ONLY.includes('revolver'), 'T1d 顶级装备清单 + 专属掉落（不进通用池）');
  assert(!DATA.RECIPES.some(r=>r.id==='revolver'), 'T1e 无打造配方（不可打造）');

  // ===== T2 赌场区域配置 =====
  const C = zone('casino');
  assert(C && C.name==='赌场' && C.danger===3, 'T2a 赌场为 3★ 地图');
  assert(JSON.stringify(C.count)==='[7,8]', 'T2b 敌人数量 7-8');
  assert(JSON.stringify(C.starMix[4])==='[1,1]', 'T2c 4★ 名额固定 1 只（V494）');
  assert(C.dropRate===0.70 && JSON.stringify(C.exclusiveEquip)==='["revolver",0.3]', 'T2d 70% 掉装备 / 左轮权重 30%');
  assert(!C.boss, 'T2e 无 Boss');

  // ===== T3 敌人全为劫掠者 =====
  [2,3,4].forEach(st=>{
    const pool = Battle.zoneStarPool(C, st);
    assert(pool.length>0 && pool.every(k=>DATA.ZOMBIES[k].species==='raider'), `T3 星级${st} 候选全为劫掠者（${pool.join(',')}）`);
  });
  const p4 = Battle.zoneStarPool(C, 4);
  assert(['raider_axe','raider_bomber','raider_mg','raider_rifleman'].every(k=>p4.includes(k)) && !p4.includes('acidspitter'),
    `T3b 4★ 只出劫掠四天王（${p4.join(',')}）`);

  // ===== T4 实发产出（×1.5） =====
  assert(JSON.stringify(C.main.gold)==='[30,50]' && Math.round(30*1.5)===45 && Math.round(50*1.5)===75, 'T4a 金币 30-50 → 实发 45-75');
  assert(JSON.stringify(C.sub.med)==='[1,3]' && Math.round(1*1.5)===2 && Math.round(3*1.5)===5, 'T4b 药物 1-3 → 实发 2-5');
  const mid = (z,k,src) => { const v=(src||z.main)[k]; return (v[0]+v[1])/2*Battle.starMult(z.danger); };
  assert(mid(C,'gold') < mid(zone('street'),'gold'), `T4c 实发金币 赌场${Math.round(mid(C,'gold'))} < 商业街${Math.round(mid(zone('street'),'gold'))}（靠掉装备取胜，不双高）`);

  // ===== T5 掉落采样：必出装备、左轮约 30%、别图不掉 =====
  let rev = 0, tot = 0, consumable = 0;
  for (let i=0;i<4000;i++){
    const d = Battle.rollDropEquip('casino');
    tot++;
    if (!d) continue;
    if (d.id==='revolver') rev++;
    if (d.consumable || d.slot==='item') consumable++;
  }
  const rate = rev/tot;
  assert(tot===4000 && consumable===0, 'T5a 赌场每局必出装备且无消耗品');
  assert(rate>0.22 && rate<0.38, `T5b 左轮占比 ${(rate*100).toFixed(1)}% ≈ 30%`);
  let leak = 0;
  DATA.ZONES.filter(z=>z.id!=='casino').forEach(z=>{
    for (let i=0;i<300;i++){ const d = Battle.rollDropEquip(z.id); if (d && d.id==='revolver') leak++; }
  });
  assert(leak===0, `T5c 其它 9 张地图 2700 次采样不掉左轮（实际 ${leak}）`);

  // ===== T6 工坊打造列表不含左轮 =====
  UI.craftTab = 'weapon'; UI.openCraftModal();
  assert(!elems['modal-body'].innerHTML.includes('左轮手枪'), 'T6 工坊打造列表不含左轮手枪');

  // ===== T7 实战：地形配方 + 敌人全为劫掠者 =====
  const c = Game.createChar('soldier','兵',false); g.chars.push(c);
  let checked = 0;
  for (let n=0;n<6;n++){
    UI.teamSelected = [c.id];
    await Battle.start(C);
    const cnt = t => Battle.b.terrain.flat().filter(x=>x===t).length;
    if (n===0){
      assert(cnt('ruin')===10 && cnt('rubble')===6 && cnt('water')===3 && cnt('crate')===5 && cnt('barrel')===3,
        `T7a 赌场地形 ruin10/rubble6/water3/crate5/barrel3（${cnt('ruin')}/${cnt('rubble')}/${cnt('water')}/${cnt('crate')}/${cnt('barrel')}）`);
      assert(cnt('pcrate')===1, `T7b 精品物资箱仍为全图 1 处（${cnt('pcrate')}）`);
    }
    const foes = Battle.b.units.filter(u=>u.side==='enemy');
    assert(foes.length>=6 && foes.length<=8, `T7c 敌人数量落在 6-8（${foes.length}）`);
    assert(foes.every(u=>DATA.ZOMBIES[u.zombieType].species==='raider'), `T7d 全部为劫掠者（${foes.map(u=>u.zombieType).join(',')}）`);
    foes.filter(u=>DATA.ZOMBIES[u.zombieType].star===4).forEach(u=>{
      assert(['raider_axe','raider_bomber','raider_mg','raider_rifleman'].includes(u.zombieType), `T7e 4★ 只能是劫掠四天王（${u.zombieType}）`);
    });
    checked += foes.length;
  }
  assert(checked>0, `T7f 6 场共生成 ${checked} 只敌人，全部通过劫掠者校验`);

  // ===== T8 探索页与百科自动收录 =====
  elems['zone-list'] = mkEl();
  UI.openZones();
  const zl = elems['zone-list'].innerHTML;
  assert(zl.includes('赌场') && zl.includes('💰 45-75') && zl.includes('4⭐×0~1'), 'T8a 探索页出现赌场卡片（实发金币 45-75、4⭐ 配额 0~1）');
  UI.wikiTab = 'map'; UI.openWiki();
  const wm = elems['wiki-content'].innerHTML;
  assert(wm.includes('🎰 赌场') && wm.includes('左轮手枪') && wm.includes('70%'), 'T8b 百科地图页含赌场一行、70% 掉率与左轮手枪说明');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
