/* V404 战斗攻击特效定位：弹道必须从攻击者格心飞向目标格心
   （修复：特效层挂在 .map-wrap 上，原实现用相对 #battle-map 的 offsetLeft，地图居中时整层特效偏移；
     以及 2 倍速下 sleep 减半导致弹丸只飞一半就被移除） */
const { setup, assert } = require('./_helper.js');
const { Battle, elems, html } = setup();

const RECT = (l,t,w,h)=>({left:l, top:t, width:w, height:h});
function cellAt(l,t,w,h) {
  return { getBoundingClientRect:()=>RECT(l,t,w||40,h||40),
    offsetLeft:l, offsetTop:t, offsetWidth:w||40, offsetHeight:h||40 };
}

/* 伪战斗地图：攻击者 (0,3)、目标 (2,5)；.map-wrap 上挂特效层 */
const wrap = { querySelector:()=>null, appendChild(el){ this.child = el; } };
const map = { parentElement: wrap, children: [] };
map.children[0*Battle.COLS + 3] = cellAt(100, 200);
map.children[2*Battle.COLS + 5] = cellAt(300, 280);
elems['battle-map'] = map;

(async () => {
  // ===== T1 fxCenter：返回相对特效层的坐标（不是相对地图的 offsetLeft） =====
  const layer = { getBoundingClientRect:()=>RECT(10, 5, 500, 600) };
  const p = Battle.fxCenter(map.children[3], layer);
  assert(p.x === 110 && p.y === 215, `T1a 格子中心按特效层换算（${p.x},${p.y}）`);

  // ===== T2 无布局环境回退 offset =====
  const q = Battle.fxCenter({ offsetLeft:40, offsetTop:20, offsetWidth:36, offsetHeight:36 },
                            { getBoundingClientRect:()=>RECT(0,0,0,0) });
  assert(q.x === 58 && q.y === 38, `T2a 无 rect 时回退 offset 计算（${q.x},${q.y}）`);

  // ===== T3 弹道：起点在攻击者格心，位移 = 目标 - 攻击者 =====
  Battle.b = { speed: 1 };
  await Battle.fxTravel('gun', { row:0, col:3, wId:'pistol' }, { row:2, col:5 });
  const layerEl = wrap.child;
  const el = layerEl.children[layerEl.children.length-1];
  assert(el && el.style.left === '102px' && el.style.top === '202px', `T3a 弹丸起点 = 攻击者格心（${el&&el.style.left},${el&&el.style.top}）`);
  assert(/^translate\(200px, 80px\) rotate\(/.test(el.style.transform), `T3b 位移指向目标（${el.style.transform}）`);

  // ===== T4 倍速下过渡时长与等待同步，弹丸不会半途消失 =====
  Battle.b = { speed: 2 };
  await Battle.fxTravel('gun', { row:0, col:3, wId:'shotgun' }, { row:2, col:5 });
  const el2 = wrap.child.children[wrap.child.children.length-1];
  assert(el2.style.transitionDuration === '70ms', `T4a 2 倍速过渡时长同步减半（${el2.style.transitionDuration}）`);

  // ===== T5 近战印记 / 光束同样走 fxCenter（防回退到 offsetLeft） =====
  assert(html.includes('const p = Battle.fxCenter(cell, box.layer)'), 'T5a 近战打击印记按特效层坐标定位');
  assert(html.includes('const b1 = Battle.fxCenter(c1, layer)'), 'T5b 直线光束按特效层坐标定位');

  console.log('--- done ---');
  process.exit(0);
})().catch(e => { console.error('TEST ERROR:', e.stack); process.exit(1); });
