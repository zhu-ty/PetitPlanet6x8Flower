# 星布谷地资料库（Petit Planet）

三个板块，全部是本地静态资料，双击 HTML 就能看：

| 目录 | 内容 | 入口 |
|---|---|---|
| `种花清单/` | 13 种花、48 个杂交组合的种花打勾页；23 种成品速查；稀有度与采摘提示 | `种花清单/星布谷地种花清单.html` |
| `鱼类图鉴/` | 120 种鱼的数据、离线筛选页、CSV / JSON / Markdown | `鱼类图鉴/fish.html` |
| `友邻礼物/` | 12 位友邻的生日、喜爱、好感偏好、讨厌 | `友邻礼物/星布谷地友邻礼物一览.html` |

## 快速打开

- **种花**：`种花清单/星布谷地种花清单.html`（推荐 Chrome / Edge）
- **鱼**：`鱼类图鉴/fish.html`
- **友邻**：`友邻礼物/星布谷地友邻礼物一览.html`

## 目录结构

```
星布谷地花朵/
├── README.md / HANDOFF.md          # 本文件与总交接
├── .gitignore / .gitattributes
├── 种花清单/                        # 花杂交
│   ├── 星布谷地种花清单.html
│   ├── 原图/                        # 两张攻略原图（重抠图标时才用）
│   ├── src/                        # 源码、图标、构建脚本
│   └── README.md / HANDOFF.md
├── 鱼类图鉴/                        # 鱼
│   ├── fish.html / fish.csv / fish.json
│   ├── 鱼类图鉴.md
│   ├── crawl_fish.py
│   └── README.md
├── 友邻礼物/                        # 好感度
│   ├── 星布谷地友邻礼物一览.html / .md
│   ├── images/01~12.png
│   └── README.md
└── 星布谷地种花清单_*.json          # 本地存档（被 .gitignore 忽略）
```

## 存档

- **种花进度**存在浏览器 localStorage（key `xbgd-flower-checklist-v1`），关掉再打开还在。
- 「导出存档」默认下载到浏览器下载目录；放到仓库根目录也不会进 git（`.gitignore` 已忽略
  `星布谷地种花清单_*.json`）。
- 换电脑 / 清缓存 / 换浏览器前记得导出；换浏览器后用「导入存档」恢复。
- 鱼的 CSV / JSON 是静态数据，不涉及进度。

## 重新生成

```bash
# 花：重抠图标 + 重写 data.js，再打包单文件
cd 种花清单/src/tools
python build_assets.py
python build_single.py

# 鱼：从 BWIKI 重新抓取（只依赖 Python 标准库）
cd 鱼类图鉴
python crawl_fish.py
```

友邻礼物是静态资料，没有构建步骤。

## 来源与版权

- 鱼类数据：[星布谷地 BWIKI](https://wiki.biligame.com/xbgd/)（文本 CC BY-SA 4.0）。
- 友邻礼物：B 站专栏「星布谷地友邻礼物一览」（作者 安瑾年ovo，cv54249942）。
- 花园配方：综合 BWIKI 与玩家攻略图整理，2026-12 已逐条核对。
- 游戏：《星布谷地》© 米哈游 / HoYoverse；图标、图片版权归游戏方与原作者。

各板块的详细说明见子目录里的 README / HANDOFF。
