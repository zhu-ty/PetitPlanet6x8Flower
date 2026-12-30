# 星布谷地资料库（Petit Planet）

五个板块，全部是本地静态资料，双击 HTML 就能看：

| 目录 | 内容 | 入口 |
|---|---|---|
| `种花清单/` | 14 种花、51 个杂交组合（8×6 + 矮牵牛 3 格）的种花打勾页；24 种成品速查；稀有度与采摘提示 | `种花清单/星布谷地种花清单.html` |
| `生物图鉴/` | 317 种生物（水生 139 / 陆生 96 / 海岸 82，含 50 种春季未开放）：游戏图鉴分组顺序、组内一键全选、收集进度、多选条件筛选（类型 / 季节 / 分组… 可勾多个）、图标、CSV / JSON / Markdown | `生物图鉴/星布谷地生物图鉴.html` |
| `友邻礼物/` | 12 位友邻的生日、喜爱、好感偏好、讨厌 | `友邻礼物/星布谷地友邻礼物一览.html` |
| `星海旅行/` | 36 座星屿、一次性宝箱 / 创想卡追踪、地图、图鉴路线、FAQ | `星海旅行/星海旅行手册.html` |
| `食谱/` | 160 道菜（普通 119 / 秘制 21 / 什锦 9 / 盛宴 8 / 失败 3）、食材品质 & 菜肴稀有度、升阶 / 盛宴 / 失败产物、做过追踪 | `食谱/星布谷地食谱图鉴.html` |

## 快速打开

- **导航页**：根目录 `index.html`（五个板块的入口，桌面只放这一个快捷方式即可）
- **种花**：`种花清单/星布谷地种花清单.html`（推荐 Chrome / Edge）
- **生物**：`生物图鉴/星布谷地生物图鉴.html`（推荐 Chrome / Edge）
- **友邻**：`友邻礼物/星布谷地友邻礼物一览.html`
- **星海**：`星海旅行/星海旅行手册.html`
- **食谱**：`食谱/星布谷地食谱图鉴.html`

## 一键打包（发给朋友用）

双击 **`一键打包.bat`**（或右键 `pack.ps1` →「使用 PowerShell 运行」），会在根目录重新生成
**`打包版/`**：导航页 `index.html` + 五个单文件页面**摊平在同一层**，导航页里的
`种花清单/星布谷地种花清单.html` 这类子文件夹链接会自动改成 `星布谷地种花清单.html`。
最后再把这 6 个页面压成 **`打包版/星布谷地攻略_bySK.zip`**（解压出来就是这堆 html，没有多余目录），
发朋友直接发这个 zip；整个文件夹拷到 U 盘也能直接用，不需要带源码和 `icons/`。

- 每次运行先清空旧的 `打包版/`（旧的 zip 也一起清掉），不用手动删；
- 链接列表直接从根目录导航页里读，新板块加了链接会自动带上；
- 打包后会逐个检查链接是否真的指向存在的文件，缺文件直接报错；
- `打包版/` 已写进 `.gitignore`，不进仓库；`一键打包.bat` / `pack.ps1` 留在仓库里。

## 目录结构

```
星布谷地花朵/
├── README.md / HANDOFF.md          # 本文件与总交接
├── index.html                       # 导航页（五个板块入口）
├── 一键打包.bat / pack.ps1          # 生成「打包版」（分发用，输出不进仓库）
├── .gitignore / .gitattributes
├── 种花清单/                        # 花杂交
│   ├── 星布谷地种花清单.html
│   ├── 原图/                        # 两张攻略原图（重抠图标时才用）
│   ├── src/                        # 源码、图标、构建脚本
│   └── README.md / HANDOFF.md
├── 生物图鉴/                        # 水生 / 陆生 / 海岸全部生物
│   ├── 星布谷地生物图鉴.html        # 单文件入口（CSS/JS/图标内联）
│   ├── index.html / data.js / app.js / style.css
│   ├── icons/                       # 317 个 WebP 图标（生成物）
│   ├── creatures.json / creatures.csv / 生物图鉴.md
│   ├── crawl_creatures.py           # 抓取 + 图标 + 数据 / Markdown 生成
│   ├── tools/build_single.py        # 打包单文件
│   └── README.md / HANDOFF.md
├── 友邻礼物/                        # 好感度
│   ├── 星布谷地友邻礼物一览.html / .md
│   ├── images/01~12.png
│   └── README.md
├── 星海旅行/                        # 星海
│   ├── 星海旅行手册.html            # 单文件版（地图内联）
│   ├── index.html / data.js / app.js / style.css
│   ├── assets/map-*.webp
│   ├── 攻略原图/                    # 5 张原始攻略图
│   ├── tools/build_single.py
│   └── README.md / HANDOFF.md
├── 食谱/                            # 食谱 / 烹饪
│   ├── 星布谷地食谱图鉴.html        # 单文件版（160 个图标内联）
│   ├── index.html / data.js / app.js / style.css
│   ├── icons/                       # 160 个 WebP 图标
│   ├── 攻略原图/                    # 6 张原始攻略图
│   ├── source/wiki_pages.json       # 160 个菜肴页 wikitext 快照
│   ├── source/wiki_food.tsv         # Wiki 153 条原始表（风味回退）
│   ├── tools/make_data.py           # pages JSON → data.js
│   ├── tools/build_single.py        # 打包单文件
│   └── README.md / HANDOFF.md
└── 星布谷地种花清单_*.json          # 本地存档（被 .gitignore 忽略）
```

## 存档

- **种花进度**存在浏览器 localStorage（key `xbgd-flower-checklist-v1`），关掉再打开还在。
- 「导出存档」默认下载到浏览器下载目录；放到仓库根目录也不会进 git（`.gitignore` 已忽略
  `星布谷地种花清单_*.json`）。
- 换电脑 / 清缓存 / 换浏览器前记得导出；换浏览器后用「导入存档」恢复。
- **生物收集进度**存在 localStorage（key `xbgd-creature-found-v1`），同样支持导出 / 导入
  （文件名 `星布谷地生物图鉴_YYYYMMDD-HHMM.json`，已在 `.gitignore` 里忽略）。
- 鱼的 CSV / JSON 是静态数据，不涉及进度。
- **星海宝箱进度**存在 localStorage（key `xbgd-starsea-opened-v1`），同样支持导出 / 导入；
  导出的 `星海旅行_一次性宝箱_*.json` 也已在 `.gitignore` 里忽略。
- **食谱「做过」进度**存在 localStorage（key `xbgd-recipe-cooked-v1`），同样支持导出 / 导入；
  导出的 `星布谷地食谱_进度_*.json` 也已在 `.gitignore` 里忽略。

## 重新生成

```bash
# 花：重抠图标 + 重写 data.js，再打包单文件
cd 种花清单/src/tools
python build_assets.py
python build_single.py

# 生物：从 BWIKI 重新抓取全部 317 种生物（含 49 个春季隐藏页）+ 图标 + 语义反查，再打包单文件（需要 Pillow）
cd 生物图鉴
python crawl_creatures.py
python tools/build_single.py

# 星海：重新打包单文件（地图内联）
cd 星海旅行/tools
python build_single.py

# 食谱：从 Wiki 快照重写 data.js，再打包单文件
cd 食谱/tools
python make_data.py
python build_single.py
```

友邻礼物是静态资料，没有构建步骤。

## 来源与版权

- 生物数据：[星布谷地 BWIKI](https://wiki.biligame.com/xbgd/)「生物筛选 / 生物」页（文本 CC BY-SA 4.0）；
  图鉴分组顺序 / 标签取自 BWIKI `MediaWiki:XbgdCodex.js` 的 `GROUP_ORDER` / `CREATURE_TAGS`；
  春季 49 种来自 BWIKI 暂时隐藏的页面原始 wikitext 与 `File:` 图标。
- 友邻礼物：B 站专栏「星布谷地友邻礼物一览」（作者 安瑾年ovo，cv54249942）。
- 星海旅行：BWIKI「星海旅行 / 星屿一览」+ 木木星海地图 + 玩家攻略图（小铭同学 qaQ233 等）。
- 食谱：B 站「星布谷地食谱图鉴汇总」（黑龙--尼德霍格）+ BWIKI 菜肴 / 食物筛选 / 烹饪；品质要求按 Wiki 食材名整理。
- 花的配方：综合 BWIKI 与玩家攻略图整理，2026-12 已逐条核对。
- 游戏：《星布谷地》© 米哈游 / HoYoverse；图标、图片版权归游戏方与原作者。

各板块的详细说明见子目录里的 README / HANDOFF。
