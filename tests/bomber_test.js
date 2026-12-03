/* V282 炸弹狂人（💣 ⭐4 劫掠者）：200❤️/40⚔️/5🛡️/移3/射程1/暴击10%/180%；
   「投掷手雷」range3 落点十字 5 格 200% 攻击力（敌我无差别），CD4；
   投放商业街/军事基地（与斧王共享 4★×0~1 配额） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 数据定义 =====
  const B = DATA.ZOMBIES.raider_bomber;
  assert(B && B.name==='炸弹狂人' && B.icon==='💣' && B.species==='raider' && B.star===4, 'T1a 炸弹狂人定义（raider ⭐4）');
  const b = B.base;
  assert(b.maxHp===200 && b.atk===40 && b.def===5 && b.move===3 && b.range===1 && b.critRate===10 && b.critDmg===180, 'T1b 属性 200❤️/40⚔️/5🛡️/移3/射程1/10%/180%');
  const sk = B.skills[0];
  assert(sk.name==='投掷手雷' && sk.shape==='aoe' && sk.range===3 && sk.area===1 && sk.mult===2.0 && sk.cd===4, 'T1c 投掷手雷：range3 十字 5 格 200% CD4');
  assert(!sk.fire && !sk.poison && !sk.burn, 'T1d 纯爆炸伤害（无状态/无残留）');
  assert(B.exp===30 && B.gold[0]===7 && B.gold[1]===10, 'T1e exp30 / 赏金 7~10💰');
  assert(DATA.ZOMBIES.raider_axe.star===4 && B.boss!==true, 'T1f 与斧王同为 4★，非 Boss');

  // ===== T2 投放（池总和 100，4★ 配额与斧王共享） =====
  const P = id => DATA.ZONES.find(z=>z.id===id).pool;
  const sum = id => Object.values(P(id)).reduce((a,c)=>a+c,0);
  assert(P('street').raider_bomber===4 && P('base').raider_bomber===4, 'T2a 商业街/军事基地各 4%');
  assert(sum('street')===100 && sum('base')===100, 'T2b 两图池权重合计均 100');
  assert(!P('camp').raider_bomber && !P('hospital').raider_bomber, 'T2c 营地/低星图不投放');

  // ===== T3 单位聚合 =====
  const z1 = Battle.mkZombie('raider_bomber', 0, 5, 1);
  assert(z1.hp===200 && z1.atk===40 && z1.clsTag==='匪徒' && z1.star===4, 'T3a 单位聚合（匪徒标签/4★）');
  const z2 = Battle.mkZombie('raider_bomber', 0, 5, 5);
  assert(z2.hp===280 && z2.atk===56, `T3b 5 级成长 1.4x（❤️${z2.hp}/⚔️${z2.atk}）`);

  // ===== T4 投掷手雷实战：十字 5 格 + 敌我无差别 =====
  const mk = (cls,name,r,c) => { const ch=Game.createChar(cls,name,false); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };
  const a1 = mk('civilian','平A', 4, 5);      // 爆心正上（十字命中）
  const a2 = mk('civilian','平B', 6, 8);      // 范围外
  const mate = Battle.mkZombie('raider_mug', 5, 4, 1);   // 爆心左侧（十字命中，敌我无差别）
  const zb = Battle.mkZombie('raider_bomber', 5, 5, 1);
  Battle.b = { units:[a1, a2, mate, zb], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES.find(z=>z.id==='base'), doubledReward:false, pendingSkill:null, targetMode:null };
  const hp0 = { a1:a1.hp, a2:a2.hp, mate:mate.hp, zb:zb.hp };
  const origRnd = Math.random; Math.random = () => 0.99;   // 不暴击，伤害确定性
  await Battle.execSkill(zb, { sk, cell: [5,5] });   // 落点 = 自身格
  Math.random = origRnd;
  const dmg = hp0.a1 - a1.hp;
  assert(dmg===Math.max(1, 80 - (a1.def||0)), `T4a 十字命中爆心上方平民 80−防御（实际 ${dmg}）`);
  assert(a1.hp < hp0.a1 && mate.hp < hp0.mate, 'T4b 十字 5 格命中：上方角色+左侧同伴同伤（敌我无差别）');
  assert(a2.hp === hp0.a2, 'T4c 范围外角色不受影响');
  assert(zb.cds['投掷手雷']===4, 'T4d 进入 CD4');

  // ===== T5 军事基地实战采样 =====
  UI.teamSelected = g.chars.slice(0,1).map(c=>c.id);
  g.chars.forEach(c=>c.stamina=100);
  const base = DATA.ZONES.find(z=>z.id==='base');
  let saw = false;
  for (let i=0;i<300 && !saw;i++) { Battle.start(base); saw = Battle.b.units.some(u=>u.zombieType==='raider_bomber'); Battle.b = null; }
  assert(saw, 'T5 军事基地实战采样能刷出炸弹狂人');

  // ===== T6 图鉴/文案 =====
  assert(html.includes('炸弹狂人') && html.includes('投掷手雷'), 'T6a 百科图鉴自动收录');
  UI.wikiTab='enemy'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  const idx = wiki.indexOf('炸弹狂人');
  assert(idx > -1 && wiki.slice(idx, idx+200).includes('★★★★'), 'T6b 图鉴星级列显示 4★');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
