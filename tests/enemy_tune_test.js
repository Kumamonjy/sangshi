/* V491 敌人弱项调优：强酸 / 劫掠医师 / 尖啸者 / 丧尸老鼠 / 扒手 + 尸潮图鉴文案 */
const { setup, assert } = require('./_helper.js');
const { DATA, html } = setup();
const Z = DATA.ZOMBIES;

assert(Z.acid.base.atk===30, 'T1 强酸丧尸攻击 20→30');
assert(Z.raider_medic.base.maxHp===200, 'T2 劫掠医师生命 180→200');
assert(Z.shrieker.skill.cd===4 && Z.shrieker.desc.includes('CD4'), 'T3 尖啸者技能冷却 5→4（描述同步）');
assert(Z.rat.skills[0].poison.turns===2 && Z.rat.skills[0].desc.includes('持续 2 回合'), 'T4 丧尸老鼠中毒 1→2 回合（描述同步）');
assert(Z.raider_pickpocket.base.maxHp===160, 'T5 扒手生命 150→160');

/* 图鉴：尸潮 2★ 池补血口丧尸、4★+ 池补腐蚀喷吐者 */
assert(html.includes('🩸 血口丧尸') && html.includes('🦠 腐蚀喷吐者'), 'T6 尸潮编成文案补全血口丧尸与腐蚀喷吐者');
assert(html.includes('同星级内<b>等概率</b>'), 'T7 文案仍声明同星级等概率');
assert(!Object.values(DATA.ZOMBIES).some(z=>'weight' in z), 'T8 已删除无效的 weight 字段（V492）');

console.log('--- done ---');
process.exit(0);
