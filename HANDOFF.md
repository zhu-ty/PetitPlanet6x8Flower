# HANDOFF · 星布谷地资料库

> 给下一个 session / agent 的交接文档。
> 仓库里有五个互不依赖的静态板块，读完这一篇就能找到对应的文件和改法。

---

## 0. TL;DR

- 仓库：**`zhu-ty/PetitPlanet6x8Flower`**，纯静态资料，没有后端、没有依赖服务。
- 根目录 **`index.html`** 是导航页，五个板块都从它点进去；桌面/收藏夹放这一个快捷方式即可。
- 五个文件夹：
  1. **`种花清单/`**：14 种花 × 51 组合的打勾网页 + 24 种成品速查 + 稀有度/采摘提示；
  2. **`生物图鉴/`**：317 种生物（水生 139 / 陆生 96 / 海岸 82，含 50 种春季未开放）的游戏图鉴分组顺序 / 收集进度 / 条件筛选页 + 图标 + CSV/JSON/Markdown + 抓取脚本；
  3. **`友邻礼物/`**：12 位友邻的生日、喜爱、好感、讨厌（一图流 + 文字版 + 12 张原图）；
  4. **`星海旅行/`**：36 座星屿的资料 + 一次性宝箱/创想卡打勾 + 地图 / 路线 / FAQ；
  5. **`食谱/`**：160 道菜 + 食材品质 / 菜肴稀有度 + 升阶 / 盛宴 / 失败产物 + 做过追踪。
- **分发用打包**：双击根目录 `一键打包.bat`，生成 `打包版/`（导航页 + 五个单文件页面摊平，
  链接自动去掉子文件夹前缀）；`打包版/` 被 `.gitignore` 忽略，可随时重建。
- 全仓库相对路径、无密钥；根目录的 `星布谷地种花清单_*.json`、`星布谷地生物图鉴_*.json`、`星海旅行_一次性宝箱_*.json` 和 `星布谷地食谱_进度_*.json`
  是本地存档，已被 `.gitignore` 忽略。
- 花需要 Python + Pillow + numpy；生物需要 Python + Pillow（图标转 WebP）；星海和食谱只依赖 Python 标准库；友邻礼物是静态文件。

---

## 1. 目录结构

```
星布谷地花朵/
├── README.md                       # 仓库总览（五个入口）
├── HANDOFF.md                      # 本文件
├── index.html                      # 导航页：五个板块入口（桌面只放这一个）
├── 一键打包.bat / pack.ps1          # 生成「打包版」文件夹（分发用）
├── .gitignore / .gitattributes
├── 种花清单/                        # 花
│   ├── 星布谷地种花清单.html         # 【产物】唯一要打开的网页，0.86 MB 自包含
│   ├── 原图/                        # 攻略原图 1、2（重抠图标才用）
│   ├── README.md                   # 使用说明
│   ├── HANDOFF.md                  # 花板块的详细技术文档（数据模型/布局/坑）
│   └── src/                        # 源码：index.html / style.css / app.js / data.js / icons/ / tools/
├── 生物图鉴/                        # 水生 / 陆生 / 海岸全部生物
│   ├── 星布谷地生物图鉴.html          # 单文件入口（约 3.4 MB，CSS/JS/317 图标内联）
│   ├── index.html / style.css / app.js / data.js
│   ├── icons/                        # 317 个 WebP 图标（生成物）
│   ├── creatures.json / creatures.csv / 生物图鉴.md
│   ├── crawl_creatures.py            # 抓取 + 图标 + 数据 / Markdown 生成
│   ├── tools/build_single.py         # 打包单文件
│   └── README.md / HANDOFF.md
├── 友邻礼物/                        # 好感度
│   ├── 星布谷地友邻礼物一览.html     # 一图流（缩略图内联）
│   ├── 星布谷地友邻礼物一览.md       # 文字版
│   ├── images/01.png ~ 12.png      # 12 张原始攻略图（约 29 MB）
│   └── README.md
├── 星海旅行/                        # 星海
│   ├── 星海旅行手册.html            # 【产物】单文件版，约 289 KB
│   ├── index.html                  # 文件夹版入口
│   ├── style.css / app.js / data.js
│   ├── assets/map-hx|tf|mx.webp    # 三张地图
│   ├── 攻略原图/                    # 5 张原始攻略图
│   ├── tools/build_single.py       # 打包单文件
│   └── README.md / HANDOFF.md
├── 食谱/                            # 食谱 / 烹饪
│   ├── 星布谷地食谱图鉴.html        # 单文件版（约 934 KB，160 个图标内联）
│   ├── index.html / style.css / app.js / data.js
│   ├── icons/                       # 160 个 WebP 图标
│   ├── 攻略原图/                    # 6 张原始攻略图
│   ├── source/wiki_pages.json       # 160 个菜肴页 wikitext 快照
│   ├── source/wiki_food.tsv         # Wiki 153 条原始表（风味回退）
│   ├── tools/make_data.py           # pages JSON → data.js
│   ├── tools/build_single.py        # 打包单文件
│   └── README.md / HANDOFF.md
└── 星布谷地种花清单_*.json          # 本地存档（git 忽略，不提交）
```

---

## 2. 五个板块的要点

### 2.1 种花清单（花）

- **入口**：`种花清单/星布谷地种花清单.html`（单文件，CSS/JS/93 个图标全内联）。
- **数据**：`src/data.js` 由 `src/tools/build_assets.py` 生成：
  - 51 个杂交组合 + 93 个花色（`hybrid` / `quality` 自动推导）；
  - 24 个最终产物（`finals`），按品种分组；
  - `quality`：0 白 / 1 蓝 / 2 紫 / 3 金（子代 = max(亲本) + 1）。
- **页面**：8×6 种植区 + 第 9 行矮牵牛额外区（共 51 格 / 204 株）、14 行「还差的花」（空行 = 原料已齐）、
  成品速查静态清单；杂交花原料带「勿」角标，等号右边的成品带「成」角标，所有图标左上角有稀有度圆点。
  矮牵牛 3 条配方游戏未公布、全网只有 GameWith 一个源头，页面上已注明「玩家整理，暂无实测」。
- **存档**：localStorage key `xbgd-flower-checklist-v1`，内容 `{ v, checks, savedAt }`；
  `harvest` 已废弃，旧存档里的该字段会被忽略。
- **构建**：

  ```bash
  cd 种花清单/src/tools
  python build_assets.py    # 重抠图标 + 重写 data.js
  python build_single.py    # 重新打包 种花清单/星布谷地种花清单.html
  ```

- 详细的数据模型、布局表、踩坑记录都在 **`种花清单/HANDOFF.md`**。

### 2.2 生物图鉴（水生 / 陆生 / 海岸）

- **入口**：`生物图鉴/星布谷地生物图鉴.html`（单文件约 3.4 MB，CSS/JS/317 个图标全部内联）；
  文件夹版 `生物图鉴/index.html`。
- **数据**：317 种生物（水生 139 / 陆生 96 / 海岸 82；稀有度白 81 / 紫 151 / 金 85；
  沐雪季限定 48；春季未开放 50），来自 BWIKI「生物筛选 / 生物」+ 49 个隐藏春季页。
  `creatures.csv` 可直接用 Excel 打开，`creatures.json` 含全部字段（描述 / 售价 / 尺寸 / 收藏积分 /
  科普 / 首次捕获 / 星屿分布 / 用途 / 解锁小栖地 / 相关友邻 / `availability` / `wikiHidden` 等）。
- **游戏图鉴**：按游戏万象收藏的 27 个套组顺序 + 组内编号排列（顺序/标签来自 BWIKI
  `MediaWiki:XbgdCodex.js` 的 `GROUP_ORDER` / `CREATURE_TAGS`），支持打勾收集、组/总进度、
  搜索、状态筛选、折叠分组；**用户明确不要剪影模式**，所有生物默认完整显示。
- **春季系列**：`春水鱼游` 19 / `滩岸铺春` 14 / `虫鸣春晓` 17，共 50 种计入总图鉴；
  其中 49 条来自 BWIKI 2026-12-14 暂时隐藏的 `__NOINDEX__` 页面（wikitext 带 `<!-- {{生物 ...}} -->`），
  图标来自 `File:<名称>.png`；页面以 `🌸 春季未开放` 角标标识，全生物速查支持按开放状态筛选。
- **全生物速查**：搜索 + 类别 / 类型 / 细分 / 稀有度 / 开放状态 / 季节 / 时间 / 天气 / 产地 / 出没地 /
  体型 / 分组 / 状态筛选 + 排序；点卡片弹窗看完整资料。
- **存档**：localStorage key `xbgd-creature-found-v1`，导出文件名
  `星布谷地生物图鉴_YYYYMMDD-HHMM.json`（已加入 `.gitignore`），支持导入 / 清空。
- **抓取 + 打包**：

  ```bash
  cd 生物图鉴
  python crawl_creatures.py          # 需 Pillow；抓列表 + 49 隐藏春季页 + 详情 + 语义反查 + 图标，约 1~2 分钟
  python tools/build_single.py       # 打包 星布谷地生物图鉴.html
  ```

- **坑**：BWIKI 编号不是全局唯一（页面用 `(编号, 名称)` 稳定排序，名称是唯一键）；陆生没有体型字段；
  `{{颜色|...}}` 嵌套模板要用括号平衡解析；49 个春季页被 `__NOINDEX__` + HTML 注释隐藏（`fetch_templates`
  直接按名称抓 wikitext，`extract_template` 可从注释里取模板）；详情与技术要点见
  **`生物图鉴/README.md` / `生物图鉴/HANDOFF.md`**。

### 2.3 友邻礼物（好感度）

- **入口**：`友邻礼物/星布谷地友邻礼物一览.html`（缩略图内联，双击即看）。
- **内容**：12 位友邻的生日（诺森/禾夏/塔法/帕沙）、喜爱、好感标签、讨厌。
- **文件**：文字版 `.md`、12 张原始攻略图 `images/`。
- **来源**：B 站专栏「星布谷地友邻礼物一览」（安瑾年ovo，cv54249942）。
- 静态资料，没有构建步骤；换图/改字直接替换文件。

### 2.4 星海旅行（星海）

- **入口**：`星海旅行/星海旅行手册.html`（单文件，地图内联，约 289 KB）；
  文件夹版 `星海旅行/index.html`。
- **数据**：`data.js` 手写维护，没有生成脚本：
  - 36 座星屿（禾夏 H83 / 塔法 T31 / 沐雪季 H84 各 12 座）；
  - 每座岛：类型、星海花（普通 + 丰富 / 丰饶花色）、树/作物、普通/丰富生物数量、花种、一次性宝箱里的创想卡；
  - 32 张一次性创想卡（沐雪季 4 座岛没有卡，只给花种）；
  - 路线 3 组、区域专属生物 12 行、FAQ 13 条。
- **交互**：勾选「一次性宝箱」= 这个岛已经开过（每个岛只能开一次）；
  localStorage key `xbgd-starsea-opened-v1`，支持导出 / 导入 JSON。
- **打包**：

  ```bash
  cd 星海旅行/tools
  python build_single.py     # 重新生成 星海旅行/星海旅行手册.html
  ```

- 已知差异（双滩/心海、蓝鳍、七彩水晶旗、沐雪 2 张挂画等）和完整数据说明见
  **`星海旅行/README.md` / `星海旅行/HANDOFF.md`**。

### 2.5 食谱图鉴（烹饪）

- **入口**：`食谱/星布谷地食谱图鉴.html`（单文件约 934 KB，160 个图标内联）；
  文件夹版 `食谱/index.html`。
- **数据**：`data.js` 由 `tools/make_data.py` 从 `source/wiki_pages.json`（160 个菜肴页）生成：
  - 160 道 = 普通 119 + 秘制 21 + 什锦 9 + 盛宴 8 + 失败产物 3；
  - 每道：稀有度、难度、类别、厨具、Lv、食材、品质要求、力气、效果、风味；
  - 事件关系：43 条概率升阶、8 种盛宴按分类映射、3 种失败产物按厨具映射。
- **品质规则**：Wiki 原文「紫色、金色底的食材需要对应品质」；`/` 表示任选其一；
  页面另标菜肴自身稀有度（白/蓝/紫/金），与食材要求分开。
- **交互**：类别 / 难度 / 品质 / 厨具 / 效果筛选、搜索、排序、只看没做过；
  勾选「做过这道菜」存 localStorage（key `xbgd-recipe-cooked-v1`），支持导出 / 导入 JSON。
- **构建**：

  ```bash
  cd 食谱/tools
  python make_data.py      # source/wiki_pages.json → data.js
  python build_single.py   # 打包 食谱/星布谷地食谱图鉴.html
  ```

- 160 道的分类、升阶 / 盛宴 / 失败规则见
  **`食谱/README.md` / `食谱/HANDOFF.md`**。

### 2.6 一键打包（分发）

- **入口**：根目录 `一键打包.bat`（内部调用同目录 `pack.ps1`）。
- **产物**：根目录 `打包版/` —— 导航页 `index.html` + 五个单文件页面放在同一层，
  导航页里 `种花清单/星布谷地种花清单.html` 这类链接会被改写成 `星布谷地种花清单.html`；
  最后压成 `打包版/星布谷地攻略_bySK.zip`（6 个 html 在 zip 根目录，无外层文件夹）。
- **做法**：`pack.ps1` 直接从根 `index.html` 里读所有 `href=".../*.html"`，逐个
  `Copy-Item` 到 `打包版/`，再用正则把 href 里的子文件夹前缀去掉，最后校验每个链接
  都能在 `打包版/` 里找到对应文件（缺文件报错退出）；收尾用 `Compress-Archive
  -CompressionLevel Optimal` 把这 6 个文件压成 `星布谷地攻略_bySK.zip`（zip 内不带目录）。
  中文名会带 UTF-8 标志位，Windows 资源管理器 / Expand-Archive / tar 解压都正常。
- **注意**：
  - 每次运行会先 `Remove-Item -Recurse` 掉旧的 `打包版/`；
  - 输出目录写在 `.gitignore` 里（`打包版/`），脚本本身进仓库；
  - `一键打包.bat` 是纯 ASCII + CRLF（`.gitattributes` 里锁了 `*.bat text eol=crlf`），
    `pack.ps1` 存成 UTF-8 **带 BOM**，否则 PowerShell 5.1 会把中文文件夹名读成乱码；
  - 新增板块时只要在根 `index.html` 里加一张卡片，打包脚本会自动带上。

---

## 3. 通用约定

1. 五个板块都**不引入 CDN / 外链字体 / 外部脚本**，图片要么内联要么相对路径。
2. 根目录的 `星布谷地种花清单_*.json`、`星布谷地生物图鉴_*.json`、`星海旅行_一次性宝箱_*.json`、
   `星布谷地食谱_进度_*.json` 是用户本地存档，**不要提交**；`.gitignore` 已忽略。
3. `*.png` 等在 `.gitattributes` 里按 binary 处理；友邻礼物的 29 MB 图片是仓库的一部分，不要误删。
4. 中文文件夹名是有意保留的（用户日常直接点），不要改成英文缩写。
5. 花板块的 `src/data.js`、`src/icons/` 是生成物，改数据请改 `build_assets.py` 再重跑。
6. 生物的 `data.js` / `icons/` / `creatures.*` / `生物图鉴.md` 是生成物，改抓取逻辑请改 `crawl_creatures.py` 重跑；改页面请改 `index.html` / `style.css` / `app.js` 后跑 `tools/build_single.py`。
7. 星海的 `data.js` 是手写数据源（没有生成脚本），改完直接跑 `tools/build_single.py` 打包。
   地图来自攻略图裁剪，别把它当成游戏原图。
8. 食谱的 `data.js` 是生成物（`tools/make_data.py` 解析 `source/wiki_pages.json`，`source/wiki_food.tsv` 作为风味回退）；
   改菜谱请改快照 / 脚本后重跑，再跑 `tools/build_single.py`。图标已下载，脚本不联网。

---

## 4. 验证

本机 **Edge 升到 159 后 `--headless` 不再输出 dump-dom / 截图**（退出码 0 但无内容）；
用 Chrome 159 的同参数即可：

```powershell
$chrome="C:\Program Files\Google\Chrome\Application\chrome.exe"

# 花：应看到 51 格 / 204 个复选框 / 24 个 .final-item / 14 行统计
& $chrome --headless=new --disable-gpu --virtual-time-budget=5000 --dump-dom `
  "file:///<仓库>/种花清单/星布谷地种花清单.html" > flower.html

# 生物：应渲染 139 个 .tile.js-tile（默认水生物）+ 317 个 .card.js-card + 27 行 .gl-row
& $chrome --headless=new --disable-gpu --virtual-time-budget=6000 --dump-dom `
  "file:///<仓库>/生物图鉴/index.html" > creatures.html
# 注意：PowerShell 里 Chrome 输出中文可能被截断为 0 字节，可改用 cmd /c "... > dump.html"

# 友邻：应渲染 12 位友邻的卡片
& $chrome --headless=new --disable-gpu --virtual-time-budget=5000 --dump-dom `
  "file:///<仓库>/友邻礼物/星布谷地友邻礼物一览.html" > gifts.html

# 星海：应渲染 36 张岛卡片 + 13 条 FAQ + 12 行专属生物
& $chrome --headless=new --disable-gpu --virtual-time-budget=6000 --dump-dom `
  "file:///<仓库>/星海旅行/index.html" > sea.html

# 食谱：应渲染 160 张卡片 + 160 个图标
& $chrome --headless=new --disable-gpu --virtual-time-budget=7000 --dump-dom `
  "file:///<仓库>/食谱/index.html" > recipes.html
```

已验证（2026-12）：

- 花：51 格 / 204 复选框 / 24 成品 / 14 行统计（空行正常）；稀有度 42 白 28 蓝 16 紫 7 金
  （矮牵牛 2026-12-30 新增：3 格排在第 9 行，配方无实测依据，用 白+紫→浅紫 一说）；
  旧存档 115 株 / 24 格在新路径下正常恢复（file:// localStorage 跨目录共享）。
- 生物：317 个卡片正常渲染（139 水生 tile / 317 速查卡片 / 27 套组说明）；单文件 3.4 MB、456 张图全部内联、0 外链；
  收集打勾 / 搜索 / 开放状态筛选（春季 50 / 已开放 267）/ 弹窗 / 导入导出 / 清空自测通过；
  组头「全选 / 取消全选」自测通过（9 只整组标记、只作用于筛选后显示的条目、不误触折叠）。
- 生物速查多选筛选：10 个下拉面板、同项取并集 / 跨项取交集（冬季 34、冬季+春季 38、再叠夜晚 6）、
  全选 / 清空 / 重置、分组带分类前缀、开放状态勾满两个 = 不过滤、面板不超出视口，均通过。- 友邻：12 位友邻正常渲染，缩略图内联。
- 星海：36 张卡片 / 32 张创想卡 / 13 条 FAQ；勾选、筛选、地图、单文件版（289 KB，0 外链）均正常。
- 食谱：160 张卡片 / 160 个图标 / 160 个稀有度圆点；类别 119/21/9/8/3、品质 67/63/30；
  43 条升阶、8 种盛宴、3 种失败产物；勾选、导入导出、单文件版（934 KB，0 外链）均正常。
- 打包：跑完 `一键打包.bat`，`打包版/` 有 6 个页面（`index.html` + 5 个单文件页面，共 5.9 MB）
  + `星布谷地攻略_bySK.zip`（约 4.1 MB，zip 根目录 6 个 html、无外层文件夹、UTF-8 文件名标志位）；
  导航页 5 张卡片、0 个子文件夹链接、0 外链，5 个 href 全部指向真实文件；解压后与原文件逐字节一致。

---

## 5. 路径变更记录（重要）

2026-12 做了一次仓库整理：把原来散在根目录的花项目收进 **`种花清单/`**，
鱼和友邻分别放到 **`鱼类图鉴/`**、**`友邻礼物/`**。

2026-12 又把 **`鱼类图鉴/`** 扩展为 **`生物图鉴/`**（覆盖水生 / 陆生 / 海岸全部生物；后续补入春季系列后共 317 种）：

- 入口从 `鱼类图鉴/fish.html` 变为 `生物图鉴/星布谷地生物图鉴.html`；
- 旧鱼类页面没有收集进度，所以改名不涉及进度迁移；种花 / 星海进度不受影响；
- 注意各子目录文档里的旧称呼已同步更新。

- 花的单文件路径从 `星布谷地种花清单.html` 变成了 `种花清单/星布谷地种花清单.html`。
- **进度不受影响**：`file://` 的 localStorage 在同一浏览器里是共享的，换目录后仍能读到
  `xbgd-flower-checklist-v1`（已实测 115 株 / 24 格）。
- 旧的导出 JSON 仍可导入；`harvest` 字段会被忽略。
- 如果用户桌面有旧快捷方式，需要改成新路径。

---

## 6. 已知坑

- **file:// 限制**：localStorage 在 Edge/Chrome 的 `file://` 下可用；微信/QQ 内置浏览器可能不持久、下载会被拦。
- **微信里分享**：单文件花网页能看，但想稳定保存进度建议“用其他浏览器打开”。
- **生物抓取**：BWiki 有 WAF，必须带 `Referer`；列表页或详情页结构变了要调整选择器；`{{颜色|...}}` 嵌套模板要用括号平衡解析；图标需 Pillow 转 WebP。
- **友邻图片较大**：`images/` 约 29 MB，clone 会慢一些；不要随手 `git add` 新的原图（先确认大小）。
- **花的图标是 2 倍图**（40px 源 → 80px），高分屏才不糊；别批量缩成 1 倍。
- **成品速查是静态清单**：不要加回 checkbox / harvest 收集进度（用户明确不需要）。
- **存档命名**：导出文件名是 `星布谷地种花清单_YYYYMMDD-HHMM.json`，`.gitignore` 按这个前缀忽略。
- **星海数据是玩家整理**：地图、宝箱内容、创想卡分布来自攻略图 + BWIKI + 木木；
  双滩/心海、蓝鳍/蓝旗、七彩水晶旗岛屿、沐雪季 2 张挂画等差异都记录在 `星海旅行/README.md`，
  改动前先核对，不要当成官方数据。
- **食谱有两套品质概念**：食材要求（紫/金）与菜肴自身稀有度（白/蓝/紫/金）分开显示；
  Wiki 原文只说「紫色、金色底的食材需要对应品质」，没写是否可用更高品质替代。
  失败产物 Wiki 标为白色，但图标是紫色——图标配色不代表稀有度。
- **食谱的升阶 / 盛宴 / 失败**：升阶目标来自各菜页 `概率升阶`；盛宴按菜品分类映射；
  失败产物按厨具映射。改数据前先核对 `source/wiki_pages.json`。

---

## 7. 来源

- 生物数据：[星布谷地 BWIKI](https://wiki.biligame.com/xbgd/)「生物筛选 / 生物」页（CC BY-SA 4.0）；图鉴分组顺序 / 标签取自 `MediaWiki:XbgdCodex.js`。
- 友邻礼物：B 站专栏（安瑾年ovo，cv54249942）。
- 星海旅行：BWIKI 「星海旅行 / 星屿一览」、木木星海地图、GameWith、米游社路书 + 玩家攻略图。
- 食谱：B 站「星布谷地食谱图鉴汇总」（黑龙--尼德霍格）+ BWIKI 菜肴 / 食物筛选 / 烹饪；品质按食材名整理。
- 花的配方：BWIKI + 玩家攻略图，2026-12 逐条核对（见 `种花清单/HANDOFF.md`）。
- 游戏：《星布谷地》© 米哈游 / HoYoverse。
