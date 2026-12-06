'use strict';

/**
 * peel-rect 题面两个验收场景的可执行演示。
 * 运行：node bin/demo.js   （或 npm run demo）
 * 全部断言通过时退出码 0，否则非 0。
 */

const assert = require('node:assert/strict');
const {
  PeelRect,
  DirtyRect,
  COLOR_RED: RED,
  COLOR_BLUE: BLUE,
  COLOR_WHITE: WHITE,
  STICKER_JIA: JIA,
  STICKER_YI: YI,
} = require('../index');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  try {
    assert.deepEqual(actual, expected, label);
    console.log(`  ✓ ${label}`);
  } catch (error) {
    failures += 1;
    console.error(`  ✗ ${label}`);
    console.error(`      期望: ${JSON.stringify(expected)}`);
    console.error(`      实际: ${JSON.stringify(actual)}`);
  }
}

function printGrid(title, session) {
  console.log(`  ${title}（行 y=0..7，列 x=0..7；R=${RED} B=${BLUE} W=${WHITE}）`);
  const short = { [RED]: 'R', [BLUE]: 'B', [WHITE]: '.' };
  const grid = session.grid();
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y].map((color) => short[color] ?? '?').join(' ');
    console.log(`    y=${y}  ${row}`);
  }
}

function scenarioOne() {
  console.log('\n场景一：白底 → 甲(0,0) → 乙(1,1) → 把乙挪到 (3,3)');
  const session = new PeelRect();
  session.place(JIA, RED, 0, 0);
  session.place(YI, BLUE, 1, 1);
  const result = session.move(YI, 3, 3);

  console.log(`  乙旧四格: ${JSON.stringify(result.oldCells)}`);
  console.log(`  乙新四格: ${JSON.stringify(result.newCells)}`);
  console.log(`  脏区（闭区间 左,上,右,下）: ${result.dirty.toString()}`);
  printGrid('挪完画布', session);

  check('脏区 == 1,1,4,4', result.dirty.toString(), '1,1,4,4');
  check('脏区数组 == [1,1,4,4]', result.dirty.toArray(), [1, 1, 4, 4]);
  check('(0,0) == #ff0000（甲仍在）', session.colorAt(0, 0), RED);
  check('(1,1) == #ff0000（乙让出后露出底下的甲）', session.colorAt(1, 1), RED);
  check('(1,2) == #ffffff（底下是白底）', session.colorAt(1, 2), WHITE);
  check('(2,1) == #ffffff', session.colorAt(2, 1), WHITE);
  check('(2,2) == #ffffff', session.colorAt(2, 2), WHITE);
  check('(3,3) == #0000ff（乙新格）', session.colorAt(3, 3), BLUE);
  check('(4,4) == #0000ff（乙新格）', session.colorAt(4, 4), BLUE);
  check('(3,4) == #0000ff', session.colorAt(3, 4), BLUE);
  check('(4,3) == #0000ff', session.colorAt(4, 3), BLUE);

  // 题面最后一句：修图收到脏区 1,1,4,4 时，(1,1) 停在 #ff0000。
  const retouch = session.retouch(DirtyRect.parse('1,1,4,4'));
  check('修图收到脏区 1,1,4,4 时 (1,1) 停在 #ff0000', retouch.rows[0][0], RED);
  return session;
}

function scenarioTwo() {
  console.log('\n场景二：白底 → 甲(0,0) → 乙(1,1) → 把甲挪到 (5,5)');
  const session = new PeelRect();
  session.place(JIA, RED, 0, 0);
  session.place(YI, BLUE, 1, 1);
  const result = session.move(JIA, 5, 5);

  console.log(`  甲旧四格: ${JSON.stringify(result.oldCells)}`);
  console.log(`  甲新四格: ${JSON.stringify(result.newCells)}`);
  console.log(`  脏区（闭区间 左,上,右,下）: ${result.dirty.toString()}`);
  printGrid('挪完画布', session);

  check('脏区 == 0,0,6,6', result.dirty.toString(), '0,0,6,6');
  check('(0,0) == #ffffff（甲挪走露出白底）', session.colorAt(0, 0), WHITE);
  check('(1,0) == #ffffff（甲挪走露出白底）', session.colorAt(1, 0), WHITE);
  check('(0,1) == #ffffff', session.colorAt(0, 1), WHITE);
  check('(1,1) == #0000ff（乙仍盖着）', session.colorAt(1, 1), BLUE);
  check('(2,1) == #0000ff（乙未动）', session.colorAt(2, 1), BLUE);
  check('(1,2) == #0000ff（乙未动）', session.colorAt(1, 2), BLUE);
  check('(5,5) == #ff0000（甲新格）', session.colorAt(5, 5), RED);
  check('(6,6) == #ff0000（甲新格）', session.colorAt(6, 6), RED);
  check('(5,6) == #ff0000', session.colorAt(5, 6), RED);
  check('(6,5) == #ff0000', session.colorAt(6, 5), RED);

  const retouch = session.retouch('0,0,6,6');
  check('修图读取脏区 0,0,6,6 的左上角 (0,0) 为白底', retouch.rows[0][0], WHITE);
  check('修图读取脏区 0,0,6,6 中 (1,1) 为乙的蓝色', retouch.rows[1][1], BLUE);
  return session;
}

scenarioOne();
scenarioTwo();

console.log(`\n共 ${checks} 项检查，失败 ${failures} 项。`);
if (failures > 0) {
  console.error('验收未通过。');
  process.exit(1);
}
console.log('两个题面场景全部落到预期结果。');
