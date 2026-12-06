'use strict';

const { Canvas } = require('./canvas');
const { Sticker } = require('./sticker');

/** 把若干组格子合并去重，保持首次出现顺序。 */
function unionCells(...groups) {
  const seen = new Set();
  const result = [];
  for (const group of groups) {
    for (const cell of group) {
      const [x, y] = cell;
      const key = `${x},${y}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push([x, y]);
      }
    }
  }
  return result;
}

/**
 * 贴纸板：维护画布 + 按贴入顺序排列的贴纸图层（先贴的在下面，后贴的在上面）。
 *
 * 挪动一张贴纸时，只重绘“旧四格 ∪ 新四格”这一片碰到的格子：
 * 对每个格子从最上层贴纸往下找，找到就用它的颜色，否则露出画布底色。
 * 这样挪走后被盖住的下层颜色（可能是另一张贴纸，也可能是白底）会正确回来。
 * 脏区不在本模块猜测，由 dirty 目录用旧格子和新格子直接包出矩形。
 */
class StickerBoard {
  /**
   * @param {object} [options]
   * @param {number} [options.width=8]
   * @param {number} [options.height=8]
   * @param {string} [options.background='#ffffff']
   * @param {Canvas} [options.canvas] 也可以直接传入现成画布
   */
  constructor(options = {}) {
    this.canvas =
      options.canvas instanceof Canvas
        ? options.canvas
        : new Canvas({
            width: options.width ?? 8,
            height: options.height ?? 8,
            background: options.background ?? '#ffffff',
          });
    /** 图层顺序：下标 0 是最底层（最先贴），末尾是最上层（最后贴）。 */
    this._stickers = [];
    this._byId = new Map();
  }

  get width() {
    return this.canvas.width;
  }

  get height() {
    return this.canvas.height;
  }

  /** 放入一张贴纸（先贴的垫在下面）。spec 可以是 Sticker 实例或构造参数。 */
  place(spec) {
    const sticker = spec instanceof Sticker ? spec : new Sticker(spec);
    if (this._byId.has(sticker.id)) {
      throw new Error(`贴纸 id ${JSON.stringify(sticker.id)} 已经贴过，不能重复放入`);
    }
    this._assertFits(sticker);

    // 新贴纸在最上层：直接把它的四格盖到画布上。
    this._stickers.push(sticker);
    this._byId.set(sticker.id, sticker);
    for (const [x, y] of sticker.cells()) {
      this.canvas.setColorAt(x, y, sticker.color);
    }
    return sticker;
  }

  has(id) {
    return this._byId.has(id);
  }

  getSticker(id) {
    const sticker = this._byId.get(id);
    if (!sticker) {
      throw new Error(`找不到贴纸 ${JSON.stringify(id)}`);
    }
    return sticker;
  }

  /** 按从下到上的图层顺序返回贴纸副本。 */
  stickers() {
    return this._stickers.slice();
  }

  colorAt(x, y) {
    return this.canvas.colorAt(x, y);
  }

  /** 返回覆盖某格的最上层贴纸；没有贴纸覆盖时返回 null（即露出底色）。 */
  topStickerAt(x, y) {
    for (let i = this._stickers.length - 1; i >= 0; i -= 1) {
      if (this._stickers[i].covers(x, y)) {
        return this._stickers[i];
      }
    }
    return null;
  }

  /** 按图层顺序合成某格的最终颜色：最上层贴纸色，否则画布底色。 */
  composedColorAt(x, y) {
    const top = this.topStickerAt(x, y);
    return top ? top.color : this.canvas.background;
  }

  _assertFits(sticker) {
    const { x, y } = sticker.anchor;
    if (
      x < 0 ||
      y < 0 ||
      x + sticker.width > this.canvas.width ||
      y + sticker.height > this.canvas.height
    ) {
      throw new RangeError(
        `贴纸 ${String(sticker.id)} 的锚点 (${x},${y})、尺寸 ${sticker.width}x${sticker.height} ` +
          `超出 ${this.canvas.width}x${this.canvas.height} 画布`,
      );
    }
  }

  _repaintCells(cells) {
    for (const [x, y] of cells) {
      this.canvas.setColorAt(x, y, this.composedColorAt(x, y));
    }
  }

  /**
   * 把 id 对应的贴纸从当前锚点挪到 (x, y)。
   *
   * 流程严格对应题面：先记下旧四格，再把贴纸按新锚点盖到画布上
   * （并重绘新旧格子并集，让让出的格子露出原垫色），最后返回旧/新格子，
   * 供 dirty 模块包出脏区矩形。
   *
   * @returns {{id:*, oldAnchor:{x:number,y:number}, newAnchor:{x:number,y:number},
   *   oldCells:Array<[number,number]>, newCells:Array<[number,number]>,
   *   touchedCells:Array<[number,number]>}}
   */
  move(id, x, y) {
    const sticker = this.getSticker(id);

    // 1) 挪动前先固定旧锚点和旧四格。
    const oldAnchor = sticker.anchor;
    const oldCells = sticker.cells(oldAnchor);

    // 2) 校验新锚点能让整张贴纸留在画布内。
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      throw new TypeError('新锚点坐标必须是整数');
    }
    if (x < 0 || y < 0 || x + sticker.width > this.canvas.width || y + sticker.height > this.canvas.height) {
      throw new RangeError(
        `贴纸 ${String(id)} 的新锚点 (${x},${y})、尺寸 ${sticker.width}x${sticker.height} ` +
          `超出 ${this.canvas.width}x${this.canvas.height} 画布`,
      );
    }

    // 3) 贴纸落到新锚点（图层先后不变：它仍在原来的层级）。
    sticker.moveTo(x, y);
    const newAnchor = sticker.anchor;
    const newCells = sticker.cells(newAnchor);

    // 4) 只重绘这次挪动碰到的格子（旧四格 + 新四格）。
    const touchedCells = unionCells(oldCells, newCells);
    this._repaintCells(touchedCells);

    return {
      id,
      oldAnchor,
      newAnchor,
      oldCells,
      newCells,
      touchedCells,
    };
  }

  /**
   * 把整张画布按图层重新合成一遍。仅供调试/快照使用；
   * 挪动路径刻意不依赖它，脏区也绝不是靠整画重绘后猜像素差得到的。
   */
  render() {
    const all = [];
    for (let y = 0; y < this.canvas.height; y += 1) {
      for (let x = 0; x < this.canvas.width; x += 1) {
        all.push([x, y]);
      }
    }
    this._repaintCells(all);
    return this.canvas.snapshot();
  }

  snapshot() {
    return this.canvas.snapshot();
  }
}

module.exports = {
  StickerBoard,
  unionCells,
};
