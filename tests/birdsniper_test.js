/* V426 新武器 鸟狙：攻+35 / 射程 5（全场最远）/ 暴击率 -3%（精度差）/ 无技能；工坊打造 190💰+18🪵+32⚙️+10🧵 / 32⚡ */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, REC, CC } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
{ const sm = Game.createChar('civilian','工匠丙'); sm.stamina = 9999; sm.injured = false;
  g.chars.push(sm); g.workshopLv = 1; Game.assignWorkshop(sm.id); }
g.res.gold = 2000; g.res.wood = 60; g.res.metal = 60; g.res.fabric = 60;

(async () => {
  // ===== T1 定义：攻+35 / 暴击-3% / 射程5 / 无技能 =====
  const B = DATA.EQUIPS.birdsniper;
  assert(B && B.name==='鸟狙' && B.slot==='weapon' && B.icon==='🔭', 'T1a 鸟狙定义（武器槽，V429 图标 🔭 瞄准镜）');
  assert(B.stats.atk===35 && B.stats.critRate===-3 && B.range===5, 'T1b 攻+35 / 暴击率-3% / 射程5');
  assert(!B.skill, 'T1c 无自带技能');
  assert(B.desc.includes('攻击力 +35') && B.desc.includes('暴击率 -3%') && B.desc.includes('射程 5'), 'T1d 描述文案与面板一致');
  assert(DATA.EQUIPS.pistol.range < B.range && DATA.EQUIPS.compoundbow.range < B.range, 'T1e 射程超过手枪/复合弓，为全场最远');

  // ===== T2 配方：工坊 190💰+18🪵+32⚙️+10🧵 / 32⚡ =====
  const rc = REC('birdsniper');
  assert(rc && rc.stamina===32 && !rc.building && !(DATA.CRAFT_ONLY||[]).includes('birdsniper'), 'T2a 工坊配方（非限定建筑）');
  assert(rc.cost.gold===190 && rc.cost.wood===28 && rc.cost.metal===20 && rc.cost.fabric===10 && CC('birdsniper').gold===190, 'T2b 造价 190💰+28🪵+20⚙️+10🧵 与 craftCost 一致（V427 木+10/金属-12）');
  assert(rc.cost.gold > REC('smg').cost.gold && rc.cost.gold < REC('shotgun').cost.gold, `T2c 定价介于冲锋枪与双管猎枪之间（${rc.cost.gold}💰）`);
  assert(rc.cost.wood > rc.cost.metal, 'T2d 材料以木料为主（枪托），金属降至 20');

  // ===== T3 掉落分层：顶级装备（危险度 ≤2 的地图不掉） =====
  assert(DATA.TOP_EQUIPS.includes('birdsniper'), 'T3a 纳入 TOP_EQUIPS 顶级分层');
  assert(!(DATA.DROP_ONLY||[]).includes('birdsniper'), 'T3b 非区域专属掉落，工坊可造');
  const market = DATA.ZONES.find(z=>z.id==='market');
  let hit = 0;
  for (let i=0;i<600;i++){ const d = Battle.rollDropEquip(market); if (d && d.id==='birdsniper') hit++; }
  assert(hit===0, `T3c 危险度 1 的超市不会掉鸟狙（600 次 ${hit} 次）`);

  // ===== T4 打造 + 装备属性 =====
  Game.craft('birdsniper');
  const inst = (g.bagInst||[]).find(e=>e.id==='birdsniper');
  assert(inst && inst.lv===0, 'T4a 鸟狙打造入包');
  const c1 = Game.createChar('civilian','鸟手'); c1.talents = []; Game.applyTalents(c1); Game.recalc(c1); g.chars.push(c1);
  const baseCrit = c1.critRate, baseAtk = c1.atk;
  Game.equipChar(c1.id, 'weapon', inst.uid);
  assert(Game.effAtk(c1)===baseAtk+35, `T4b 装备后 effAtk +35（${baseAtk}→${Game.effAtk(c1)}）`);
  assert(Game.effRange(c1)===5, 'T4c 射程 5');
  assert(Game.effCrit(c1)===baseCrit-3, `T4d 暴击率 -3（${baseCrit}→${Game.effCrit(c1)}）`);

  // ===== T5 战斗：无技能、射程 5；暴击率被压低后基本不暴击 =====
  Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const u = Battle.mkAlly(c1, 5, 5);
  Battle.b.units.push(u);
  assert(u.range===5, 'T5a 战斗单位射程 5');
  assert(!u.skills.some(s=>s.name && s.eqName && s.eqName==='鸟狙'), 'T5b 装备不提供任何主动技能');
  assert(u.skills.every(s=>!['精准点射','火力压制','精准射箭'].includes(s.name)), 'T5c 不带其他武器技能');
  assert(u.critRate < 5, `T5d 有效暴击率被压低（${u.critRate}%）`);
  // 远距离 5 格可打
  const far = Battle.mkZombie('walker', 5, 10, 1); far.hp = far.maxHp = 999; far.def = 0;
  Battle.b.units.push(far);
  assert(Battle.attackCells(u).some(([r,c])=>r===far.row && c===far.col), 'T5e 5 格外的敌人仍在普攻范围内');

  // ===== T6 界面：工坊武器页与百科装备页均收录 =====
  UI.openCraftTab('weapon');
  const cmh = elems['modal-body'] ? elems['modal-body'].innerHTML : '';
  assert(cmh.includes('鸟狙') && cmh.includes('攻+35') && cmh.includes('暴击-3%') && cmh.includes('射程5'), 'T6a 工坊武器页含鸟狙（属性摘要 攻+35/暴击-3%/射程5）');
  UI.wikiTab='equip'; UI.openWiki();
  assert(elems['wiki-content'].innerHTML.includes('鸟狙'), 'T6b 百科装备图鉴收录鸟狙');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
