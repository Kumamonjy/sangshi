/* V445 饰品「生命玉佩」：生命上限 +100、每局战斗结束额外恢复 10 生命（按角色展示实际恢复量）
   V446 新增「体力玉佩」：体力上限 +50、战后恢复 5 体力；两枚玉佩改为神庙专属 100% 掉落（随机一件），均不可打造 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const allHtml = () => Object.values(elems).map(e=>e.innerHTML).join('|');

(async () => {
  // ===== T1 定义（两枚玉佩） =====
  const J = DATA.EQUIPS.jade, JS = DATA.EQUIPS.jadeStam;
  assert(J && J.name==='生命玉佩' && J.slot==='acc' && J.icon==='🧿', 'T1a 生命玉佩：饰品槽 / 🧿');
  assert(J.stats.hp===100 && J.battleEndHp===10, 'T1b 生命玉佩：生命 +100 / 回血 +10');
  assert(JS && JS.name==='体力玉佩' && JS.slot==='acc' && JS.icon==='🪬', 'T1c 体力玉佩：饰品槽 / 🪬');
  assert(JS.stats.stamina===50 && JS.battleEndStamina===5, 'T1d 体力玉佩：体力 +50 / 回体 +5');
  assert(!J.skill && !JS.skill, 'T1e 两枚玉佩均无自带技能');

  // ===== T2 神庙专属、不可打造 =====
  assert(!DATA.RECIPES.some(r=>r.id==='jade') && !DATA.RECIPES.some(r=>r.id==='jadeStam'), 'T2a 两枚玉佩均无打造配方（不可打造）');
  assert(DATA.TOP_EQUIPS.includes('jade') && DATA.TOP_EQUIPS.includes('jadeStam'), 'T2b 纳入顶级装备（危险度 ≤2 不掉）');
  assert(DATA.DROP_ONLY.includes('jade') && DATA.DROP_ONLY.includes('jadeStam'), 'T2c 纳入专属掉落（不进通用池）');
  const T = DATA.ZONES.find(z=>z.id==='temple');
  assert(T && JSON.stringify(T.guaranteedEquip)==='["jade","jadeStam"]', 'T2d 仅神庙 guaranteedEquip 声明两枚玉佩');
  assert(DATA.ZONES.filter(z=>(z.guaranteedEquip||[]).length).length===1, 'T2e 其它地图没有必掉配置');

  // ===== T3 属性行 / 对比 =====
  assert(UI.eqStatsStr(J, 0)==='血+100　回血+10', `T3a 生命玉佩属性行（${UI.eqStatsStr(J,0)}）`);
  assert(UI.eqStatsStr(JS, 0)==='体+50　回体+5', `T3b 体力玉佩属性行（${UI.eqStatsStr(JS,0)}）`);
  assert(UI.equipDiff({ id:'jade', lv:0 }, { id:'bracer', lv:0 }).includes('回血+10'), 'T3c 装备对比显示回血+10');
  assert(UI.equipDiff({ id:'jadeStam', lv:0 }, { id:'bracer', lv:0 }).includes('回体+5'), 'T3d 装备对比显示回体+5');

  // ===== T4 面板加成 =====
  const c = Game.createChar('soldier','佩玉者',false); c.level = 20; Game.recalc(c);
  const hp0 = Game.effHp(c), st0 = Game.effSt(c);
  c.equip = c.equip || {}; c.equip.acc = { id:'jade', lv:0 };
  assert(Game.effHp(c)===hp0+100, `T4a 生命上限 +100（${hp0} → ${Game.effHp(c)}）`);
  assert(Game.equipEndHp(c)===10 && Game.equipEndStamina(c)===0, 'T4b 生命玉佩：回血 10 / 无回体');
  c.equip.acc = { id:'jadeStam', lv:0 };
  assert(Game.effSt(c)===st0+50, `T4c 体力上限 +50（${st0} → ${Game.effSt(c)}）`);
  assert(Game.equipEndStamina(c)===5 && Game.equipEndHp(c)===0, 'T4d 体力玉佩：回体 5 / 无回血');
  c.equip.acc = { id:'jade', lv:0 };
  g.chars.push(c);

  // ===== T5 工坊不再出现玉佩 =====
  g.workshopLv = 3;
  UI.craftTab = 'acc'; UI.renderCraftModal();
  const t = allHtml();
  assert(!t.includes('生命玉佩') && !t.includes('体力玉佩'), 'T5a 工坊饰品分类不含两枚玉佩');
  assert(t.includes('护腕') || t.includes('保温杯'), 'T5b 工坊饰品分类仍正常渲染其它饰品');
  UI.closeModal();

  // ===== T6 战后回血：按上限截断，展示实际恢复量 =====
  const c2 = Game.createChar('soldier','满血者',false); c2.level = 20; Game.recalc(c2);
  c2.equip = c2.equip || {}; c2.equip.acc = { id:'jade', lv:0 };
  g.chars.push(c2);
  c.hp = Game.effHp(c) - 200;   // 距上限 200，+10 全额生效
  c2.hp = Game.effHp(c2);       // 满血，回血 0
  Battle.b = { units:[Battle.mkAlly(c,5,5), Battle.mkAlly(c2,5,4), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[2].hp = 0;
  const before = c.hp;
  await Battle.finish('win');
  assert(c.hp===before+10, `T6a 存活者战后 +10 生命（${before} → ${c.hp}）`);
  assert(c2.hp===Game.effHp(c2), 'T6b 满血者不超过上限');
  const m = allHtml();
  assert(m.includes('战后回血') && m.includes(`${c.name} +10❤️`), 'T6c 结算按角色写明「佩玉者 +10❤️」');
  assert(!m.includes(`${c2.name} +`), 'T6d 无实际恢复的角色不列出');

  // ===== T7 体力玉佩参与结算：战后 +5⚡ =====
  const c4 = Game.createChar('soldier','回体者',false); c4.level = 20; Game.recalc(c4);
  c4.equip = c4.equip || {}; c4.equip.acc = { id:'jadeStam', lv:0 };
  g.chars.push(c4);
  Battle.b = { units:[Battle.mkAlly(c4,5,5), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:2, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[1].hp = 0;
  c4.stamina = 50; Battle.b.units[0].stamina = 50;
  await Battle.finish('win');
  // turn 2 → 战后续航扣 6（×3）；体力玉佩再 +5 → 50-6+5 = 49
  assert(c4.stamina===49, `T7a 体力玉佩结算 50 -6 +5 = 49（实际 ${c4.stamina}）`);
  assert(allHtml().includes(`${c4.name} +5⚡`), `T7b 结算写明「${c4.name} +5⚡」`);

  // ===== T8 重伤倒下不享受回血/回体 =====
  const c3 = Game.createChar('soldier','倒下者',false); c3.level = 20; Game.recalc(c3);
  c3.equip = c3.equip || {}; c3.equip.acc = { id:'jade', lv:0 };
  g.chars.push(c3);
  Battle.b = { units:[Battle.mkAlly(c3,5,5), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[0].hp = 0; Battle.b.units[1].hp = 0;
  await Battle.finish('lose');
  assert(c3.injured===true && c3.hp===1 && c3.stamina===0, 'T8a 重伤者仍为 1 血 / 0 体力');
  assert(!allHtml().includes(`${c3.name} +10❤️`), 'T8b 重伤者不出现在战后回血列表');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
