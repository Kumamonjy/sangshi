/* V481 特殊饰品猫猫：体力上限 +25 / 每局战斗结束额外恢复 5 体力（精品物资箱 10% 池，与熊熊兔兔并列） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 定义 =====
  const C = DATA.EQUIPS.cat;
  assert(C && C.name==='猫猫' && C.slot==='acc' && C.icon==='🐱' && C.special===true, 'T1a 猫猫=特殊饰品（acc / 🐱）');
  assert(C.stats && C.stats.stamina===25 && !C.stats.def && !C.stats.critRate, 'T1b 只有体力上限 +25（无其它属性）');
  assert(C.battleEndStamina===5, 'T1c 战后额外恢复 5 体力（走通用 battleEndStamina）');
  assert(/体力值上限 \+25/.test(C.desc) && /恢复 5 体力/.test(C.desc), 'T1d desc 写明两段效果');

  // ===== T2 体力上限 +25 =====
  const t = Game.createChar('civilian','铲屎官'); t.talents = []; Game.applyTalents(t); Game.recalc(t);
  g.chars.push(t);
  const baseSt = Game.effSt(t);
  Game.addEquip('cat', 1);
  const inst = g.bagInst.filter(e=>e.id==='cat').pop();
  Game.equipChar(t.id, 'acc', inst.uid);
  assert(t.equip && t.equip.acc && t.equip.acc.id==='cat', 'T2a 猫猫可装备到饰品位');
  assert(Game.effSt(t)===baseSt+25, `T2b effSt +25（${baseSt} → ${Game.effSt(t)}）`);
  assert(Game.equipEndStamina(t)===5, 'T2c equipEndStamina=5（战后回体累加）');

  // ===== T3 战后回体实装：存活成员 5，重伤成员 0 =====
  UI.teamSelected = [t.id];
  g.chars.forEach(c=>{ c.stamina = 200; c.injured = false; });
  t.stamina = 100;
  await Battle.start(DATA.ZONES.find(z=>z.id==='market'));
  const u = Battle.b.units.find(x=>x.side==='ally' && !x.isTower);
  u.stamina = 100;
  Battle.b.turn = 1;
  Battle.finish('win');
  assert(t.stamina===103, `T3a 战后回体 5（100 - 续航 2 + 5 = ${t.stamina}）`);
  assert(t.equip && t.equip.acc && t.equip.acc.id==='cat', 'T3b 战后饰品仍装备');

  // ===== T4 精品物资箱池：三人偶并列，随机落点可出猫猫 =====
  const realRandom = Math.random;
  UI.teamZone = DATA.ZONES[0]; UI.teamSelected = [t.id];
  g.chars.forEach(c=>{ c.stamina = 200; c.injured = false; });
  await Battle.start(DATA.ZONES[0]);
  const b = Battle.b, me = b.units.find(x=>x.side==='ally' && !x.isTower);
  const cat0 = (g.bag.cat||0);
  b.terrain[1][5]='pcrate'; me.row=2; me.col=5; me.hasMoved=false;
  /* 第 1 次随机 <0.1 进饰品分支，第 2 次随机 0.99 → pick 末位 = 猫猫 */
  let nR = 0; Math.random = () => (nR++ === 0 ? 0.05 : 0.99);
  await Battle.doMove(me, 1, 5);
  Math.random = realRandom;
  assert((g.bag.cat||0) === cat0+1, 'T4a 精品箱可开出猫猫');
  assert(['bear','bunny','cat'].includes(g.bagInst[g.bagInst.length-1].id) && g.bagInst[g.bagInst.length-1].id==='cat', 'T4b 饰品池三位（熊/兔/猫），末位随机可出猫');

  // ===== T5 百科展示 =====
  UI.wikiTab='equip'; UI.openWiki();
  const w = elems['wiki-content'] ? elems['wiki-content'].innerHTML : '';
  assert(w.includes('🐱 猫猫') && w.includes('体力值上限 +25 / 每局战斗结束额外恢复 5 体力'), 'T5a 百科收录猫猫并写明两段效果');
  assert(w.includes('精品物资箱 10%'), 'T5b 获取途径=精品物资箱 10%');
  UI.wikiTab='fight'; UI.openWiki();
  const wf = elems['wiki-content'] ? elems['wiki-content'].innerHTML : '';
  assert(wf.includes('熊熊/兔兔/猫猫'), 'T5c 战斗页精品箱说明已含猫猫');
  UI.wikiTab='map'; UI.openWiki();
  const wm = elems['wiki-content'] ? elems['wiki-content'].innerHTML : '';
  assert(wm.includes('熊熊/兔兔/猫猫'), 'T5d 地图页掉落说明已含猫猫');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
