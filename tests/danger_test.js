/* V487 危险模式：首次通关解锁，词条率 +50pp、通关资源 ×1.3、装备必掉（其余掉落口径不变） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const Z = id => DATA.ZONES.find(z=>z.id===id);
const near = (a,b) => Math.abs(a-b) < 1e-9;

(async () => {
  // ===== T1 配置 =====
  assert(DATA.DANGER && DATA.DANGER.affixBonus===0.5 && DATA.DANGER.rewardMul===1.3, 'T1 危险模式配置：词条 +0.5 / 资源 ×1.3');

  // ===== T2 词条率：+50 个百分点、封顶 100% =====
  Battle.AFFIX_RATE = null;   // helper 默认关闭词条，这里还原为按地图星级取值
  assert(near(Battle.affixRate(Z('market')), 0.10), 'T2a 超市 1★ 标准 10%');
  assert(near(Battle.affixRate(Z('market'), true), 0.60), 'T2b 超市 1★ 危险 10%→60%');
  assert(near(Battle.affixRate(Z('street')), 0.15) && near(Battle.affixRate(Z('street'), true), 0.65), 'T2c 商业街 3★ 15%→65%');
  assert(near(Battle.affixRate(Z('base')), 0.20) && near(Battle.affixRate(Z('base'), true), 0.70), 'T2d 军事基地 4★ 20%→70%');
  Battle.AFFIX_RATE = 0.8;
  assert(near(Battle.affixRate(Z('street'), true), 1), 'T2e 超过 100% 时封顶');
  Battle.AFFIX_RATE = 0;
  assert(near(Battle.affixRate(Z('street'), true), 0.5), 'T2f 测试覆盖概率仍参与叠加');
  Battle.AFFIX_RATE = null;

  // ===== T3 通关资源 ×1.3（主/次同源，标准模式不受影响） =====
  const fake = { danger:3, main:{gold:[10,10]}, sub:{food:[2,2]} };
  const r1 = Battle.zoneRewards(fake), r2 = Battle.zoneRewards(fake, true);
  assert(r1.gold===15 && r2.gold===20, `T3a 金币 15 → ${r2.gold}（10×1.5×1.3）`);
  assert(r1.food===3 && r2.food===4, `T3b 食物 3 → ${r2.food}`);
  const merg = Battle.zoneRewards({ danger:1, main:{gold:[1,1]}, sub:{gold:[2,2]} }, true);
  assert(merg.gold===4, 'T3c 危险模式仍按主次同名合并（1×1.3+2×1.3≈4）');

  // ===== T4 装备必掉：跳过掉落率判定，池与专属权重不变 =====
  let none = 0;
  for (let i=0;i<300;i++) if (!Battle.rollDropEquip(Z('market'))) none++;
  assert(none>150, `T4a 超市标准模式 300 次仍有大量空手（${none}）`);
  assert(!Array.from({length:300},()=>Battle.rollDropEquip(Z('market'), true)).some(x=>!x), 'T4b 超市危险模式 300 次必掉');
  assert(!Array.from({length:200},()=>Battle.rollDropEquip(Z('camp'), true)).some(x=>!x), 'T4c 营地 60% → 危险模式必掉');
  const eqs = Array.from({length:400},()=>Battle.rollDropEquip(Z('street'), true));
  const cs = eqs.filter(e=>e.id==='crystalshoes').length;
  assert(cs>120 && cs<240, `T4d 商业街危险模式仍约半数水晶鞋（${cs}/400，权重未变）`);
  const jade = Battle.rollDropEquip(Z('temple'), true);
  assert(jade && (jade.id==='jade'||jade.id==='jadeStam'), 'T4e 神庙必掉专属保持不变');

  // ===== T5 开战：标记、词条率注入、顶栏提示 =====
  const c1 = Game.createChar('soldier','兵',false); g.chars.push(c1);
  UI.teamSelected = [c1.id];
  const seen = [];
  const origRoll = Battle.rollAffix;
  Battle.rollAffix = function(u, f, rate){ seen.push(rate); return origRoll.call(Battle, u, f, rate); };
  await Battle.start(Z('street'), { danger:true });
  Battle.rollAffix = origRoll;
  assert(Battle.b.dangerMode===true && seen.length>0 && seen.every(r=>near(r,0.65)), `T5a 危险开战词条率注入 ${seen.length} 只`);
  assert(!html.includes('b-danger') && !html.includes('⚠️ 危险</span>'), 'T5b 战斗顶栏不再有危险模式提示（V500）');
  c1.stamina = 100;
  await Battle.start(Z('street'));
  assert(Battle.b.dangerMode===false && !elems['b-danger'], 'T5c 标准开战无危险标记');

  // ===== T6 解锁与开关：首次通关后才可选，开关不落存档 =====
  g.zoneClears = {};
  UI.openTeam('market');
  assert(elems['team-danger'].innerHTML.includes('首次通关后解锁') && !elems['team-danger'].innerHTML.includes('onclick="UI.toggleDanger()"'), 'T6a 未通关时锁定');
  UI.toast = ()=>{};
  UI.toggleDanger();
  assert(UI.dangerMode===false, 'T6b 锁定状态无法开启');
  g.zoneClears.market = 1;
  UI.openTeam('market');
  assert(elems['team-danger'].innerHTML.includes('开启') && elems['team-danger'].innerHTML.includes('60%'), 'T6c 通关后解锁并显示危险词条率');
  UI.toggleDanger();
  assert(UI.dangerMode===true && elems['team-danger'].innerHTML.includes('已开启'), 'T6d 开启后按钮与标题同步');
  UI.openTeam('market');
  assert(UI.dangerMode===false, 'T6e 重新进入出战页自动关闭（不记忆）');
  assert(!('dangerMode' in g), 'T6f 游戏状态不写入危险开关');

  // ===== T7 源码锚点：结算与掉落使用战斗标记 =====
  assert(html.includes('Battle.zoneRewards(Battle.zoneDef(b.zone), b.dangerMode)')
    && html.includes('Battle.rollDropEquip(b.zone, b.dangerMode)'), 'T7a 结算读取 b.dangerMode');
  assert(html.includes('（⚠️ 危险模式 +30%）') && html.includes('⚠️ 危险模式：变异词条率 +50% ｜ 通关资源 +30% ｜ 装备必掉'), 'T7b 结算面板标注危险加成');
  assert(!html.includes('startHorde(zone'), 'T7c 尸潮不接入危险模式');

  console.log('--- done ---');
  process.exit(0);
})();
