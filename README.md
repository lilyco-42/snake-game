# 🐍 贪吃蛇 · Snake

一个零依赖的经典贪吃蛇网页游戏：Canvas 绘制、原生 JavaScript 实现，支持桌面键盘与移动端触屏。

**在线试玩：** https://lilyco-42.github.io/snake-game/

## 特性

- 🎮 20×20 棋盘，撞墙或咬到自己即结束，填满棋盘即获胜
- ⌨️ 方向键 / WASD 移动，空格开始与暂停，`R` 一键重开
- 📱 触屏滑动 + 虚拟方向键（移动端自动显示）
- 🏆 得分、历史最高分（`localStorage` 持久化）、等级与动态加速
- 🔊 WebAudio 合成音效（可一键静音，状态持久化）
- 🎨 高 DPI 适配、响应式布局、深色主题
- 🧩 纯逻辑与渲染分离，零依赖单元测试（`node --test`）

## 操作说明

| 操作 | 按键 |
| --- | --- |
| 移动 | `↑` `↓` `←` `→` 或 `W` `A` `S` `D` / 触屏滑动 / 虚拟方向键 |
| 开始 / 暂停 / 继续 | `空格` 或 `Enter`（也可点击遮罩按钮） |
| 重新开始 | `R` |
| 暂停切换 | `P` |
| 声音开关 | 右上角 🔊 / 🔇 按钮 |

## 本地运行

```bash
git clone https://github.com/lilyco-42/snake-game.git
cd snake-game
npm run serve        # 或: python3 -m http.server 8080
# 打开 http://localhost:8080
```

无需构建、无需安装依赖，直接打开 `index.html` 也可以游玩。

## 测试

```bash
npm test
```

测试覆盖核心逻辑：初始状态、移动、转向与防反向、进食增长、撞墙、自撞、尾部腾挪、填满获胜、游戏结束后状态冻结、等级加速与重置。

## 项目结构

```
├── index.html            页面结构与 HUD / 遮罩层
├── style.css             深色主题与响应式样式
├── src/
│   ├── snake.js          纯游戏逻辑（浏览器 window.SnakeCore / Node 模块）
│   └── main.js           渲染、输入、音效、主循环与界面状态
├── test/snake.test.js    单元测试（node:test）
├── .github/workflows/    CI（push / PR 自动跑测试）
└── LICENSE               MIT
```

## 发布

推送到 `main` 分支后，GitHub Pages 会自动发布站点：<https://lilyco-42.github.io/snake-game/>。

## 许可

[MIT](./LICENSE)
