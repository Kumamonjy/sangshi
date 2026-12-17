/* V351 双管猎枪 💥（V405 攻70/射程3/暴击+15%/暴伤+30%/无技能，240💰+27🪵+44⚙️+16🧵/40⚡·TOP）+ 钉鞋 👟（攻5/防5/体5，技能「踹它一脚」120% CD2 10⚡）+ 描述与真实值校正 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const [s1] = g.chars;

(async () => {
  // ===== T1 双管猎枪定义 =====
  const sg = DATA.EQUIPS.shotgun;
  assert(sg && sg.slot==='weapon' && sg.stats.atk===70 && sg.stats.critRate===15 && sg.stats.critDmg===30 && sg.range===3, 'T1a 双管猎枪：攻+70 / 暴击+15% / 暴伤+30% / 射程3（V405）');
  assert(!sg.skill, 'T1b 无自带技能');
  assert(DATA.TOP_EQUIPS.includes('shotgun'), 'T1c 纳入 TOP_EQUIPS（低星地图不掉）');
  const sr = DATA.RECIPES.find(r=>r.id==='shotgun');
  assert(sr && sr.cost.gold===240 && sr.cost.wood===27 && sr.cost.metal===44 && sr.cost.fabric===16 && sr.stamina===40,
    'T1d 配方 240💰+27🪵+44⚙️+16🧵 / 40⚡（V405 随暴击上调，全场造价最高）');
  assert(sr.cost.gold > DATA.RECIPES.find(r=>r.id==='pistol').cost.gold, 'T1e 金币高于手枪（全场最贵）');

  // ===== T2 钉鞋定义与技能 =====
  const sp = DATA.EQUIPS.spikeshoes;
  assert(sp && sp.slot==='shoes' && sp.stats.atk===5 && sp.stats.def===5 && sp.stats.stamina===5, 'T2a 钉鞋：攻+5 / 防+5 / 体力+5');
  const sk = sp.skill;
  assert(sk && sk.name==='踹它一脚' && sk.shape==='target' && sk.range===1 && sk.mult===1.2, 'T2b 踹它一脚：1格单体 120% 攻击力');
  assert(sk.cost===10 && sk.cd===2, 'T2c 消耗 10 体力 / 冷却 2 回合');
  const pr = DATA.RECIPES.find(r=>r.id==='spikeshoes');
  assert(pr && pr.cost.gold===52 && pr.cost.fabric===14 && pr.cost.metal===8 && pr.stamina===12, 'T2d 钉鞋配方 52💰+14🧵+8⚙️ / 12⚡（V352 金属 5→8）');
  assert(!DATA.TOP_EQUIPS.includes('spikeshoes'), 'T2e 普通档：不纳入 TOP（任何地图可掉）');

  // ===== T3 工坊打造 + 穿戴生效 =====
  g.workshopLv = 1;
  const wc = Game.createChar('civilian','工匠351'); wc.stamina = 300; wc.injured = false; g.chars.push(wc);
  Game.assignWorkshop(wc.id);
  g.res.gold = 600; g.res.wood = 50; g.res.metal = 80; g.res.fabric = 50;
  Game.craft('shotgun'); Game.craft('spikeshoes');
  const sgInst = (g.bagInst||[]).find(e=>e.id==='shotgun');
  const spInst = (g.bagInst||[]).find(e=>e.id==='spikeshoes');
  assert(sgInst && spInst, 'T3a 双管猎枪 + 钉鞋均入包');
  const atk0 = Game.effAtk(s1), def0 = Game.effDef(s1), st0 = Game.effSt(s1);
  Game.equipChar(s1.id,'weapon',sgInst.uid);
  Game.equipChar(s1.id,'shoes',spInst.uid);
  assert(Game.effAtk(s1)===atk0+75 && Game.effRange(s1)===3, `T3b 武器+70/鞋+5 攻击共 +75、射程 3（实际 ${Game.effAtk(s1)-atk0}）`);
  assert(Game.effDef(s1)===def0+5 && Game.effSt(s1)===st0+5, 'T3c 钉鞋防御+5 / 体力+5 生效');

  // ===== T4 战斗：无技能，普攻 3 格；钉鞋技能 120% 结算 =====
  const me = Battle.mkAlly(s1, 5, 5);
  const foe = Battle.mkZombie('walker', 5, 6, 1);
  me.hp = me.maxHp = 400; foe.hp = foe.maxHp = 400;
  foe.def = 0; me.critRate = 0; me.atk = 40;
  Battle.b = { units:[me, foe], selected:me,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{}, ruins:{},
    over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const msk = (me.skills||[]).find(x=>x.name==='踹它一脚');
  assert(!!msk, 'T4a 钉鞋技能「踹它一脚」进入技能栏');
  assert(!(me.skills||[]).some(x=>x.equipSkill), 'T4b 双管猎枪不提供技能');
  me.stamina = 100;
  await Battle.execSkill(me, { sk: msk, cell:[5, 6] });
  assert(foe.hp === 400-48, `T4c 120%×40=48 伤（余 ${foe.hp}）`);
  assert(me.stamina === 90, `T4d 消耗 10 体力（余 ${me.stamina}）`);
  Battle.newRoundReset(me);
  assert(Battle.skCd(me, msk)===1, 'T4e 冷却 2 回合：次回合余 1');

  // ===== T5 描述与真实值一致（V351 校正：匕首/铁锹/大铁锤） =====
  const chk = (id, txt) => { const e = DATA.EQUIPS[id]; return e.desc.includes(txt); };
  assert(chk('dagger','攻击力 +10') && !chk('dagger','+12'), 'T5a 匕首描述 = 真实 +10');
  assert(chk('shovel','攻击力 +20') && !chk('shovel','+18'), 'T5b 铁锹描述 = 真实 +20');
  assert(chk('hammer','攻击力 +30') && !chk('hammer','+28'), 'T5c 大铁锤描述 = 真实 +30');
  // 全量扫描：凡描述里写了「攻击力 +N」/「防御力 +N」/「生命值 +N」的，必须与 stats 一致
  const bad = [];
  Object.entries(DATA.EQUIPS).forEach(([id,e])=>{
    if (!e.stats) return;
    const pairs = [['攻击力', 'atk'], ['防御力', 'def'], ['生命值', 'hp'], ['体力值', 'stamina']];
    pairs.forEach(([cn,key])=>{
      const m = (e.desc||'').match(new RegExp(cn + ' \\+(\\d+)'));
      if (m && Number(m[1]) !== e.stats[key]) bad.push(`${id}.${key} 描述+${m[1]}/实际${e.stats[key]}`);
    });
  });
  assert(bad.length===0, `T5d 全装备描述与 stats 一致（异常：${bad.join('；')||'无'}）`);

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });
