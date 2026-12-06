'use strict';

// 大小写兼容入口。
const { StickerBoard } = require('./sticker-board');
module.exports = StickerBoard;
module.exports.StickerBoard = StickerBoard;
module.exports.unionCells = require('./sticker-board').unionCells;
