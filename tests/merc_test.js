/* V489 佣兵（友军）：雇佣 / 上限 / 消耗 / 落位 / AI 行动 / 不可操作 / 胜负 / 存储 / 百科 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
let g = Game.g;
const Z = id => DATA.ZONES.find(z=>z.id===id);
const mercs = () => Battle.b.units.filter(u=>u.merc);

(async () => {
  // ===== T1 数据 =====
  assert(DATA.MERC_MAX===3 && DATA.MERC_HIRE_MAX===9, 'T1a 每场参战 3 名 / 库存上限 9 名');
  const W = DATA.MERCS.worker.base, B = DATA.MERCS.boxer.base;
  assert(DATA.MERCS.worker.price===15 && DATA.MERCS.boxer.price===25, 'T1b 价格 15 / 25 金币');
  assert(W.maxHp===180&&W.atk===40&&W.def===5&&W.move===3&&W.range===1&&W.critRate===3&&W.critDmg===150, 'T1c 工人基础属性');
  assert(B.maxHp===220&&B.atk===50&&B.def===10&&B.move===3&&B.range===1&&B.critRate===5&&B.critDmg===150, 'T1d 拳手基础属性');

  // ===== T2 雇佣：扣费 / 库存上限 / 金币不足 =====
  g.res.gold = 500;
  assert(Game.hireMerc('worker',2)===2 && g.res.gold===470 && g.mercs.worker===2, 'T2a 雇佣 2 名工人扣 30 金币');
  assert(Game.hireMerc('boxer',5)===5 && g.res.gold===345 && g.mercs.boxer===5, 'T2b 一次可雇佣 5 名拳手');
  assert(Game.hireMerc('worker',3)===2 && g.res.gold===315 && Game.mercTotal()===9, 'T2c 库存上限 9 名，超出只收剩余 2 名');
  assert(Game.hireMerc('worker',1)===0 && g.res.gold===315 && Game.mercTotal()===9, 'T2d 库存已满拒绝雇佣');
  g.mercs = { worker:0, boxer:0 }; g.res.gold = 10;
  assert(Game.hireMerc('boxer',1)===0 && g.res.gold===10 && Game.mercTotal()===0, 'T2e 金币不足不扣费');

  // ===== T3 存档往返 =====
  g.res.gold = 100; Game.hireMerc('worker',2);
  Game.saveToSlot(1, true);
  Game.g = Game.newGame(); Game.currentSlot = 1;
  Game.applySave(Game.loadFromSlot(1), 1);
  g = Game.g;
  assert(g.mercs.worker===2 && Game.mercTotal()===2, 'T3 雇佣记录写入存档并可读回');

  // ===== T4 单位与成长（与敌人一致 +10%/级） =====
  const m1 = Battle.mkMerc('worker', 10, 0, 1), m9 = Battle.mkMerc('worker', 10, 0, 9);
  assert(m1.merc===true && m1.side==='ally' && m1.maxHp===180 && m1.atk===40 && m1.def===5, 'T4a Lv.1 工人属性');
  assert(m1.skills.length===0 && m1.mercType==='worker' && m1.clsTag==='佣兵', 'T4b 佣兵无技能、标记正确');
  assert(m9.maxHp===324 && m9.atk===72 && m9.def===9, `T4c Lv.9 成长 ${m9.maxHp}/${m9.atk}/${m9.def}`);

  // ===== T5 开战：底部 4 行落位 + 开战即消耗 =====
  const c1 = Game.createChar('soldier','兵',false); g.chars.push(c1); c1.stamina = 100;
  UI.teamSelected = [c1.id]; UI.dangerMode = false;
  g.mercs = { worker:2, boxer:1 };
  await Battle.start(Z('market'));
  const ms = mercs();
  assert(ms.length===3, `T5a 3 名佣兵参战（${ms.length}）`);
  assert(ms.every(u=>u.row>=Battle.ROWS-4 && u.row<Battle.ROWS), 'T5b 出现在底部 4 行');
  assert(new Set(ms.map(u=>u.row+','+u.col)).size===3, 'T5c 落位互不重叠');
  assert(ms.every(u=>!Battle.b.units.some(x=>x!==u && x.row===u.row && x.col===u.col)), 'T5d 不与玩家角色重叠');
  assert(Game.mercTotal()===0, 'T5e 开战即消耗，需重新雇佣');

  // ===== T6 行动顺序：佣兵 AI 自动追击/攻击 =====
  const b = Battle.b = {
    horde:false, zone:Z('market'), zLevel:1, speed:1, turn:1, phase:'auto', units:[], terrain:[], ruins:{}, fire:{},
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, stats:{}, lootBase:null, moveSet:null, targetSet:null,
    selected:null, log:[], over:false, doubledReward:false, dangerMode:false,
  };
  Battle.buildTerrain(b, Z('market'));
  const mu = Battle.mkMerc('boxer', 5, 2, 1); b.units.push(mu);
  const e1 = Battle.mkZombie('walker', 5, 3, 1), e2 = Battle.mkZombie('walker', 0, 0, 1);
  b.units.push(e1, e2);
  const hp0 = e1.hp;
  await Battle.mercPhase();
  assert(mu.hasAttacked===true, 'T6a 佣兵行动后置灰');
  assert(e1.hp < hp0 || e1.hp<=0, 'T6b 佣兵 AI 自动攻击射程内敌人');
  assert(b.log.some(e=>e.msgs.some(m=>m.m.includes('佣兵行动'))), 'T6c 战斗记录标注佣兵行动');

  // ===== T7 玩家不可操作 =====
  let toasts = 0; UI.toast = ()=>{ toasts++; };
  b.phase = 'player'; b.selected = mu; b.mode = null;
  Battle.cmdMove();
  assert(b.mode===null && toasts===1, 'T7a 佣兵不能手动移动');
  Battle.cmdAttack();
  assert(b.mode===null && toasts===2, 'T7b 佣兵不能手动攻击');

  // ===== T8 胜负：只看玩家角色 =====
  const of = Battle.finish; const res = []; Battle.finish = r=>res.push(r);
  Battle.b = { over:false, units:[{ side:'enemy', hp:10 }, { side:'ally', merc:true, hp:10 }] };
  Battle.checkBattleEnd();
  Battle.b = { over:false, units:[{ side:'enemy', hp:0 }, { side:'ally', merc:true, hp:10 }] };
  Battle.checkBattleEnd();
  Battle.finish = of;
  assert(res[0]==='lose' && res[1]==='win', `T8 佣兵存活不算我方存活（${res.join('/')}）`);

  // ===== T9 结算隔离与守城携带（源码锚点） =====
  const n = (html.match(/!u\.isTower && !u\.merc\)\.forEach/g)||[]).length;
  assert(n===2, `T9a 战后回写/经验两条结算循环均排除佣兵（${n}）`);
  assert(html.includes('const alliesAlive = b.units.some(u=>u.side===\'ally\'&&!u.isTower&&!u.merc&&u.hp>0)'), 'T9b 胜负判定排除佣兵');
  assert((html.match(/Battle\.spawnMercs\(b, zLevel,/g)||[]).length===2, 'T9c 探险与守城都会携带佣兵');

  // ===== T10 守城实际携带 =====
  const c2 = Game.createChar('soldier','兵二',false); g.chars.push(c2); c2.stamina = 100;
  g.mercs = { worker:1 };
  await Battle.startHorde();
  const hm = mercs();
  assert(hm.length===1 && hm[0].row>=Battle.ROWS-4, 'T10 守城同样带入佣兵并落位底部 4 行');
  assert(Game.mercTotal()===0, 'T10b 守城开战同样消耗佣兵');

  // ===== T11 UI：商店 / 编队提示 / 百科 =====
  UI.openRecruit();
  assert(elems['merc-shop'].innerHTML.includes('15💰') && elems['merc-shop'].innerHTML.includes('25💰'), 'T11a 广播站商店列出两种佣兵与价格');
  assert(elems['merc-shop'].innerHTML.includes('0/9') && elems['merc-shop'].innerHTML.includes('每场最多'), 'T11b 商店显示库存 9 与每场参战上限');
  g.mercs = { worker:1, boxer:0 };
  UI.openTeam('market');
  assert(elems['team-merc'].innerHTML.includes('本场佣兵参战') && elems['team-merc'].innerHTML.includes('库存 1'), 'T11c 出战编队页可选择参战佣兵');
  UI.wikiTab = 'merc'; UI.openWiki();
  const wiki = Object.values(elems).map(e=>e.innerHTML||'').join('');
  assert(wiki.includes('佣兵（友军）') && wiki.includes('底部 4 行') && wiki.includes('玩家 → 佣兵'), 'T11d 百科新增友军模块');

  // ===== T13 参战选择：0~3 名，只有参战者消耗 =====
  g.mercs = { worker:4, boxer:0 };
  UI.resetMercPick();
  assert(UI.mercPickList().length===3 && UI.mercPick.worker===3, 'T13a 库存 4 名时默认自动选满 3 名');
  UI.setMercPick('worker',-1);
  assert(UI.mercPickList().length===2, 'T13b 可手动减到 2 名');
  c1.stamina = 100; UI.teamSelected = [c1.id];
  await Battle.start(Z('market'), { mercs:['worker','worker'] });
  assert(mercs().length===2, 'T13c 只让选中的 2 名参战');
  assert(g.mercs.worker===2, 'T13d 只消耗参战者，库存剩 2');
  c1.stamina = 100;
  await Battle.start(Z('market'), { mercs:[] });
  assert(mercs().length===0 && g.mercs.worker===2, 'T13e 选择 0 名时不参战也不消耗');

  // ===== T14 友军三色环边框 =====
  assert(/\.unit\.merc \{[^}]*conic-gradient/.test(html), 'T14a 佣兵使用三色 conic-gradient 边框');
  assert(html.includes("u.merc?'merc':''"), 'T14b 地图渲染为佣兵追加 merc 样式类');

  // ===== T12 旧档兼容 =====
  const old = Game.newGame(); delete old.mercs;
  Game.g = old; Game.currentSlot = 1; Game.saveToSlot(1, true);
  const env = Game.loadFromSlot(1);
  Game.g = Game.newGame();
  Game.applySave(env, 1);
  assert(Game.g.mercs && Game.mercTotal()===0, 'T12 旧存档自动补默认佣兵字段');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e && e.stack || e); process.exit(1); });
