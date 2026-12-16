/* 测试公共 helper：统一 mock 环境 + 加载 index.html 主脚本
 * 用法：
 *   const { setup, assert } = require('./_helper.js');
 *   const { Game, Battle, UI, DATA, elems, html } = setup();
 *   Game.g = Game.newGame(); Game.currentSlot = 1; const g = Game.g;
 *
 * 随机种子（V385）：默认按测试文件名派生固定种子，注入 mulberry32 覆盖 Math.random，
 * 使每次回归的随机序列完全一致（消除采样类断言的 flaky）。需要自定义序列时：
 *   const { seed, unseed } = setup();   seed(123)     切到指定种子
 *                                       unseed()      还原真实随机
 *                                       setup({ seed: 42 })  在加载前指定种子
 */
const fs = require('fs');
const path = require('path');

/* —— 固定随机种子实现 —— */
const NATIVE_RANDOM = Math.random;
function mulberry32(a) {
  a = a >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function applySeed(n) { Math.random = mulberry32(n); return n >>> 0; }
function unseed() { Math.random = NATIVE_RANDOM; }

function setup(opts) {
  opts = opts || {};
  // 默认种子：按测试文件名派生，保证「同一文件每次运行序列相同、不同文件互不相同」
  const seedValue = opts.seed != null ? applySeed(opts.seed)
                                      : applySeed(hashSeed(path.basename(process.argv[1] || 'test')));
  const html = fs.readFileSync('/workspace/index.html', 'utf8');
  const scripts = html.match(/<script>([\s\S]*?)<\/script>/g);
  let code = scripts[scripts.length - 1].replace(/^<script>/, '').replace(/<\/script>\s*$/, '');
  const bootIdx = code.lastIndexOf("Game.renderHome();\n  window.addEventListener('resize'");
  code = code.slice(0, bootIdx) + "window.__T = { Game, Battle, UI, Recruit, DATA };\n})();";
  const elems = {};
  const store = {};   // localStorage 后备存储（存档类测试用）
  function mkEl() {
    return { innerHTML:'', textContent:'', style:{ setProperty(){}, cssText:'' }, disabled:false,
      scrollTop:0, scrollLeft:0, offsetWidth:36, offsetHeight:36, offsetLeft:0, offsetTop:0, value:'', dataset:{}, children:[], className:'',
      classList:{ s:new Set(), add(c){this.s.add(c);}, remove(c){this.s.delete(c);}, contains(c){return this.s.has(c);}, toggle(c,force){ const has=this.s.has(c); if(force===undefined){ has?this.s.delete(c):this.s.add(c); } else { force?this.s.add(c):this.s.delete(c); } } },
      setAttribute(){}, removeAttribute(){}, appendChild(c){this.children.push(c);return c;}, remove(){},
      addEventListener(){}, focus(){}, blur(){}, select(){},
      querySelector(){return null;}, querySelectorAll(){return [];},
      getBoundingClientRect(){return{width:400,height:700,top:0,left:0,bottom:700};} };
  }
  global.document = { getElementById:id=>elems[id]||(elems[id]=mkEl()), querySelector:()=>mkEl(), querySelectorAll:()=>[], addEventListener(){}, createElement:()=>mkEl(), body:mkEl() };
  global.window = { addEventListener(){}, location:{search:''}, scrollTo(){}, innerWidth:400, innerHeight:700 };
  global.localStorage = { getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=v;}, removeItem:k=>{delete store[k];} };
  global.navigator = { userAgent:'node' };
  global.getComputedStyle = () => ({ getPropertyValue:()=>'' });
  eval(code);
  /* 单一数据源派生工具：测试期望值一律从 DATA.RECIPES / Game.craftCost 生成，调价只改 RECIPES 一处
   *   REC(id)      配方定义（含 cost/stamina）
   *   CC(id, lv)   craftCost：打造/升级实际扣减（含工坊折扣，lv=当前级 0 为打造）
   *   FM(cost)     fmtMats：统一材料字符串（UI 同源）
   *   SB(id)       salvageBack：分解返还
   */
  const T = window.__T;
  /* V353 变异词条默认在测试中关闭（概率置 0），避免随机词条让既有数值断言抖动；
     专门测词条的用例自行设置 Battle.AFFIX_RATE 或调用 Battle.rollAffix(u, '词条id') 强制指定 */
  T.Battle.AFFIX_RATE = 0;
  const REC = id => T.DATA.RECIPES.find(r=>r.id===id);
  const CC = (id, lv=0) => T.Game.craftCost(id, lv);
  const FM = (c, sep) => T.UI.fmtMats(c, sep);
  const SB = id => T.Game.salvageBack(id);
  return Object.assign({}, window.__T, { elems, store, html, mkEl, REC, CC, FM, SB, seedValue, seed: applySeed, unseed, mulberry32, hashSeed });
}
function assert(c, n) { console.log(c ? 'PASS ' + n : 'FAIL ' + n); }
module.exports = { setup, assert, mulberry32, hashSeed };
