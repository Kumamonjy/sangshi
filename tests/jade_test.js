/* V445 饰品「生命玉佩」：生命上限 +100、每局战斗结束额外恢复 10 生命（按角色展示实际恢复量） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const allHtml = () => Object.values(elems).map(e=>e.innerHTML).join('|');

(async () => {
  // ===== T1 定义与配方 =====
  const J = DATA.EQUIPS.jade;
  assert(J && J.name==='生命玉佩' && J.slot==='acc' && J.icon==='🧿', 'T1a 饰品槽定义');
  assert(J.stats.hp===100 && J.battleEndHp===10, 'T1b 生命 +100 / 回血 +10');
  const R = DATA.RECIPES.find(r=>r.id==='jade');
  assert(R && R.cost.gold===65 && R.cost.fabric===18 && R.cost.metal===6 && R.stamina===15, 'T1c 工坊配方 65💰+18🧵+6⚙️ / 15⚡');
  assert(DATA.TOP_EQUIPS.includes('jade'), 'T1d 纳入顶级装备（危险度 ≤2 不掉）');
  assert(UI.eqStatsStr(J, 0)==='血+100　回血+10', `T1e 属性行含回血+10（${UI.eqStatsStr(J,0)}）`);
  assert(UI.equipDiff({ id:'jade', lv:0 }, { id:'bracer', lv:0 }).includes('回血+10'), 'T1f 装备对比显示回血+10');

  // ===== T2 面板加成 =====
  const c = Game.createChar('soldier','佩玉者',false); c.level = 20; Game.recalc(c);
  const hp0 = Game.effHp(c);
  c.equip = c.equip || {}; c.equip.acc = { id:'jade', lv:0 };
  assert(Game.effHp(c)===hp0+100, `T2a 生命上限 +100（${hp0} → ${Game.effHp(c)}）`);
  assert(Game.equipEndHp(c)===10, 'T2b equipEndHp 累加为 10');
  g.chars.push(c);

  // ===== T3 工坊可打造 =====
  g.workshopLv = 3;
  UI.craftTab = 'acc'; UI.renderCraftModal();
  const t = allHtml();
  assert(t.includes('生命玉佩') && t.includes('回血+10'), 'T3 工坊饰品分类出现生命玉佩且标注回血+10');

  // ===== T4 战后回血：按上限截断，展示实际恢复量 =====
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
  assert(c.hp===before+10, `T4a 存活者战后 +10 生命（${before} → ${c.hp}）`);
  assert(c2.hp===Game.effHp(c2), 'T4b 满血者不超过上限');
  const m = allHtml();
  assert(m.includes('战后回血') && m.includes(`${c.name} +10❤️`), 'T4c 结算按角色写明「佩玉者 +10❤️」');
  assert(!m.includes(`${c2.name} +`), 'T4d 无实际恢复的角色不列出');

  // ===== T5 重伤倒下不享受回血 =====
  const c3 = Game.createChar('soldier','倒下者',false); c3.level = 20; Game.recalc(c3);
  c3.equip = c3.equip || {}; c3.equip.acc = { id:'jade', lv:0 };
  g.chars.push(c3);
  Battle.b = { units:[Battle.mkAlly(c3,5,5), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[0].hp = 0; Battle.b.units[1].hp = 0;
  await Battle.finish('lose');
  assert(c3.injured===true && c3.hp===1 && c3.stamina===0, 'T5a 重伤者仍为 1 血 / 0 体力');
  assert(!allHtml().includes(`${c3.name} +10❤️`), 'T5b 重伤者不出现在战后回血列表');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
