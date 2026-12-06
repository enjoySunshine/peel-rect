'use strict';

const { normalizeColor } = require('./canvas');

/** 贴纸默认宽高都是 2 格：锚点 + 右一格 + 下一格 + 右下一格，共四格。 */
const DEFAULT_STICKER_SIZE = 2;

function assertPositiveInteger(value, name) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} 必须是正整数，收到 ${String(value)}`);
  }
}

function assertNonNegativeInteger(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} 必须是非负整数，收到 ${String(value)}`);
  }
}

/**
 * 一张贴纸：有 id、颜色、左上角锚点 (x, y) 和宽高（默认 2x2）。
 * 贴纸本身不知道图层顺序，顺序由 StickerBoard 按贴入先后维护。
 *
 * 本模块直接把 Sticker 类作为 module.exports，并挂出具名属性，
 * 兼容 `const Sticker = require('./sticker')` 与
 * `const { Sticker } = require('./sticker')` 两种写法。
 */
class Sticker {
  /**
   * @param {object} options
   * @param {string|number} options.id      贴纸标识（如 '甲' / '乙'）
   * @param {string} options.color          贴纸颜色 `#rrggbb`
   * @param {number} [options.x=0]          锚点列
   * @param {number} [options.y=0]          锚点行
   * @param {number} [options.width=2]      宽（格）
   * @param {number} [options.height=2]     高（格）
   */
  constructor({ id, color, x = 0, y = 0, width = DEFAULT_STICKER_SIZE, height = DEFAULT_STICKER_SIZE } = {}) {
    if (id === undefined || id === null || id === '') {
      throw new TypeError('贴纸必须有 id');
    }
    if (color === undefined) {
      throw new TypeError(`贴纸 ${String(id)} 必须有 color`);
    }
    assertNonNegativeInteger(x, '锚点 x');
    assertNonNegativeInteger(y, '锚点 y');
    assertPositiveInteger(width, '贴纸宽度');
    assertPositiveInteger(height, '贴纸高度');

    this.id = id;
    this.color = normalizeColor(color);
    this.width = width;
    this.height = height;
    this._x = x;
    this._y = y;
  }

  get x() {
    return this._x;
  }

  get y() {
    return this._y;
  }

  /** 左上角锚点，返回新对象以免外部改动内部状态。 */
  get anchor() {
    return { x: this._x, y: this._y };
  }

  /** 把贴纸挪到新锚点；旧格子由调用方在挪动前通过 cells() 记下。 */
  moveTo(x, y) {
    assertNonNegativeInteger(x, '新锚点 x');
    assertNonNegativeInteger(y, '新锚点 y');
    this._x = x;
    this._y = y;
    return this;
  }

  /**
   * 贴纸盖住的格子，按“锚点、往右、往下、往右下”的行优先顺序返回
   * `[x, y]` 列表。默认用当前锚点，也可传入快照锚点计算旧四格。
   */
  cells(anchor = this.anchor) {
    const ax = anchor.x;
    const ay = anchor.y;
    if (!Number.isInteger(ax) || !Number.isInteger(ay)) {
      throw new TypeError('锚点必须是整数坐标');
    }
    const cells = [];
    for (let dy = 0; dy < this.height; dy += 1) {
      for (let dx = 0; dx < this.width; dx += 1) {
        cells.push([ax + dx, ay + dy]);
      }
    }
    return cells;
  }

  /** 某格是否落在这张贴纸的矩形范围内。 */
  covers(x, y) {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= this._x &&
      x < this._x + this.width &&
      y >= this._y &&
      y < this._y + this.height
    );
  }

  toJSON() {
    return {
      id: this.id,
      color: this.color,
      anchor: this.anchor,
      width: this.width,
      height: this.height,
    };
  }
}

// 直接导出类，同时保留具名导出。
module.exports = Sticker;
module.exports.Sticker = Sticker;
module.exports.DEFAULT_STICKER_SIZE = DEFAULT_STICKER_SIZE;
