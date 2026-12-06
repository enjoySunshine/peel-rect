'use strict';

// 大小写兼容入口：`require('./dirty/DirtyRect')` 直接拿到 DirtyRect 类。
const { DirtyRect } = require('./dirty-rect');
module.exports = DirtyRect;
module.exports.DirtyRect = DirtyRect;
module.exports.encloseCells = require('./dirty-rect').encloseCells;
