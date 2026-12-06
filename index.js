'use strict';

/**
 * peel-rect 顶层入口。
 *
 * 两段式流水线，和题面一致：
 *   1. 贴纸目录（./stickers）先按锚点把贴纸盖到 8x8 画布上，
 *      挪动时只重绘旧四格 ∪ 新四格，让出的格子露出原来垫在下面的颜色；
 *   2. 脏区目录（./dirty）再用这一次挪动的旧四格和新四格
 *      自己包出一个闭区间矩形（左,上,右,下）。
 *
 * 这里不做“整张画布重画一遍再猜脏区”的事。
 */

const {
  Canvas,
  Sticker,
  StickerBoard,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  COLOR_WHITE,
  COLOR_RED,
  COLOR_BLUE,
  STICKER_JIA,
  STICKER_YI,
} = require('./stickers');
const { DirtyRect, encloseCells } = require('./dirty');

/** 用旧四格和新四格包出本次挪动的脏区。 */
function dirtyRectFromMove(oldCells, newCells) {
  return encloseCells(oldCells, newCells);
}

/**
 * 函数式入口：在贴纸板上挪动贴纸，并附上由旧/新格子包出的脏区。
 * @returns {ReturnType<StickerBoard['move']> & {dirty: DirtyRect}}
 */
function moveSticker(board, id, x, y) {
  const move = board.move(id, x, y);
  const dirty = dirtyRectFromMove(move.oldCells, move.newCells);
  return { ...move, dirty };
}

/** 函数式入口：放置一张贴纸（spec 同 Sticker 构造参数）。 */
function placeSticker(board, spec) {
  return board.place(spec);
}

/**
 * 修图阶段拿到脏区后，从当前合成好的画布上读出矩形内的颜色矩阵
 * （行从上到下、列从左到右）。修图只应在这块矩形内作业，
 * 但颜色以贴纸图层合成为准——例如脏区 1,1,4,4 里的 (1,1) 仍是甲的 #ff0000。
 */
function readRect(board, dirty) {
  const rect = dirty instanceof DirtyRect ? dirty : DirtyRect.parse(String(dirty));
  const rows = [];
  for (let y = rect.top; y <= rect.bottom; y += 1) {
    const row = [];
    for (let x = rect.left; x <= rect.right; x += 1) {
      row.push(board.colorAt(x, y));
    }
    rows.push(row);
  }
  return { rect, rows };
}

/**
 * 一次完整的“修图台”会话：持有 8x8 白底画布和有序贴纸，
 * 记录最近一次挪动产生的脏区。
 */
class PeelRect {
  /** @param {object} [options] 透传给 StickerBoard/Canvas（width/height/background/canvas） */
  constructor(options = {}) {
    this.board = new StickerBoard({
      width: options.width ?? CANVAS_WIDTH,
      height: options.height ?? CANVAS_HEIGHT,
      background: options.background ?? COLOR_WHITE,
      canvas: options.canvas,
    });
    /** 最近一次挪动的明细（含 oldCells/newCells）。 */
    this.lastMove = null;
    /** 最近一次挪动的脏区 DirtyRect；未挪动过为 null。 */
    this.dirty = null;
  }

  get canvas() {
    return this.board.canvas;
  }

  /**
   * 贴一张贴纸。两种调用：
   *   session.place('甲', '#ff0000', 0, 0)
   *   session.place({ id: '甲', color: '#ff0000', x: 0, y: 0 })
   * 后贴的贴纸垫在上面。
   */
  place(idOrSpec, color, x = 0, y = 0) {
    const spec =
      typeof idOrSpec === 'object' && idOrSpec !== null
        ? idOrSpec
        : { id: idOrSpec, color, x, y };
    return this.board.place(spec);
  }

  /** 把 id 贴纸挪到新锚点，返回挪动明细和脏区（同时记到 this.dirty）。 */
  move(id, x, y) {
    const result = moveSticker(this.board, id, x, y);
    this.lastMove = result;
    this.dirty = result.dirty;
    return result;
  }

  colorAt(x, y) {
    return this.board.colorAt(x, y);
  }

  /** 当前画布的 8x8 颜色快照（按行）。 */
  grid() {
    return this.board.snapshot();
  }

  /** 模拟修图收到脏区：读取该矩形内的最终颜色。 */
  retouch(dirty = this.dirty) {
    if (dirty === null || dirty === undefined) {
      throw new Error('还没有挪动记录，也没有传入脏区');
    }
    return readRect(this.board, dirty);
  }
}

/** 便捷工厂：`createPeelRect()` 得到一个从 8x8 白底开始的会话。 */
function createPeelRect(options) {
  return new PeelRect(options);
}

/**
 * 用一组动作脚本驱动会话，便于把题面的两次过程直接写成数据：
 *   ['place', '甲', '#ff0000', 0, 0]
 *   ['place', '乙', '#0000ff', 1, 1]
 *   ['move',  '乙', 3, 3]
 * 每个 move 动作的结果里带有 `dirty`（DirtyRect）和 `dirtyText`（"左,上,右,下"）。
 * @returns {{session: PeelRect, steps: Array<{action: Array, kind: string, result?: object}>}}
 */
function runScript(actions, options) {
  if (!Array.isArray(actions)) {
    throw new TypeError('runScript 的 actions 必须是数组');
  }
  const session = createPeelRect(options);
  const steps = [];
  for (const action of actions) {
    if (!Array.isArray(action) || action.length === 0) {
      throw new TypeError(`非法动作: ${JSON.stringify(action)}`);
    }
    const [kind, ...args] = action;
    if (kind === 'place') {
      const [id, color, x = 0, y = 0] = args;
      const sticker = session.place(id, color, x, y);
      steps.push({ action, kind, result: sticker });
    } else if (kind === 'move') {
      const [id, x, y] = args;
      const result = session.move(id, x, y);
      steps.push({ action, kind, result: { ...result, dirtyText: result.dirty.toString() } });
    } else {
      throw new RangeError(`未知动作 ${JSON.stringify(kind)}；只支持 place / move`);
    }
  }
  return { session, steps };
}

module.exports = {
  // 主会话
  PeelRect,
  createPeelRect,
  runScript,
  // 函数式 API
  createBoard: (options) => new StickerBoard(options),
  placeSticker,
  moveSticker,
  dirtyRectFromMove,
  readRect,
  // 两个目录的产物直接转出
  Canvas,
  Sticker,
  StickerBoard,
  DirtyRect,
  encloseCells,
  // 题面常量
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  COLOR_WHITE,
  COLOR_RED,
  COLOR_BLUE,
  STICKER_JIA,
  STICKER_YI,
};
