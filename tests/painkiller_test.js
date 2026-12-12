/* V112/V364 止痛药（医院独占生产，回 40 血）+ 药物资源禁止直接回血 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function mkDuty(cls, name){ const c = Game.createChar(cls, name); c.stamina = 9999; c.injured = false; g.chars.push(c); return c; }

(async () => {
  // T1 道具定义：止痛药 flatHeal 40
  const pk = DATA.EQUIPS.painkiller;
  assert(pk && pk.consumable && pk.slot==='item' && pk.skill.flatHeal===40, 'T1 止痛药定义：消耗品回 40 血');

  // T2 医院独占配置（V364）
  const P = DATA.PRODUCE.painkiller;
  assert(P.building==='hospitalLv' && P.duty==='hospitalDoc', 'T2a 止痛药医院独占（V364 移除实验室通道）');
  assert(P.stamina===10 && P.mats.med===5 && P.mats.gold===5, 'T2b 配方 10⚡ + 5💊 + 5💰（实验室价，V355 药品 2→5）');
  assert(!P.matsByBuilding && Game.produceMats('painkiller','hospitalLv').gold===5 && Game.produceMats('painkiller','labLv').gold===5, 'T2c 医院/实验室同价（V362 移除分通道价，均 5💊+5💰）');

  // T3 医院（第一通道）生产
  g.hospitalLv = 1; g.res.med = 10; g.res.gold = 100;
  const doc = mkDuty('doctor','杜医');
  Game.assignHospital(doc.id);
  Game.makePainkiller();
  assert((g.bagInst||[]).some(e=>e.id==='painkiller'), 'T3a 医院通道生产入包');
  assert(g.res.med===5 && g.res.gold===95 && doc.stamina===9989, 'T3b 医院通道扣 5💊+5💰 + 10⚡（V362 两通道同价）');

  // T4 实验室不再生产止痛药（V364 医院独占）
  g.hospitalLv = 0; g.hospitalDoc = null;
  g.labLv = 1; g.res.med = 10; g.res.gold = 100;
  const sci = mkDuty('scientist','钱博士');
  Game.assignLab(sci.id);
  const bagN = (g.bagInst||[]).filter(e=>e.id==='painkiller').length;
  Game.makePainkiller();
  assert((g.bagInst||[]).filter(e=>e.id==='painkiller').length===bagN && g.res.med===10 && g.res.gold===100, 'T4 实验室已建也不产止痛药（医院独占）');

  // T5 战斗使用：flatHeal 40
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const u = Battle.mkAlly(g.chars[0], 5, 5);
  Battle.b.units.push(u);
  u.hp = 50;
  Battle.b.pendingSkill = pk.skill;   // doHeal 从 pendingSkill 取当前技能
  await Battle.doHeal(u, u);
  assert(u.hp===90, `T5 服用止痛药 50→90（+40）`);

  // T6 药物不再能直接回血：useMed 已删除
  assert(Game.useMed===undefined && UI.useMed===undefined, 'T6a useMed 函数已移除');
  assert(!html.includes("使用药物 (1)"), 'T6b 人物信息页不再有直接用药按钮');

  // T7 医院未建时拦截
  const savedH = g.hospitalLv, savedL = g.labLv;
  g.hospitalLv = 0; g.labLv = 0;
  const med0 = g.res.med;
  Game.makePainkiller();
  assert(g.res.med===med0, 'T7 未建医院时生产被拦截');
  g.hospitalLv = savedH; g.labLv = savedL;

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.log('TEST ERROR', e); process.exit(1); });
