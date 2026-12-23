/* V281 劫掠装甲兵（🪖 ⭐3）：高血量防御近战重装 320❤️/55⚔️/25🛡️/移2，「破盾猛击」130% CD3；
   V281 同时劫匪/绑匪降 ⭐2，营地构成改 ⭐⭐×2~3 ＋ ⭐⭐⭐×3~4 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 数据定义 =====
  const S = DATA.ZOMBIES.raider_shield;
  assert(S && S.name==='劫掠装甲兵' && S.icon==='🪖' && S.species==='raider' && S.star===3, 'T1a 劫掠装甲兵定义（raider ⭐3）');
  const b = S.base;
  assert(b.maxHp===320 && b.atk===55 && b.def===25 && b.move===2 && b.range===1, 'T1b 高血量防御近战：320❤️/55⚔️/25🛡️/移2/射程1');
  const sk = S.skills[0];
  assert(sk.name==='破盾猛击' && sk.shape==='target' && sk.range===1 && sk.mult===1.3 && sk.cd===3, 'T1c 破盾猛击：130% CD3');
  assert(S.exp===24 && S.gold[0]===6 && S.gold[1]===9, 'T1d exp24 / 赏金 6~9💰（V458 收益对齐 3⭐ 档）');
  assert(DATA.ZOMBIES.raider_mug.star===2 && DATA.ZOMBIES.raider_snatcher.star===2, 'T1e 劫匪/绑匪降 ⭐2');

  // ===== T2 投放（池总和均 100） =====
  const P = id => DATA.ZONES.find(z=>z.id===id).pool;
  const sum = id => Object.values(P(id)).reduce((a,c)=>a+c,0);
  assert(P('camp').raider_shield===10 && P('street').raider_shield===4 && P('base').raider_shield===5, 'T2a 营地 10%（V318 难度下调）/ 商业街 4%（V285 腾权重给蛮牛丧尸）/ 军事基地 5%');
  assert(sum('camp')===100 && sum('street')===100 && sum('base')===100, 'T2b 三图池权重合计均 100');
  const camp = DATA.ZONES.find(z=>z.id==='camp');
  assert(camp.starMix['2'][0]===6 && camp.starMix['2'][1]===7 && camp.starMix['3'][0]===1 && camp.starMix['3'][1]===1, 'T2c 营地构成 ⭐⭐×6~7 ＋ ⭐⭐⭐×1（V330 3星+1）');

  // ===== T3 单位聚合 =====
  const z1 = Battle.mkZombie('raider_shield', 0, 5, 1);
  assert(z1.hp===320 && z1.def===25 && z1.clsTag==='匪徒' && z1.star===3 && z1.skills[0].name==='破盾猛击', 'T3a 单位聚合（匪徒标签/3★）');
  const z2 = Battle.mkZombie('raider_shield', 0, 5, 5);
  assert(z2.hp===448 && z2.def===35, `T3b 5 级成长 1.4x（❤️${z2.hp}/🛡️${z2.def}）`);

  // ===== T4 破盾猛击实战 =====
  const ch = Game.createChar('civilian','平A',false); g.chars.push(ch);
  const a1 = Battle.mkAlly(ch, 4, 5);
  const zs = Battle.mkZombie('raider_shield', 5, 5, 1);
  Battle.b = { units:[a1, zs], selected:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:camp, doubledReward:false, pendingSkill:null, targetMode:null };
  await Battle.execSkill(zs, { sk, target: a1 });
  const dmg = a1.maxHp - a1.hp;
  assert(dmg===Math.max(1, Math.round(55*1.3)-Game.effDef(ch)), `T4a 破盾猛击伤害 130%×55−防御（实际 ${dmg}）`);
  assert(a1.sts.stun===undefined, 'T4b 不附加控制状态（纯重击定位）');
  assert(zs.cds['破盾猛击']===3, 'T4c 进入 CD3');

  // ===== T5 营地实战采样：全劫掠者、⭐⭐⭐×1 配额下装甲兵可再出现（V330 3星+1） =====
  UI.teamSelected = g.chars.slice(0,1).map(c=>c.id);
  g.chars.forEach(c=>c.stamina=100);
  const RAIDERS = ['raider_mug','raider_snatcher','raider_thug','raider_drunk','raider_gunner','raider_medic','raider_shield','raider_pickpocket','raider_mg','raider_axe','raider_bomber','raider_bigbro','raider_grunt'];
  let bad = false, sawShield = false;
  for (let i=0;i<60;i++) { Battle.start(camp); const es=Battle.b.units.filter(u=>u.side==='enemy');
    if (es.length===0 || es.some(u=>u.zombieType==='raider_boss') || es.some(u=>!RAIDERS.includes(u.zombieType))) bad=true;
    if (es.some(u=>u.zombieType==='raider_shield')) sawShield=true;
    Battle.b = null; }
  assert(!bad, 'T5a 营地实战采样：敌人全为劫掠者、无匪首');
  assert(sawShield, 'T5b 营地 ⭐⭐⭐×1 配额下能刷出劫掠装甲兵（V330 3星+1）');

  // ===== T6 图鉴/文案 =====
  assert(html.includes('劫掠装甲兵') && html.includes('破盾猛击'), 'T6a 百科图鉴自动收录');
  UI.wikiTab='enemy'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  const idxS = wiki.indexOf('劫掠装甲兵');
  assert(idxS > -1 && wiki.slice(idxS, idxS+200).includes('3⭐'), 'T6b 图鉴星级列显示 3⭐');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
