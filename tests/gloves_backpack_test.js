/* V436 新增两个装备部位：🧤 手套（防护）、🎒 背包（续航）+ 工坊装备
   麻布手套 防+5 / 书包 体力上限+10 / 帆布背包 体力上限+15 + 战后回体 3 / V451 旅行背包 体力+25 防+5 + 战后回体 6 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
const g = Game.newGame(); Game.g = g; Game.currentSlot = 1;

(async () => {
  // ===== T1 槽位定义 =====
  const ids = DATA.SLOTS.map(s=>s.id);
  assert(ids.length===8 && ids.join()==='weapon,head,armor,gloves,shoes,acc,backpack,item', `T1a 八槽位（${ids.join('/')}）`);
  const G = DATA.SLOTS.find(s=>s.id==='gloves'), BP = DATA.SLOTS.find(s=>s.id==='backpack');
  assert(G && G.name==='手套' && BP && BP.name==='背包', 'T1b 手套/背包部位命名');
  assert(DATA.SLOTS.find(s=>s.id==='item').icon!==BP.icon, 'T1c 道具位与背包位图标不重复');

  // ===== T2 装备定义 =====
  const CG = DATA.EQUIPS.clothgloves, SB = DATA.EQUIPS.schoolbag, CB = DATA.EQUIPS.canvasbag, TB = DATA.EQUIPS.travelbag;
  assert(CG && CG.name==='麻布手套' && CG.slot==='gloves' && CG.stats.def===5 && !CG.consumable, 'T2a 麻布手套：手套槽 / 防+5');
  assert(SB && SB.name==='书包' && SB.slot==='backpack' && SB.stats.stamina===10, 'T2b 书包：背包槽 / 体力上限+10');
  assert(CB && CB.name==='帆布背包' && CB.slot==='backpack' && CB.stats.stamina===15 && CB.battleEndStamina===3, 'T2c 帆布背包：体力上限+15 / 战后恢复 3');
  assert(TB && TB.name==='旅行背包' && TB.slot==='backpack' && TB.stats.stamina===25 && TB.stats.def===5 && TB.battleEndStamina===6, 'T2d 旅行背包：体力+25 / 防+5 / 战后恢复 6');

  // ===== T3 工坊配方 =====
  const R = id => DATA.RECIPES.find(r=>r.id===id);
  ['clothgloves','schoolbag','canvasbag','travelbag'].forEach(id=>{
    const r = R(id);
    assert(r && r.cost && r.cost.gold>0 && r.stamina>0, `T3 ${DATA.EQUIPS[id].name} 有工坊配方（${r && Object.entries(r.cost).map(([k,v])=>k+v).join('+')} / ${r&&r.stamina}⚡）`);
  });
  assert(['clothgloves','schoolbag','canvasbag','travelbag'].every(id=>!R(id).building), 'T3b 四者均为工坊配方（非实验室专属）');

  // ===== T4 面板加成 =====
  const c = Game.createChar('soldier','测试员',false); c.level = 5; Game.recalc(c); g.chars.push(c);
  const d0 = Game.effDef(c), s0 = Game.effSt(c);
  c.equip.gloves = { id:'clothgloves', lv:0 };
  assert(Game.effDef(c)===d0+5, `T4a 麻布手套 → 有效防御 ${d0}→${Game.effDef(c)}`);
  c.equip.backpack = { id:'schoolbag', lv:0 };
  assert(Game.effSt(c)===s0+10, `T4b 书包 → 体力上限 ${s0}→${Game.effSt(c)}`);
  c.equip.backpack = { id:'canvasbag', lv:0 };
  assert(Game.effSt(c)===s0+15, `T4c 帆布背包 → 体力上限 ${s0}→${Game.effSt(c)}`);
  assert(Game.equipEndStamina(c)===3, 'T4d 帆布背包登记战后恢复 3');
  c.equip.backpack = { id:'travelbag', lv:0 };
  const dNow = Game.effDef(c) - 5;   // 脱下刚才的帆布背包（无防御）后的基准
  assert(Game.effSt(c)===s0+25 && Game.effDef(c)===dNow+5, `T4e 旅行背包 → 体力上限 ${s0}→${Game.effSt(c)} / 防御 ${dNow}→${Game.effDef(c)}`);
  assert(Game.equipEndStamina(c)===6, 'T4f 旅行背包登记战后恢复 6');
  c.equip.backpack = { id:'schoolbag', lv:0 };
  assert(Game.equipEndStamina(c)===0, 'T4g 书包没有战后恢复');

  // ===== T5 打造界面出现新分类 =====
  g.workshopLv = 1;
  UI.craftAssign = false;
  UI.craftTab = 'gloves'; UI.renderCraftModal();
  let txt = Object.values(elems).map(e=>e.innerHTML).join('|');
  assert(txt.includes('麻布手套') && txt.includes('手套'), 'T5a 工坊「手套」分类出现麻布手套');
  UI.closeModal();
  UI.craftTab = 'backpack'; UI.renderCraftModal();
  txt = Object.values(elems).map(e=>e.innerHTML).join('|');
  assert(txt.includes('书包') && txt.includes('帆布背包') && txt.includes('旅行背包'), 'T5b 工坊「背包」分类出现书包/帆布背包/旅行背包');
  assert(txt.includes('体+15') && txt.includes('回体+3'), 'T5c 帆布背包属性行体现「回体+3」');
  assert(txt.includes('体+25') && txt.includes('防+5') && txt.includes('回体+6'), 'T5d 旅行背包属性行「体+25　防+5　回体+6」');
  UI.closeModal();

  // ===== T5e 装备对比体现回体差异 =====
  const diff = UI.equipDiff({ id:'canvasbag', lv:0 }, { id:'schoolbag', lv:0 });
  assert(diff.includes('回体+3') && diff.includes('体力+5'), `T5e 对比书包→帆布背包显示回体+3（${diff.replace(/<[^>]+>/g,'')}）`);

  // ===== T6 战斗结束额外恢复体力 =====
  const s = Game.createChar('soldier','背包客',false); s.level = 30; Game.recalc(s);
  s.equip = s.equip || {};
  s.equip.backpack = { id:'canvasbag', lv:0 };
  g.chars.push(s);
  Battle.b = { units:[Battle.mkAlly(s,5,5), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:2, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[1].hp = 0;
  s.stamina = 50;
  Battle.b.units[0].stamina = 50;
  await Battle.finish('win');
  // turn 2 → 战后续航扣 6（×3）；背包再 +3 → 50-6+3 = 47
  assert(s.stamina===47, `T6a 帆布背包参与结算：50 -6 +3 = 47（实际 ${s.stamina}）`);
  const modal = Object.values(elems).map(e=>e.innerHTML).join('|');
  assert(modal.includes('战后回体') && modal.includes(`${s.name} +3⚡`), `T6b 结算弹窗按角色写明「${s.name} +3⚡」`);
  assert(!modal.includes('存活成员'), 'T6c 不再只写笼统的「存活成员」，逐个角色列出');

  // 未装备背包的对照：只扣不补
  const s2 = Game.createChar('soldier','对照',false); s2.level = 30; Game.recalc(s2);
  g.chars.push(s2);
  Battle.b = { units:[Battle.mkAlly(s2,5,5), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:2, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[1].hp = 0;
  s2.stamina = 50; Battle.b.units[0].stamina = 50;
  await Battle.finish('win');
  assert(s2.stamina===44, `T6c 无背包：50 -6 = 44（实际 ${s2.stamina}）`);

  // ===== T6d 多人装备时逐人列出，未装备者不出现 =====
  const s3 = Game.createChar('soldier','背包客二号',false); s3.level = 30; Game.recalc(s3);
  s3.equip = s3.equip || {}; s3.equip.backpack = { id:'travelbag', lv:0 };
  g.chars.push(s3);
  Battle.b = { units:[Battle.mkAlly(s,5,5), Battle.mkAlly(s2,5,4), Battle.mkAlly(s3,5,6), Battle.mkZombie('walker',0,5,1)], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:2, phase:'ally', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:2}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, horde:false };
  Battle.b.units[3].hp = 0;
  [s,s2,s3].forEach(c=>{ c.stamina = 50; });
  Battle.b.units.slice(0,3).forEach(u=>{ u.stamina = 50; });
  await Battle.finish('win');
  const m2 = Object.values(elems).map(e=>e.innerHTML).join('|');
  assert(s.stamina===47 && s3.stamina===50 && s2.stamina===44, `T6d 三人分别结算 47/44/50（实际 ${s.stamina}/${s2.stamina}/${s3.stamina}）`);
  assert(m2.includes(`${s.name} +3⚡`) && m2.includes(`${s3.name} +6⚡`) && !m2.includes(`${s2.name} +`), 'T6e 只列出实际恢复的角色（帆布+3 / 旅行+6），未装备者不出现');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message + '\n' + (e.stack||'')); process.exit(1); });
