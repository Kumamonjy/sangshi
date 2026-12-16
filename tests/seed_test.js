/* V385 测试固定随机种子：_helper 注入 mulberry32 覆盖 Math.random，同文件每次回归随机序列一致，消除采样类断言 flaky */
const { setup, assert, mulberry32, hashSeed } = require('./_helper.js');
const { Game, Battle, UI, DATA, seed, unseed, seedValue } = setup();

// ===== T1 同种子序列完全一致 =====
{
  const a = mulberry32(123), b = mulberry32(123);
  let same = true;
  for (let i=0;i<2000;i++) if (a() !== b()) same = false;
  assert(same, 'T1a mulberry32 同种子 2000 次采样完全一致');
  const c = mulberry32(124);
  let diff = 0;
  const a2 = mulberry32(123);
  for (let i=0;i<100;i++) if (a2() !== c()) diff++;
  assert(diff > 90, 'T1b 不同种子序列不同');
  const seq = mulberry32(1);
  let inRange = true;
  for (let i=0;i<500;i++) { const v = seq(); if (v < 0 || v >= 1) inRange = false; }
  assert(inRange, 'T1c 采样值落在 [0,1)');
}

// ===== T2 默认已注入种子（Math.random 被替换） =====
assert(Math.random !== undefined && seedValue > 0, 'T2a setup 派生非零种子');
seed(seedValue);
const r1 = Math.random();
seed(seedValue);
const r2 = Math.random();
assert(r1 === r2, 'T2b 重设同一种子后首个随机数可复现');

// ===== T3 种子只影响随机源，不影响数据加载 =====
assert(DATA.CLASSES.engineer && DATA.ZONES.length > 0, 'T3 数据表加载不受种子影响');

// ===== T4 unseed 还原原生随机 =====
unseed();
assert(Math.random.name === 'random', 'T4a unseed 后恢复原生 Math.random');
const n1 = Math.random(), n2 = Math.random();
assert(n1 !== n2, 'T4b 原生随机连续两次不同');

// ===== T5 hashSeed 稳定 =====
assert(hashSeed('a_test.js') === hashSeed('a_test.js') && hashSeed('a_test.js') !== hashSeed('b_test.js'), 'T5 文件名种子稳定且互异');

console.log('--- done ---');
process.exit(0);
