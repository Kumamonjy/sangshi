/* V356 三种爆炸桶（油桶/液氮桶/毒气桶）爆炸波及相邻瓦砾（石头）时会炸碎清除，原地留下石头物资箱 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

function mkB(){
  return { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
    zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, fire:{}, gas:{}, ice:{} };
}
const ring = [[4,4],[4,5],[4,6],[5,4],[5,6],[6,4],[6,5],[6,6]];

(async () => {
  /* T1 描述同步 */
  ['barrel','iceN','toxic'].forEach(k=>{
    assert(DATA.TERRAIN[k].desc.includes('瓦砾'), `T1 ${DATA.TERRAIN[k].name}描述注明爆炸清除瓦砾`);
  });

  const kinds = [['barrel','油桶'],['iceN','液氮桶'],['toxic','毒气桶']];
  for (let i=0;i<kinds.length;i++){
    const [kind,label] = kinds[i];
    Battle.b = mkB();
    // 远处放敌我各一只，避免爆炸后触发战斗结束结算
    Battle.b.units.push(Battle.mkZombie('walker', 0, 0, 1));
    Battle.b.units.push(Battle.mkAlly(Game.createChar('soldier','测',false), 10, 10));
    Battle.b.terrain[5][5] = kind;
    ring.forEach(([r,c])=>Battle.b.terrain[r][c]='rubble');
    Battle.b.terrain[3][5] = 'rubble';   // 2 格外
    Battle.b.terrain[5][3] = 'ruin';     // 不可破坏
    Battle.b.terrain[5][7] = 'water';    // 积水
    await Battle.explodeBarrel(5, 5, null);
    const n = i+2;
    assert(Battle.b.terrain[5][5]==='plain', `T${n}a ${label}爆后自身消失`);
    assert(ring.every(([r,c])=>Battle.b.terrain[r][c]==='stonebox'), `T${n}b ${label}清除周围 8 格瓦砾并留下石头物资箱`);
    assert(Battle.b.terrain[3][5]==='rubble', `T${n}c ${label}只影响相邻 8 格（2 格外瓦砾保留）`);
    assert(Battle.b.terrain[5][3]==='ruin' && Battle.b.terrain[5][7]==='water', `T${n}d ${label}不破坏废墟/积水`);
    assert(Battle.b.log.some(e=>e.msgs.some(x=>x.m.includes('清除 8 处瓦砾'))), `T${n}e ${label}战斗记录提示清除瓦砾`);
  }

  /* T5 无相邻瓦砾时不产生多余提示 */
  Battle.b = mkB();
  Battle.b.units.push(Battle.mkZombie('walker', 0, 0, 1));
  Battle.b.units.push(Battle.mkAlly(Game.createChar('soldier','测2',false), 10, 10));
  Battle.b.terrain[5][5] = 'barrel';
  await Battle.explodeBarrel(5, 5, null);
  assert(!Battle.b.log.some(e=>e.msgs.some(x=>x.m.includes('清除'))), 'T5 周围无瓦砾时无清除提示');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
