const { setup } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
(async () => {
  const axe = Battle.mkZombie('raider_axe', 5, 5, 1);
  const b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false,
    subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  Battle.b = b;
  const t3 = Battle.mkAlly(g.chars[0], 5, 7);
  const mate = Battle.mkZombie('walker', 6, 6, 1);
  b.units.push(axe, t3, mate);
  axe.cds = {}; axe.critRate = 0;
  const sk = DATA.ZOMBIES.raider_axe.skills[0];
  const foes = b.units.filter(u=>u.side==='enemy'===false && u.hp>0);
  const plan = Battle.aiSkillDamage(axe, sk, b.units.filter(u=>u.side!==axe.side && u.hp>0));
  console.log('plan:', JSON.stringify(plan));
  await Battle.zombieAct(axe);
  console.log('mate delta', mate.maxHp-mate.hp, 't3 delta', t3.maxHp-t3.hp);
  console.log('log:', b.log.slice(-5).map(e=>e.msgs.map(x=>x.m).join('')).join(' | '));
  process.exit(0);
})().catch(e=>{ console.error('ERR', e.message); process.exit(1); });
