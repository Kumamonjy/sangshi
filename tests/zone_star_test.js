/* V270 星级区分度：丧尸强度随星级修正（1★-2 / 2★-1 基准 / 3★±0 / 4★+1）+ 通关产出按星级系数折算（探索页/百科/结算同源） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 系数表定义与递增 =====
  const SR = DATA.STAR_REWARD;
  assert(SR && SR[1]===1 && SR[2]===1.2 && SR[3]===1.5 && SR[4]===1.8, 'T1a 星级产出系数表（1/1.2/1.5/1.8）');
  assert(SR[1]<SR[2] && SR[2]<SR[3] && SR[3]<SR[4], 'T1b 系数随星级递增');
  assert(Battle.starMult(1)===1 && Battle.starMult(4)===1.8 && Battle.starMult(undefined)===1 && Battle.starMult(99)===1, 'T1c starMult：未配置星级回退 ×1');

  // ===== T2 产出区间显示折算 =====
  assert(UI.lootRangeStr({gold:[10,20]}).includes('💰 10-20'), 'T2a 不传星级：原值显示（兼容）');
  assert(UI.lootRangeStr({gold:[28,45]}, 4)==='💰 50-81', 'T2b 4★ ×1.8（基地金币 28-45 → 50-81）');
  assert(UI.lootRangeStr({gold:[4,8]}, 2)==='💰 5-10', 'T2c 2★ ×1.2（超市金币 4-8 → 5-10）');
  assert(UI.lootRangeStr({food:[8,14]}, 1)==='🍞 8-14', 'T2d 1★ ×1 原值');

  // ===== T3 通关结算折算 =====
  const r4 = Battle.zoneRewards({ danger:4, main:{gold:[10,10]}, sub:{} });
  assert(r4.gold===18, `T3a 4★ 结算折算（10×1.8=18，实际 ${r4.gold}）`);
  const r0 = Battle.zoneRewards({ main:{gold:[10,10]}, sub:{} });
  assert(r0.gold===10, 'T3b 无 danger 参数：×1（旧测试直接构造兼容）');
  const r2 = Battle.zoneRewards({ danger:2, main:{gold:[10,10],food:[5,5]}, sub:{} });
  assert(r2.gold===12 && r2.food===6, 'T3c 2★ ×1.2 多资源分别折算');

  // ===== T4 丧尸强度星级修正（功能级：1★ vs 4★ 同角色开战对比） =====
  const c = Game.createChar('soldier','探索员',false); c.stamina=999; c.injured=false; c.level=5; g.chars.push(c);
  UI.teamSelected = [c.id];
  await Battle.start(DATA.ZONES.find(z=>z.id==='market'));
  const mktZ = Battle.b.units.find(u=>u.side==='enemy');   // V385：不再假设必出 walker（池内 55% × 4 只仍有缺口），改按实际类型校验成长
  const mktLv = Battle.b.zLevel;
  c.stamina = 999;
  await Battle.start(DATA.ZONES.find(z=>z.id==='base'));
  const baseZ = Battle.b.units.find(u=>u.side==='enemy');
  const baseLv = Battle.b.zLevel;
  assert(mktLv===3, `T4a 1★ 超市丧尸等级 = 平均-1-1 → ${mktLv}`);
  assert(baseLv===5, `T4b 4★ 基地丧尸等级 = 平均-1+1（V332 修正表） → ${baseLv}`);
  const W = DATA.ZOMBIES[mktZ.zombieType].base.maxHp;
  assert(mktZ.maxHp===Math.round(W*(1+0.1*(mktLv-1))), `T4c 超市丧尸（${mktZ.zombieType}）按 Lv${mktLv} 成长（+10%/级）`);
  const bz = DATA.ZOMBIES[baseZ.zombieType].base.maxHp;
  assert(baseZ.maxHp===Math.round(bz*(1+0.1*(baseLv-1))), `T4d 基地丧尸按 Lv${baseLv} 成长（+10%/级）`);

  // ===== T5 探索页显示：强度徽章 + 折算产出 + 系数标注 =====
  UI.openZones();
  const body = elems['zone-list'].innerHTML;
  assert(body.includes('丧尸强度 +1 级') && body.includes('丧尸强度 -1 级'), 'T5a 4★ 显示「+1 级」/ 1★/2★ 显示「-1 级」（V332）');
  assert((body.match(/丧尸强度/g)||[]).length === DATA.ZONES.filter(z=>z.danger!==3).length, 'T5b 3★ 基准图不显示强度徽章（V332）');
  assert(body.includes('星级产出 ×1.8') && body.includes('星级产出 ×1.5') && body.includes('星级产出 ×1.2'), 'T5c 产出系数标注（4★/3★/2★）');
  const baseZone = DATA.ZONES.find(z=>z.id==='base');
  const baseGoldStr = UI.lootRangeStr(baseZone.main, baseZone.danger);
  assert(body.includes(baseGoldStr), `T5d 基地金币显示折算后区间（${baseGoldStr}）`);

  // ===== T6 百科地图表同步折算 =====
  UI.wikiTab = 'map'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  assert(wiki.includes(baseGoldStr), `T6 百科产出列同样显示折算区间（${baseGoldStr}）`);

  // ===== T7 尸潮守城公式不受星级影响（无 zone 星级语境） =====
  const hordeIdx = html.indexOf('startHorde() {');
  const hordeSeg = html.slice(hordeIdx, hordeIdx+2200);
  assert(hordeSeg.includes('- 1);') && !hordeSeg.includes('danger'), 'T7 守城丧尸等级保持「平均-1」原公式');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
