'use strict';

const { Canvas, DEFAULT_BACKGROUND, normalizeColor } = require('./canvas');
const { Sticker, DEFAULT_STICKER_SIZE } = require('./sticker');
const { StickerBoard, unionCells } = require('./sticker-board');

/** 题面固定常量：8x8 画布、白底、甲乙两色、贴纸 2x2。 */
const CANVAS_WIDTH = 8;
const CANVAS_HEIGHT = 8;
const STICKER_WIDTH = 2;
const STICKER_HEIGHT = 2;
const COLOR_WHITE = '#ffffff';
const COLOR_RED = '#ff0000'; // 甲
const COLOR_BLUE = '#0000ff'; // 乙
const STICKER_JIA = '甲';
const STICKER_YI = '乙';

module.exports = {
  Canvas,
  Sticker,
  StickerBoard,
  unionCells,
  normalizeColor,
  DEFAULT_BACKGROUND,
  DEFAULT_STICKER_SIZE,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  STICKER_WIDTH,
  STICKER_HEIGHT,
  COLOR_WHITE,
  COLOR_RED,
  COLOR_BLUE,
  STICKER_JIA,
  STICKER_YI,
};
