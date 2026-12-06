'use strict';

/**
 * 画布：宽高都是格子数，每个格子存一个 `#rrggbb` 颜色。
 * 底色默认 #ffffff。画布只负责存颜色，不关心贴纸图层。
 *
 * 本模块直接把 Canvas 类作为 module.exports，同时挂出具名属性，
 * 两种 require 习惯都能用：
 *   const Canvas = require('./canvas');
 *   const { Canvas } = require('./canvas');
 */

const DEFAULT_BACKGROUND = '#ffffff';
const HEX_COLOR_RE = /^#?([0-9a-fA-F]{6})$/;

/** 把 `#ff0000` / `FF0000` 归一化成小写 `#ff0000`；不支持的格式直接抛错。 */
function normalizeColor(color) {
  if (typeof color !== 'string') {
    throw new TypeError(`颜色必须是 #rrggbb 字符串，收到 ${String(color)}`);
  }
  const match = color.trim().match(HEX_COLOR_RE);
  if (!match) {
    throw new RangeError(`不支持的颜色 ${JSON.stringify(color)}，需要 #rrggbb 形式`);
  }
  return `#${match[1].toLowerCase()}`;
}

class Canvas {
  /**
   * @param {object} [options]
   * @param {number} [options.width=8]  画布宽（格子数）
   * @param {number} [options.height=8] 画布高（格子数）
   * @param {string} [options.background='#ffffff'] 底色
   */
  constructor({ width = 8, height = 8, background = DEFAULT_BACKGROUND } = {}) {
    if (!Number.isInteger(width) || width <= 0) {
      throw new RangeError('画布宽度必须是正整数');
    }
    if (!Number.isInteger(height) || height <= 0) {
      throw new RangeError('画布高度必须是正整数');
    }
    this.width = width;
    this.height = height;
    this.background = normalizeColor(background);
    /** 按 y * width + x 存放的一维格子表 */
    this._cells = new Array(width * height).fill(this.background);
  }

  index(x, y) {
    return y * this.width + x;
  }

  inBounds(x, y) {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= 0 &&
      y >= 0 &&
      x < this.width &&
      y < this.height
    );
  }

  colorAt(x, y) {
    if (!this.inBounds(x, y)) {
      throw new RangeError(`格子 (${x},${y}) 不在 ${this.width}x${this.height} 画布内`);
    }
    return this._cells[this.index(x, y)];
  }

  setColorAt(x, y, color) {
    if (!this.inBounds(x, y)) {
      throw new RangeError(`格子 (${x},${y}) 不在 ${this.width}x${this.height} 画布内`);
    }
    this._cells[this.index(x, y)] = normalizeColor(color);
    return this;
  }

  /** 整块画布刷成某个颜色（主要用于重置/调试）。 */
  fill(color) {
    const normalized = normalizeColor(color);
    this._cells.fill(normalized);
    return this;
  }

  /** 返回按行（y）排列的颜色二维快照，每行从左到右（x）。 */
  snapshot() {
    const rows = [];
    for (let y = 0; y < this.height; y += 1) {
      const row = [];
      for (let x = 0; x < this.width; x += 1) {
        row.push(this._cells[this.index(x, y)]);
      }
      rows.push(row);
    }
    return rows;
  }

  toString() {
    return this.snapshot()
      .map((row) => row.join(' '))
      .join('\n');
  }
}

// 直接导出类，同时保留具名导出，兼容 `require('./canvas')` 的两种写法。
module.exports = Canvas;
module.exports.Canvas = Canvas;
module.exports.DEFAULT_BACKGROUND = DEFAULT_BACKGROUND;
module.exports.normalizeColor = normalizeColor;
