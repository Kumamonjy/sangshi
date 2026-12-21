/* V429 武器图标区分：手枪 🔫 / 冲锋枪 🌪️ / 鸟狙 🔭 / 双管猎枪 🎆
 * 背景：手枪与冲锋枪原先同为 🔫；鸟狙用 🐦（鸟而非枪）；双管猎枪用 💥（爆炸符号，且与自爆丧尸撞图） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, REC, CC } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 四把枪的图标定稿 =====
  const E = DATA.EQUIPS;
  assert(E.pistol.icon==='🔫' && E.pistol.name==='手枪', 'T1a 手枪 = 🔫（手枪符号）');
  assert(E.smg.icon==='🌪️' && E.smg.name==='冲锋枪', 'T1b 冲锋枪 = 🌪️（连发弹幕）');
  assert(E.birdsniper.icon==='🔭' && E.birdsniper.name==='鸟狙', 'T1c 鸟狙 = 🔭（瞄准镜，不再用 🐦）');
  assert(E.shotgun.icon==='🎆' && E.shotgun.name==='双管猎枪', 'T1d 双管猎枪 = 🎆（双管散射，不再用 💥）');

  // ===== T2 两两互不相同 =====
  const ids = ['pistol','smg','birdsniper','shotgun'];
  const ics = ids.map(id=>E[id].icon);
  assert(new Set(ics).size===4, `T2a 四把枪图标两两不同（${ics.join(' / ')}）`);
  assert(E.smg.icon!==E.pistol.icon, 'T2b 冲锋枪与手枪不再撞图');
  assert(E.birdsniper.icon!=='🐦' && E.shotgun.icon!=='💥', 'T2c 鸟狙/双管猎枪弃用旧图标 🐦 / 💥');

  // ===== T3 不与被复用过的敌人/状态图标混淆 =====
  assert(E.shotgun.icon!==DATA.ZOMBIES.bomber.icon, 'T3a 双管猎枪与自爆丧尸（💥）区分');
  assert(E.birdsniper.icon!==DATA.ZOMBIES.raider_gunner.icon, 'T3b 鸟狙与劫掠枪手（🎯）区分');

  // ===== T4 武器槽内所有武器图标唯一（防回归：新武器不能再抄旧图标） =====
  const weaponIcons = Object.values(E).filter(e=>e.slot==='weapon').map(e=>e.icon);
  const dup = weaponIcons.filter((ic,i)=>weaponIcons.indexOf(ic)!==i);
  assert(dup.length===0, `T4a 全部武器（${weaponIcons.length} 件）图标不重复${dup.length?'（重复：'+dup.join(',')+'）':''}`);

  // ===== T5 界面上确实渲染新图标（工坊武器页 / 百科装备） =====
  { const sm = Game.createChar('civilian','工匠戊'); sm.stamina = 9999; sm.injured = false;
    g.chars.push(sm); g.workshopLv = 1; Game.assignWorkshop(sm.id); }
  g.res.gold = 2000; g.res.metal = 200; g.res.wood = 200; g.res.fabric = 200;
  UI.openCraftTab('weapon');
  const cmh = elems['modal-body'] ? elems['modal-body'].innerHTML : '';
  assert(ids.every(id=>cmh.includes(E[id].icon)), 'T5a 工坊武器页渲染四把枪的新图标');
  assert(['冲锋枪','鸟狙','双管猎枪','手枪'].every(n=>cmh.includes(n)), 'T5b 工坊武器页仍列出四把枪名称');
  UI.wikiTab='equip'; UI.openWiki();
  const wih = elems['wiki-content'] ? elems['wiki-content'].innerHTML : '';
  assert(ids.every(id=>wih.includes(E[id].icon)), 'T5c 百科装备图鉴同步显示新图标');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
