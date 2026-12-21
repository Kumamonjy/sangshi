/* V418 新武器 冲锋枪：攻+30 / 暴击+3% / 射程 4，自带双目标「火力压制」（4 格内 2 个敌人各 55%，25⚡ CD3）；工坊打造 150💰+20⚙️+9🧵 / 30⚡ */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, REC, CC } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
{ const sm = Game.createChar('civilian','工匠乙'); sm.stamina = 9999; sm.injured = false;
  g.chars.push(sm); g.workshopLv = 1; Game.assignWorkshop(sm.id); }
g.res.gold = 1000; g.res.wood = 50; g.res.metal = 50; g.res.fabric = 50;

(async () => {
  // ===== T1 定义：攻+30 / 暴击+3% / 射程 4 =====
  const S = DATA.EQUIPS.smg;
  assert(S && S.name==='冲锋枪' && S.slot==='weapon' && S.icon==='🌪️', 'T1a 冲锋枪定义（武器槽，V429 图标 🌪️）');
  assert(S.stats.atk===30 && S.stats.critRate===3 && S.range===4, 'T1b 攻+30 / 暴击率+3% / 射程4');
  assert(S.desc.includes('攻击力 +30') && S.desc.includes('射程 4'), 'T1c 描述文案与面板一致');

  // ===== T2 技能：火力压制（双目标 55%，4 格）=====
  const sk = S.skill;
  assert(sk && sk.name==='火力压制' && sk.shape==='target2' && sk.mult===0.55 && sk.range===4
    && sk.cost===25 && sk.cd===3 && sk.type==='attack', 'T2a 双目标火力压制 55%/25⚡/CD3/4格');
  assert(sk !== DATA.EQUIPS.pistol.skill, 'T2b 与手枪技能为不同对象（互不影响）');

  // ===== T3 配方：工坊打造 150💰+20⚙️+9🧵 / 30⚡ =====
  const rc = REC('smg');
  assert(rc && rc.stamina===30 && !rc.building && !(DATA.CRAFT_ONLY||[]).includes('smg'), 'T3a 工坊配方（非实验室专属）');
  assert(rc.cost.gold===150 && rc.cost.metal===20 && rc.cost.fabric===9 && CC('smg').gold===150, 'T3b 造价 150💰+20⚙️+9🧵 与 craftCost 一致');
  assert(rc.cost.gold > REC('pistol').cost.gold && rc.cost.gold < REC('shotgun').cost.gold, `T3c 定价位于手枪与双管猎枪之间（${rc.cost.gold}💰）`);

  // ===== T4 掉落分层：顶级装备（危险度 ≤2 的地图不掉） =====
  assert(DATA.TOP_EQUIPS.includes('smg'), 'T4a 纳入 TOP_EQUIPS 顶级分层');
  assert(!(DATA.DROP_ONLY||[]).includes('smg'), 'T4b 不属区域专属掉落');

  // ===== T5 打造 + 装备 =====
  Game.craft('smg');
  const inst = (g.bagInst||[]).find(e=>e.id==='smg');
  assert(inst && inst.lv===0, 'T5a 冲锋枪打造入包');
  const c1 = Game.createChar('civilian','冲锋手'); c1.stamina = 9999; c1.talents = []; Game.applyTalents(c1); Game.recalc(c1); g.chars.push(c1);
  const baseCrit = c1.critRate;
  Game.equipChar(c1.id, 'weapon', inst.uid);
  assert(Game.effAtk(c1)===c1.atk+30, 'T5b 装备后 effAtk +30');
  assert(Game.effRange(c1)===4, 'T5c 射程 4');
  assert(Game.effCrit(c1)===baseCrit+3, `T5d 暴击率 +3（${baseCrit}→${Game.effCrit(c1)}）`);

  // ===== T6 战斗：双目标各 55%，一次只扣 25⚡ / CD3 =====
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const u = Battle.mkAlly(c1, 5, 5);
  Battle.b.units.push(u);
  u.critRate = 0; u.cds = {}; u.stamina = 100;
  assert(u.skills.some(s=>s.name==='火力压制') && u.range===4, 'T6a 战斗单位带火力压制且射程 4');
  const f1 = Battle.mkZombie('walker', 5, 8, 1); f1.hp = f1.maxHp;
  const f2 = Battle.mkZombie('walker', 8, 5, 1); f2.hp = f2.maxHp;
  Battle.b.units.push(f1, f2);
  const h1 = f1.hp, h2 = f2.hp;
  await Battle.castTargeted(u, sk, [f1, f2]);
  const d1 = Math.max(1, Math.round(u.atk*0.55) - f1.def), d2 = Math.max(1, Math.round(u.atk*0.55) - f2.def);
  assert(h1-f1.hp===d1 && h2-f2.hp===d2, `T6b 双目标各 55% 伤害（-${d1} / -${d2}）`);
  assert(u.stamina===75 && u.cds['火力压制']===3, 'T6c 双目标只扣一次 25⚡ / 进 CD3');

  // ===== T7 界面：工坊武器页与百科装备页均收录 =====
  UI.openCraftTab('weapon');
  const cmh = elems['modal-body'] ? elems['modal-body'].innerHTML : '';
  assert(cmh.includes('冲锋枪') && cmh.includes('火力压制'), 'T7a 工坊武器页含冲锋枪（带技能摘要）');
  UI.wikiTab='equip'; UI.openWiki();
  assert(elems['wiki-content'].innerHTML.includes('冲锋枪'), 'T7b 百科装备图鉴收录冲锋枪');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
