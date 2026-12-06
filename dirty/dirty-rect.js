'use strict';

/**
 * 脏区矩形：闭区间，用左、上、右、下四个格子下标记录
 * （包含 left/right/top/bottom 本身），序列化成题面的 `左,上,右,下`。
 *
 * 脏区不来自整画重绘后的像素差猜测，而是直接由一次挪动的
 * 旧四格和新四格求包围盒包出来。
 */
class DirtyRect {
  /**
   * @param {number} left   最左列（含）
   * @param {number} top    最上行（含）
   * @param {number} right  最右列（含）
   * @param {number} bottom 最下行（含）
   */
  constructor(left, top, right, bottom) {
    const coords = { left, top, right, bottom };
    for (const [name, value] of Object.entries(coords)) {
      if (!Number.isInteger(value)) {
        throw new TypeError(`脏区 ${name} 必须是整数，收到 ${String(value)}`);
      }
    }
    if (left > right) {
      throw new RangeError(`脏区左 ${left} 不能大于右 ${right}`);
    }
    if (top > bottom) {
      throw new RangeError(`脏区上 ${top} 不能大于下 ${bottom}`);
    }
    this.left = left;
    this.top = top;
    this.right = right;
    this.bottom = bottom;
  }

  /** 闭区间内的列数 / 行数。 */
  get width() {
    return this.right - this.left + 1;
  }

  get height() {
    return this.bottom - this.top + 1;
  }

  /** 格子 (x, y) 是否在脏区闭区间内。 */
  contains(x, y) {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= this.left &&
      x <= this.right &&
      y >= this.top &&
      y <= this.bottom
    );
  }

  /** 题面格式：`"1,1,4,4"`。 */
  toString() {
    return `${this.left},${this.top},${this.right},${this.bottom}`;
  }

  /** `[left, top, right, bottom]`。 */
  toArray() {
    return [this.left, this.top, this.right, this.bottom];
  }

  toJSON() {
    return {
      left: this.left,
      top: this.top,
      right: this.right,
      bottom: this.bottom,
    };
  }

  /** 两个脏区合并成包住二者的同一个闭矩形。 */
  union(other) {
    return new DirtyRect(
      Math.min(this.left, other.left),
      Math.min(this.top, other.top),
      Math.max(this.right, other.right),
      Math.max(this.bottom, other.bottom),
    );
  }

  /**
   * 用一组格子坐标包出最小闭矩形。
   * @param {Array<[number, number]>|Array<{x:number,y:number}>} cells
   */
  static fromCells(cells) {
    if (!Array.isArray(cells) || cells.length === 0) {
      throw new RangeError('不能用空格子集合包脏区');
    }
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const cell of cells) {
      const x = Array.isArray(cell) ? cell[0] : cell.x;
      const y = Array.isArray(cell) ? cell[1] : cell.y;
      if (!Number.isInteger(x) || !Number.isInteger(y)) {
        throw new TypeError(`格子坐标必须是整数，收到 ${String(cell)}`);
      }
      if (x < left) left = x;
      if (y < top) top = y;
      if (x > right) right = x;
      if (y > bottom) bottom = y;
    }
    return new DirtyRect(left, top, right, bottom);
  }

  /** 解析 `"1,1,4,4"` 这样的闭区间字符串（也容忍空白）。 */
  static parse(text) {
    if (typeof text !== 'string') {
      throw new TypeError(`脏区文本必须是字符串，收到 ${String(text)}`);
    }
    const tokens = text.trim().split(/[,\s]+/).filter((token) => token.length > 0);
    if (tokens.length !== 4 || !tokens.every((token) => /^-?\d+$/.test(token))) {
      throw new RangeError(`无法解析脏区 ${JSON.stringify(text)}，需要 "左,上,右,下"`);
    }
    const [left, top, right, bottom] = tokens.map(Number);
    return new DirtyRect(left, top, right, bottom);
  }
}

/**
 * 把一次挪动碰到的若干组格子（旧四格、新四格）一起包进同一个矩形。
 * @param {...Array<[number, number]>} groups
 * @returns {DirtyRect}
 */
function encloseCells(...groups) {
  const cells = [];
  for (const group of groups) {
    if (!Array.isArray(group)) {
      throw new TypeError('encloseCells 的每个参数都必须是格子数组');
    }
    cells.push(...group);
  }
  return DirtyRect.fromCells(cells);
}

module.exports = {
  DirtyRect,
  encloseCells,
};
