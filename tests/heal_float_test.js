/* V344 治疗飘字：我方 doHeal / 敌方 AI 治疗 / 治愈 tick 三条路径都必须发出大号治疗飘字（💚+N，heal 样式） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const floats = [];
const origFloat = Battle.floatDmg.bind(Battle);
Battle.floatDmg = (r,c,t,color,crit,heal) => { floats.push({ t:String(t), heal:!!heal }); origFloat(r,c,t,color,crit,heal); };

const mkB = () => ({ units:[], selected:null, pendingSkill:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false });

(async () => {
  // T1 我方治疗（doHeal）：医生技能治疗受伤队友 → 💚+N 大号治疗飘字
  const b1 = mkB(); Battle.b = b1;
  const doc = Game.createChar('doctor','大夫',false); g.chars.push(doc);
  const hurt = Game.createChar('soldier','伤员',false); g.chars.push(hurt);
  const a1 = Battle.mkAlly(doc, 5, 4); const a2 = Battle.mkAlly(hurt, 5, 5);
  a1.stamina = 100; a2.hp = a2.maxHp - 100;
  b1.units.push(a1, a2);
  b1.pendingSkill = { name:'医务护理', type:'heal', shape:'target', flatHeal:0, mult:1, cost:25, cd:3, range:1 };
  floats.length = 0;
  await Battle.doHeal(a1, a2);
  assert(a2.hp > a2.maxHp - 100, 'T1a 治疗生效');
  assert(floats.some(f=>f.heal && f.t.startsWith('💚+')), `T1b 我方治疗发出 💚 飘字（${floats.map(f=>f.t).join('/')}）`);

  // T2 敌方治疗（aiExecuteZombie heal 分支）：医师治疗同伴 → 同样 💚+N 飘字
  const b2 = mkB(); Battle.b = b2;
  const zdoc = { uid:'zd', side:'enemy', name:'医师', icon:'⚕️', row:5, col:4, hp:100, maxHp:100, atk:20, range:1, move:3, stamina:100, maxStamina:100, sts:{}, skills:[{ name:'腐血仪式', type:'heal', shape:'target', flatHeal:0, mult:1.5, cost:0, cd:3, range:2, includeSelf:true }] };
  const zmate = { uid:'zm', side:'enemy', name:'同伴', icon:'🧟', row:5, col:5, hp:50, maxHp:200, atk:10, range:1, move:3, stamina:50, maxStamina:50, sts:{} };
  b2.units.push(zdoc, zmate);
  floats.length = 0;
  await Battle.aiExecuteZombie(zdoc, { type:'heal', sk: zdoc.skills[0], target: zmate });
  assert(zmate.hp > 50, 'T2a 敌方治疗生效');
  assert(floats.some(f=>f.heal && f.t.startsWith('💚+')), `T2b 敌方治疗发出 💚 飘字（${floats.map(f=>f.t).join('/')}）`);

  // T3 治愈状态每回合 tick：同样治疗样式飘字
  const b3 = mkB(); Battle.b = b3;
  const u3 = { uid:'u3', side:'ally', name:'疗伤者', icon:'🧑', row:5, col:5, hp:100, maxHp:300, atk:10, range:1, move:3, stamina:50, maxStamina:50, sts:{ heal:{ t:3 } } };
  b3.units.push(u3);
  floats.length = 0;
  Battle.tickStatuses('ally');
  assert(u3.hp > 100, 'T3a 治愈 tick 回血生效');
  assert(floats.some(f=>f.heal && f.t.startsWith('💚+')), `T3b 治愈 tick 发出 💚 飘字（${floats.map(f=>f.t).join('/')}）`);

  // T4 体力回复（doRegen）保持 ⚡ 蓝色小飘字，不冒充治疗样式
  const b4 = mkB(); Battle.b = b4;
  b4.pendingSkill = { name:'吃面包', type:'regen', shape:'target', regenAmt:20, cost:0, cd:1, range:1, includeSelf:true };
  const f1 = Game.createChar('civilian','食客',false); g.chars.push(f1);
  const f2 = Game.createChar('civilian','饿汉',false); g.chars.push(f2);
  const a4 = Battle.mkAlly(f1, 5, 4); const a5 = Battle.mkAlly(f2, 5, 5);
  a5.stamina = 30;
  b4.units.push(a4, a5);
  floats.length = 0;
  await Battle.doRegen(a4, a5);
  assert(floats.some(f=>!f.heal && f.t.includes('⚡')), `T4 体力回复为 ⚡ 飘字（${floats.map(f=>f.t).join('/')}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
