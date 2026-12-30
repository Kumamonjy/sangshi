/* V485 建筑金币价格统一为 10 的倍数（建造价 + 各等级升级价），展示与扣费同源（Game.upCost） */
const { setup, assert } = require('./_helper.js');
const { Game, DATA } = setup();

const BUILDINGS = [
  ['工坊', DATA.WORKSHOP], ['厨房', DATA.KITCHEN], ['寝室', DATA.DORM], ['帐篷', DATA.TENT],
  ['健身房', DATA.GYM], ['农场', DATA.FARM], ['实验室', DATA.LAB], ['医院', DATA.HOSPITAL], ['收藏室', DATA.HALL],
];

for (const [name, D] of BUILDINGS) {
  assert(D.buildCost % 10 === 0, `T1 ${name} 建造金币 ${D.buildCost} 是 10 的倍数`);
}

for (const [name, D] of BUILDINGS) {
  if (!D.upgradeCost) {
    assert(D.maxLv === 1, `T2 ${name} 单级建筑无升级价`);
    continue;
  }
  const list = Array.from({ length: D.maxLv - 1 }, (_, i) => Game.upCost(D, i + 1));
  assert(list.every(c => c % 10 === 0), `T2 ${name} 升级价 ${list.join('/')} 均为 10 的倍数`);
  assert(list.every((c, i) => i === 0 || c > list[i - 1]), `T3 ${name} 升级价随等级递增`);
}

for (const T of Object.values(DATA.TOWERS)) {
  assert(T.buildCost.gold % 10 === 0, `T4a ${T.name} 建造金币 ${T.buildCost.gold} 是 10 的倍数`);
  const ups = [1, 2, 3, 4].map(lv => Game.towerUpCost(T, lv));
  assert(ups.every(c => c % 10 === 0), `T4b ${T.name} 升级价 ${ups.join('/')} 均为 10 的倍数`);
}

const EXPECT = [
  ['工坊', DATA.WORKSHOP, '220/280/340/400'],
  ['厨房', DATA.KITCHEN, '180/220/270/320'],
  ['寝室', DATA.DORM, '150/200/240/280'],
  ['帐篷', DATA.TENT, '90/110/140/160/180'],
  ['健身房', DATA.GYM, '170/210/260/300'],
  ['农场', DATA.FARM, '170/210/260/300'],
  ['实验室', DATA.LAB, '200/250/310/360'],
  ['医院', DATA.HOSPITAL, '190/240/290/340'],
];
for (const [name, D, want] of EXPECT) {
  const got = Array.from({ length: D.maxLv - 1 }, (_, i) => Game.upCost(D, i + 1)).join('/');
  assert(got === want, `T5 ${name} 升级价 ${got}（四舍五入到 10）`);
}
