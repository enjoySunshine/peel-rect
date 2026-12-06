# peel-rect

修图台上的贴纸挪位：贴纸按锚点盖到 8×8 画布上，挪走后**被盖住的下层颜色要重新露出来**；
脏区不用整画重绘后猜像素差，而是由这一次挪动的**旧四格和新四格自己包出一个闭区间矩形**
（`左,上,右,下`）。

- 画布：宽 8、高 8，底色 `#ffffff`。
- 贴纸：锚点是左上角，宽 2 高 2，盖住四格——锚点、锚点右一格、下一格、右下一格。
- 甲：`#ff0000`；乙：`#0000ff`。
- 图层顺序：先贴的垫在下面，后贴的留在上面；挪动不改变贴纸的层级。
- 脏区：闭区间，记 `left,top,right,bottom`，把旧四格与新四格一起包进同一个矩形。

零依赖，Node.js ≥ 18（只用内置 `node:test`）。

## 目录结构（贴纸与脏区两个目录分开）

```
peel-rect/
├── index.js                  # 顶层 API：PeelRect 会话、runScript、函数式入口
├── peel-rect.js              # 以仓库名命名的入口，等价于 index.js
├── package.json
├── bin/
│   └── demo.js               # 题面两个场景的可执行验收演示（25 项断言）
├── stickers/                 # 目录一：贴纸与画布
│   ├── index.js              # 统一导出
│   ├── canvas.js             # Canvas：8x8 格子表、颜色读写、快照（直接导出类）
│   ├── sticker.js            # Sticker：id/颜色/锚点、cells() 四格、moveTo()（直接导出类）
│   ├── sticker-board.js      # StickerBoard：有序图层、place/move、局部重绘与下层透出
│   ├── StickerBoard.js       # PascalCase 兼容入口（重新导出 StickerBoard）
│   └── ...
├── dirty/                    # 目录二：脏区矩形
│   ├── index.js              # 统一导出 { DirtyRect, encloseCells }
│   ├── dirty-rect.js         # DirtyRect：闭区间、fromCells/parse/union/toString
│   └── DirtyRect.js          # PascalCase 兼容入口（直接导出 DirtyRect）
└── test/
    └── peel-rect.test.js     # 26 个测试 / 50+ 断言，含两张完整 8x8 快照
```

> 注：`/workspace` 挂载在大小写不敏感的文件层上，仅大小写不同的文件名（如
> `Sticker.js` 与 `sticker.js`）会落在同一条目上，因此主模块一律用小写文件名，
> 并以「类作为 `module.exports` + 挂具名属性」的方式同时支持
> `const Sticker = require('./stickers/sticker')` 和
> `const { Sticker } = require('./stickers/sticker')`。
> 与小写名相差连字符的 PascalCase 别名（`StickerBoard.js`、`DirtyRect.js`）是独立文件。

## 运行

```bash
npm test          # node --test：运行 test/peel-rect.test.js
npm run demo      # 运行题面两个场景并打印画布与逐项断言
npm run verify    # 测试 + 演示，全部通过退出码为 0
```

也可以直接：

```bash
node bin/demo.js
node --test
```

## 用法

```js
const { PeelRect, DirtyRect, runScript, COLOR_RED, COLOR_BLUE, COLOR_WHITE } = require('./index');

// 方式一：会话式 API（对应题面操作顺序）
const session = new PeelRect();            // 8x8，白底 #ffffff
session.place('甲', COLOR_RED, 0, 0);       // 甲先贴，垫在下面
session.place('乙', COLOR_BLUE, 1, 1);      // 乙后贴，留在上面
const result = session.move('乙', 3, 3);    // 乙挪到新锚点

result.dirty.toString();                    // '1,1,4,4'
session.colorAt(1, 1);                      // '#ff0000'（乙让出后露出底下的甲）
session.colorAt(1, 2);                      // '#ffffff'（底下是白底）
session.colorAt(3, 3);                      // '#0000ff'
session.retouch('1,1,4,4').rows[0][0];      // '#ff0000'（修图收到脏区时 (1,1) 停在甲）

// 方式二：动作脚本（题面两次过程可直接数据化）
const { session: s2, steps } = runScript([
  ['place', '甲', '#ff0000', 0, 0],
  ['place', '乙', '#0000ff', 1, 1],
  ['move', '甲', 5, 5],
]);
steps[2].result.dirtyText;                  // '0,0,6,6'
s2.colorAt(1, 1);                            // '#0000ff'（乙仍盖着）
s2.colorAt(0, 0);                            // '#ffffff'
```

只需要脏区几何时：

```js
const { DirtyRect, encloseCells } = require('./dirty');
const oldCells = [[1, 1], [2, 1], [1, 2], [2, 2]];
const newCells = [[3, 3], [4, 3], [3, 4], [4, 4]];
encloseCells(oldCells, newCells).toString(); // '1,1,4,4'
DirtyRect.parse('0,0,6,6').contains(6, 6);   // true（闭区间含边界）
```

## 挪动时发生了什么

`StickerBoard.move(id, x, y)` 的顺序：

1. 挪动前固定**旧锚点**和**旧四格**；
2. 校验新锚点能让 2×2 贴纸完整留在 8×8 画布内；
3. 贴纸更新到新锚点（图层先后不变），算出**新四格**；
4. 只重绘 `旧四格 ∪ 新四格` 这片碰到的格子：每个格子从最上层贴纸向下找，
   命中就用贴纸色，否则用画布底色——所以让出的格子会正确回到下层贴纸色或白底；
5. 返回 `{ oldCells, newCells, touchedCells, ... }`，由 `dirty` 目录
   `DirtyRect.fromCells([...oldCells, ...newCells])` 包出脏区。

脏区矩形的四个值就是 8 个格子坐标在 x / y 两个方向上的最小/最大下标（闭区间），
不依赖画布像素 diff，也不重画整张画布。`StickerBoard.render()` 的整画合成仅作调试用，
挪动路径不调用它。

## 题面验收结果（`npm run demo` 实跑输出）

场景一：白底，甲 `(0,0)`，乙 `(1,1)`，乙挪到 `(3,3)` —— 脏区 `1,1,4,4`：

| 格子 | 颜色 | 说明 |
| --- | --- | --- |
| `(0,0)` | `#ff0000` | 甲 |
| `(1,1)` | `#ff0000` | 乙让出后露出底下的甲 |
| `(1,2)` | `#ffffff` | 底下是白底 |
| `(3,3)` | `#0000ff` | 乙新四格 |
| `(4,4)` | `#0000ff` | 乙新四格 |

```
y=0  R R . . . . . .
y=1  R R . . . . . .
y=2  . . . . . . . .
y=3  . . . B B . . .
y=4  . . . B B . . .
...
```

场景二：白底，甲 `(0,0)`，乙 `(1,1)`，甲挪到 `(5,5)` —— 脏区 `0,0,6,6`：

| 格子 | 颜色 | 说明 |
| --- | --- | --- |
| `(0,0)` | `#ffffff` | 甲挪走，露出白底 |
| `(1,0)` | `#ffffff` | 甲挪走，露出白底 |
| `(1,1)` | `#0000ff` | 乙仍盖着 |
| `(5,5)` | `#ff0000` | 甲新四格 |
| `(6,6)` | `#ff0000` | 甲新四格 |

```
y=0  . . . . . . . .
y=1  . B B . . . . .
y=2  . B B . . . . .
y=5  . . . . . R R .
y=6  . . . . . R R .
```

最后一条验收：修图收到脏区 `1,1,4,4` 时，矩形左上角 `(1,1)` 停在 `#ff0000`
（见 `test/peel-rect.test.js` 的「修图收到脏区 1,1,4,4 时，(1,1) 停在 #ff0000」）。
