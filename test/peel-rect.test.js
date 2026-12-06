'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const root = require('..');
const {
  PeelRect,
  createPeelRect,
  runScript,
  createBoard,
  placeSticker,
  moveSticker,
  readRect,
  DirtyRect,
  encloseCells,
  Sticker,
  Canvas,
  StickerBoard,
  COLOR_RED: RED,
  COLOR_BLUE: BLUE,
  COLOR_WHITE: WHITE,
} = root;

// 两个题面场景的最终完整画布（R=#ff0000, B=#0000ff, .=#ffffff）。
const SCENARIO_ONE_GRID = [
  [RED, RED, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=0 甲的上排
  [RED, RED, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=1 (1,1) 让回甲
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=2 乙旧格全部让出
  [WHITE, WHITE, WHITE, BLUE, BLUE, WHITE, WHITE, WHITE], // y=3 乙新格上排
  [WHITE, WHITE, WHITE, BLUE, BLUE, WHITE, WHITE, WHITE], // y=4 乙新格下排
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=5
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=6
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=7
];

const SCENARIO_TWO_GRID = [
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=0 甲旧上排让出
  [WHITE, BLUE, BLUE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=1 乙仍在 (1,1)(2,1)
  [WHITE, BLUE, BLUE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=2 乙仍在 (1,2)(2,2)
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=3
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=4
  [WHITE, WHITE, WHITE, WHITE, WHITE, RED, RED, WHITE], // y=5 甲新格上排
  [WHITE, WHITE, WHITE, WHITE, WHITE, RED, RED, WHITE], // y=6 甲新格下排
  [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE], // y=7
];

function scenarioOne() {
  const session = createPeelRect();
  session.place('甲', RED, 0, 0);
  session.place('乙', BLUE, 1, 1);
  const result = session.move('乙', 3, 3);
  return { session, result };
}

function scenarioTwo() {
  const session = new PeelRect();
  session.place({ id: '甲', color: RED, x: 0, y: 0 });
  session.place({ id: '乙', color: BLUE, x: 1, y: 1 });
  const result = session.move('甲', 5, 5);
  return { session, result };
}

describe('DirtyRect 脏区', () => {
  test('场景一：旧四格(1,1 起) + 新四格(3,3 起) 包出 1,1,4,4', () => {
    const oldCells = new Sticker({ id: '乙', color: BLUE, x: 1, y: 1 }).cells();
    const newCells = new Sticker({ id: '乙', color: BLUE, x: 3, y: 3 }).cells();
    const dirty = encloseCells(oldCells, newCells);
    assert.equal(dirty.toString(), '1,1,4,4');
    assert.deepEqual(dirty.toArray(), [1, 1, 4, 4]);
    assert.equal(dirty.width, 4);
    assert.equal(dirty.height, 4);
  });

  test('场景二：旧四格(0,0 起) + 新四格(5,5 起) 包出 0,0,6,6', () => {
    const dirty = DirtyRect.fromCells(
      [
        [0, 0], [1, 0], [0, 1], [1, 1],
        [5, 5], [6, 5], [5, 6], [6, 6],
      ],
    );
    assert.equal(dirty.toString(), '0,0,6,6');
    assert.deepEqual(dirty.toArray(), [0, 0, 6, 6]);
  });

  test('闭区间包含四个边界格，不含区间外', () => {
    const rect = DirtyRect.parse('1,1,4,4');
    assert.ok(rect.contains(1, 1));
    assert.ok(rect.contains(4, 4));
    assert.ok(rect.contains(2, 3));
    assert.ok(!rect.contains(0, 1));
    assert.ok(!rect.contains(4, 5));
  });

  test('parse 与 toString 往返', () => {
    assert.equal(DirtyRect.parse(' 2,3 ,6,7 ').toString(), '2,3,6,7');
    assert.throws(() => DirtyRect.parse('1,2,3'), /需要/);
    assert.throws(() => DirtyRect.parse('a,1,2,3'), /无法解析/);
    assert.throws(() => new DirtyRect(4, 1, 1, 4), /不能大于/);
  });

  test('两张脏区取并集仍是一个矩形', () => {
    const merged = new DirtyRect(1, 1, 2, 2).union(new DirtyRect(3, 3, 4, 4));
    assert.equal(merged.toString(), '1,1,4,4');
  });

  test('同锚点挪动时脏区就是贴纸自己的 2x2', () => {
    const cells = new Sticker({ id: 'x', color: RED, x: 2, y: 2 }).cells();
    assert.equal(DirtyRect.fromCells(cells).toString(), '2,2,3,3');
  });
});

describe('Sticker 贴纸几何', () => {
  test('锚点 (0,0) 的四格顺序为锚点/右/下/右下', () => {
    const sticker = new Sticker({ id: '甲', color: RED, x: 0, y: 0 });
    assert.deepEqual(sticker.cells(), [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]);
  });

  test('锚点 (1,1) 的四格是 1,1 / 2,1 / 1,2 / 2,2', () => {
    const sticker = new Sticker({ id: '乙', color: BLUE, x: 1, y: 1 });
    assert.deepEqual(sticker.cells(), [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ]);
  });

  test('颜色归一化为小写 #rrggbb', () => {
    assert.equal(new Sticker({ id: '甲', color: '#FF0000' }).color, RED);
    assert.throws(() => new Sticker({ id: 'x', color: 'red' }), /颜色/);
  });
});

describe('场景一：乙从 (1,1) 挪到 (3,3)', () => {
  test('题面点名的格子颜色全部正确', () => {
    const { session, result } = scenarioOne();
    assert.equal(result.dirty.toString(), '1,1,4,4');
    assert.equal(session.colorAt(0, 0), RED);
    assert.equal(session.colorAt(1, 1), RED); // 让出后露出底下的甲
    assert.equal(session.colorAt(1, 2), WHITE); // 底下是白底
    assert.equal(session.colorAt(3, 3), BLUE);
    assert.equal(session.colorAt(4, 4), BLUE);
  });

  test('整张 8x8 画布快照与预期完全一致', () => {
    const { session } = scenarioOne();
    assert.deepEqual(session.grid(), SCENARIO_ONE_GRID);
  });

  test('旧四格与新四格被原样返回给脏区阶段', () => {
    const { result } = scenarioOne();
    assert.deepEqual(result.oldCells, [
      [1, 1], [2, 1], [1, 2], [2, 2],
    ]);
    assert.deepEqual(result.newCells, [
      [3, 3], [4, 3], [3, 4], [4, 4],
    ]);
  });

  test('修图收到脏区 1,1,4,4 时，(1,1) 停在 #ff0000', () => {
    const { session } = scenarioOne();
    const view = readRect(session.board, '1,1,4,4');
    assert.equal(view.rect.toString(), '1,1,4,4');
    // 矩形左上角就是格子 (1,1)
    assert.equal(view.rows[0][0], RED);
    assert.equal(session.retouch('1,1,4,4').rows[0][0], RED);
  });
});

describe('场景二：甲从 (0,0) 挪到 (5,5)', () => {
  test('题面点名的格子颜色与脏区全部正确', () => {
    const { session, result } = scenarioTwo();
    assert.equal(result.dirty.toString(), '0,0,6,6');
    assert.equal(session.colorAt(0, 0), WHITE);
    assert.equal(session.colorAt(1, 0), WHITE);
    assert.equal(session.colorAt(1, 1), BLUE); // 乙仍盖着
    assert.equal(session.colorAt(5, 5), RED);
    assert.equal(session.colorAt(6, 6), RED);
  });

  test('整张 8x8 画布快照与预期完全一致', () => {
    const { session } = scenarioTwo();
    assert.deepEqual(session.grid(), SCENARIO_TWO_GRID);
  });

  test('挪走底层甲不会影响仍在上方的乙', () => {
    const { session } = scenarioTwo();
    for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]]) {
      assert.equal(session.colorAt(x, y), BLUE, `乙的格子 (${x},${y}) 应保持蓝色`);
    }
  });
});

describe('图层与挪位语义', () => {
  test('先贴的垫在下面：后贴的乙覆盖甲的重叠格', () => {
    const board = createBoard();
    placeSticker(board, { id: '甲', color: RED, x: 0, y: 0 });
    placeSticker(board, { id: '乙', color: BLUE, x: 1, y: 1 });
    assert.equal(board.colorAt(1, 1), BLUE);
    assert.equal(board.colorAt(0, 0), RED);
  });

  test('挪走顶层贴纸后，重叠格正确露出底层贴纸色（不是一律变白）', () => {
    const board = createBoard();
    board.place({ id: '底', color: RED, x: 0, y: 0 });
    board.place({ id: '顶', color: BLUE, x: 0, y: 0 }); // 完全重叠
    assert.equal(board.colorAt(0, 0), BLUE);
    const result = moveSticker(board, '顶', 4, 4);
    assert.equal(result.dirty.toString(), '0,0,5,5'); // 旧 0..1 与新 4..5
    assert.equal(board.colorAt(0, 0), RED); // 露出底层
    assert.equal(board.colorAt(1, 1), RED);
    assert.equal(board.colorAt(4, 4), BLUE); // 新位置
  });

  test('重复放置同一 id 与越界锚点都会报错', () => {
    const board = createBoard();
    board.place({ id: '甲', color: RED, x: 0, y: 0 });
    assert.throws(() => board.place({ id: '甲', color: BLUE, x: 2, y: 2 }), /已经贴过/);
    assert.throws(() => board.place({ id: '越界', color: RED, x: 7, y: 7 }), /超出/);
    assert.throws(() => moveSticker(board, '甲', 6, 7), /超出/); // 2x2 在 y=7 会到 8
  });

  test('Canvas 基础行为：默认 8x8 白底、越界读取抛错', () => {
    const canvas = new Canvas();
    assert.equal(canvas.width, 8);
    assert.equal(canvas.height, 8);
    assert.equal(canvas.colorAt(7, 7), WHITE);
    assert.throws(() => canvas.colorAt(8, 0), /不在/);
  });

  test('StickerBoard 可直接接收自定义 Canvas', () => {
    const canvas = new Canvas({ width: 4, height: 4, background: '#000000' });
    const board = new StickerBoard({ canvas });
    board.place({ id: 's', color: RED, x: 0, y: 0 });
    assert.equal(board.colorAt(2, 2), '#000000');
  });

  test('模块导出形态兼容直接取类与具名解构，PascalCase 别名文件可 require', () => {
    // 小写模块直接导出主类，同时挂具名属性。
    const StickerDefault = require('../stickers/sticker');
    const CanvasDefault = require('../stickers/canvas');
    assert.equal(typeof StickerDefault, 'function');
    assert.equal(StickerDefault.name, 'Sticker');
    assert.equal(typeof StickerDefault.Sticker, 'function');
    assert.equal(typeof CanvasDefault, 'function');
    assert.equal(CanvasDefault.name, 'Canvas');
    assert.equal(typeof CanvasDefault.Canvas, 'function');
    assert.equal(typeof CanvasDefault.normalizeColor, 'function');

    // 带连字符的 PascalCase 别名文件与小写文件不发生大小写折叠冲突。
    const StickerBoardAlias = require('../stickers/StickerBoard');
    const DirtyRectAlias = require('../dirty/DirtyRect');
    assert.equal(typeof StickerBoardAlias, 'function');
    assert.equal(StickerBoardAlias.name, 'StickerBoard');
    assert.equal(typeof DirtyRectAlias, 'function');
    assert.equal(DirtyRectAlias.name, 'DirtyRect');
    assert.ok(new StickerDefault({ id: 'a', color: RED }).cells().length === 4);
    assert.equal(new DirtyRectAlias(1, 1, 4, 4).toString(), '1,1,4,4');
  });

  test('根入口 peel-rect.js 与 index.js 是同一套 API', () => {
    const slugEntry = require('../peel-rect');
    assert.equal(slugEntry.PeelRect, PeelRect);
    assert.equal(slugEntry.DirtyRect, DirtyRect);
    const s = slugEntry.createPeelRect();
    s.place('甲', RED, 0, 0);
    assert.equal(s.colorAt(0, 0), RED);
  });
});

describe('runScript 动作脚本（题面两次过程的数据化驱动）', () => {
  test('场景一脚本：甲 0,0 → 乙 1,1 → 乙 3,3', () => {
    const { session, steps } = runScript([
      ['place', '甲', RED, 0, 0],
      ['place', '乙', BLUE, 1, 1],
      ['move', '乙', 3, 3],
    ]);
    const moveStep = steps[2];
    assert.equal(moveStep.kind, 'move');
    assert.equal(moveStep.result.dirtyText, '1,1,4,4');
    assert.equal(session.colorAt(0, 0), RED);
    assert.equal(session.colorAt(1, 1), RED);
    assert.equal(session.colorAt(1, 2), WHITE);
    assert.equal(session.colorAt(3, 3), BLUE);
    assert.equal(session.colorAt(4, 4), BLUE);
  });

  test('场景二脚本：甲 0,0 → 乙 1,1 → 甲 5,5', () => {
    const { session, steps } = runScript([
      ['place', '甲', RED, 0, 0],
      ['place', '乙', BLUE, 1, 1],
      ['move', '甲', 5, 5],
    ]);
    assert.equal(steps[2].result.dirtyText, '0,0,6,6');
    assert.equal(session.colorAt(0, 0), WHITE);
    assert.equal(session.colorAt(1, 0), WHITE);
    assert.equal(session.colorAt(1, 1), BLUE);
    assert.equal(session.colorAt(5, 5), RED);
    assert.equal(session.colorAt(6, 6), RED);
  });

  test('非法动作抛错', () => {
    assert.throws(() => runScript([['frobnicate']]), /未知动作/);
    assert.throws(() => runScript(['not-an-array-action']), /非法动作/);
    assert.throws(() => runScript('not-an-array'), /actions 必须是数组/);
  });
});
