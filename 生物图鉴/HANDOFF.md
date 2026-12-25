# HANDOFF · 星布谷地生物图鉴

> 给下一个 session / agent 的交接文档。
> 原「鱼类图鉴/」板块已扩展为「生物图鉴/」，覆盖水生 / 陆生 / 海岸全部 268 种生物。

---

## 0. TL;DR

- 目录：`生物图鉴/`（原名 `鱼类图鉴/`，2026-12 扩展并改名；入口文件改为 `星布谷地生物图鉴.html`）。
- 入口：
  - 单文件版 **`星布谷地生物图鉴.html`**（约 2.7 MB，CSS / JS / 268 个 192px WebP 图标全部内联，双击即用）；
  - 文件夹版 `index.html`（依赖 `data.js` / `app.js` / `style.css` / `icons/`）。
- 数据：268 种生物（水生 120 / 陆生 80 / 海岸 68），来源 BWIKI。
- 核心功能：
  1. **游戏图鉴** 页签：按游戏万象收藏的 **25 个套组顺序 + 组内编号** 排列，带组进度 / 总进度，可打勾收集；
  2. **全生物速查** 页签：全部字段搜索 + 多条件筛选（类别 / 类型 / 细分 / 稀有度 / 季节 / 时间 / 天气 / 产地 / 出没地 / 体型 / 分组 / 状态）+ 排序；
  3. **说明 / 来源** 页签：分组来源、字段读法、收藏积分规则、存档说明。
- 存档：localStorage key `xbgd-creature-found-v1`，支持导出 / 导入 JSON、清空。
- 注意：**不要加回「剪影模式」**（用户明确说游戏里那个难用，本项目全显示即可）。

---

## 1. 文件与职责

```
生物图鉴/
├── 星布谷地生物图鉴.html      # 【产物】单文件版，tools/build_single.py 生成
├── index.html                 # 开发版入口（手写）
├── style.css                  # 样式（手写）
├── app.js                     # 渲染 / 筛选 / 收集 / 弹窗 / 导入导出（手写）
├── data.js                    # 【生成物】window.CREATURE_DATA = {...}
├── icons/                     # 【生成物】268 个 WebP（192×192 RGBA）
├── creatures.json             # 【生成物】全量结构化数据（含 meta / groups / creatures）
├── creatures.csv              # 【生成物】Excel 可直接打开（UTF-8 with BOM）
├── 生物图鉴.md                 # 【生成物】游戏分组顺序清单 + 全表 + 星屿分布
├── crawl_creatures.py         # 【生成源码】抓取 + 语义反查 + 图标处理 + 全部数据产物
├── tools/
│   └── build_single.py        # 打包单文件（内联 CSS/JS/图标）
├── README.md
└── HANDOFF.md
```

旧 `crawl_fish.py` / `fish.html` / `fish.json` / `fish.csv` / `鱼类图鉴.md` 已删除，被上述文件取代。

---

## 2. 数据来源与抓取流程（crawl_creatures.py）

1. **列表页** `https://wiki.biligame.com/xbgd/生物筛选`
   - 抓 `tr.divsort.xbgd-collect-row`，共 268 条；
   - `data-param1` 类别（水生 / 陆生 / 海岸），`param2` 类型，`param3` 细分，`param4` 稀有度（1/4/5），`param5` 出没地，`param6` 出没时间，`param7` 活跃天气，`param8` 活跃季节，`param9` 产地，`param10` 图鉴分组，`param11` 展台，`param12` 展台分区，`param14` 相关友邻提示（如 伊佐奇），`param15` 不可烹饪；
   - 图标取 `<img>` 的 `srcset` 里 `2x`（192px），没有就 1.5x / src。
2. **详情页模板**：MediaWiki API `action=query&prop=revisions`，每批 25 个，抓 `{{生物 ...}}`。
   - 注意用**括号平衡**解析模板（`描述` 里可能嵌套 `{{颜色|高亮|有毒}}`，非贪婪正则会截断）；
   - `clean_wiki` 会把 `{{颜色|...|X}}` -> `X`、`[[a|b]]` -> `b`、`<br>` -> `\n`。
3. **图鉴分组元数据**：抓 `MediaWiki:XbgdCodex.js` 原始 JS，正则取 `GROUP_ORDER` 与 `CREATURE_TAGS`（合法 JSON）。
   - `GROUP_ORDER` 值形如 `[-10, 94007]`，用于套组排序；
   - `CREATURE_TAGS` 是套组标签（如 `["全年","全星系","淡水区域"]`）；沐雪季套组不在 tags 里，页面兜底加 `沐雪季限定`。
4. **语义查询**（`action=ask`）：
   - `[[制作材料::+]]|?制作材料` -> 制作用途；`[[食材::+]]|?食材` -> 烹饪用途；
   - `[[分类:小栖地]]|?解锁生物|?吸引生物|?解锁等级|?前置小栖地` -> 解锁 / 吸引小栖地；
   - `[[分类:友邻]]|?喜爱` -> 相关友邻。
5. **图标**：下载 192px PNG -> Pillow 转 RGBA WebP（quality 82，method 4）存 `icons/<名称>.webp`（文件名做 Windows 非法字符替换）。
6. **排序**：
   - 套组：`category` 顺序 `水生生物 → 陆生生物 → 海岸生物`，同类别内按 `GROUP_ORDER` 的 `[a,b]` 元组升序；
   - 组内：`(no, name)` 升序（对齐 BWIKI 图鉴页按编号排序的稳定结果）。
7. **收藏积分**按 `模板:生物` 规则依稀有度计算：
   - 稀有度 1（白）：5/8/10，合计 23；
   - 稀有度 3/4（蓝/紫）：10/16/20，合计 46（当前没有蓝色）；
   - 稀有度 5（金）：30/48/60，合计 138。
8. 输出 `data.js` / `creatures.json` / `creatures.csv` / `生物图鉴.md`。
   - `creatures.json` 结构：`{version, meta, groups, groupOrder, groupTags, creatures}`；
   - 每条生物字段：`name, category, type, subtype, no, rarity, rarityName, rarityStars, group, groupIndex, order, desc, obtain, obtainParts, obtainNote, price, priceStars, length, size, season, time, weather, region, habitat, venue, venueZone, venueFull, collectionPoints{total,tiers}, scientificName, version, limited, cookingLimit, islands, islandsRaw, relatedItems, relatedFriends, uses{craft,cook}, unlockHabitats, attractHabitats, science, firstCatch, url, pageUpdated, icon`。

### 已知数据问题 / 坑

- **编号重复**：BWIKI 编号并非全局唯一（水生 120 条只有 102 个不同编号；陆生 / 海岸也有重复，多为冬季 / 沐雪 / 星屿新增）。页面用 `(no, name)` 保证稳定顺序，并以名称为唯一键；`生物图鉴.md` / 页面已说明「若游戏内实际顺序不同以游戏内为准」。
- **陆生没有体型**：80 种陆生 `/size` 为空，页面不显示体型行，只显示尺寸。
- **16 个详情页曾出现解析截断**：原因是 `{{颜色|高亮|...}}` 嵌套模板。现在 `extract_template` 做括号平衡，已修。
- **`GROUP_ORDER` 里还有菜肴分组**（炒菜、炖菜等），`build_groups` 只取实际出现在生物数据里的套组；`reservedGroups` 只保留 `春水鱼游` / `滩岸铺春` 两个生物类预留套组。
- **沐雪季分组 tags 为空**：`CREATURE_TAGS` 没写 4 个沐雪套组，前端 `currentGroupTags()` 在 `tags` 为空且名字含「沐雪」时补「沐雪季限定」。
- **用途反查数量少**：`制作材料` 命中 13 种、`食材` 命中 1 种（海胆），合计 14 种有用途，是 Wiki 语义数据本身的覆盖范围，不是漏抓。
- **图标完整性**：抓取结束会检查空图标；当前 268/268，总大小约 1.73 MB。
- 抓取有网络请求（约 268 详情 + 268 图标 + 语义查询），重新抓取约 1~2 分钟；已加 `time.sleep`，不要并发猛刷以防 BWiki WAF。

---

## 3. 页面行为（app.js）

- **全局状态**：`state.tab`、`state.found`（Set，名称）、`state.codex`、`state.wiki`、`state.modal`。
- **游戏图鉴**：
  - 分类按钮（显示 `已收集 / 总数`）切换 `state.codex.cat`；
  - 组按 `D.groups` 顺序渲染；组内用 `ALL.filter(...)` 保留全局顺序；
  - 搜索命中 `c._blob`（名字 / 编号 / 学名 / 描述 / 科普 / 首捕 / 分组 / 产地 / 星屿 / 类型 / 用途等，全部词都需命中）；
  - 状态筛选 全部 / 未收集 / 已收集；
  - 圆点 `.tile-check` 切换已收集；组头点击折叠（`state.codex.collapsed`）；卡片点击开弹窗。
- **全生物速查**：
  - chips：类别、稀有度（1/4/5）、状态；selects：类型 / 细分 / 分组 / 出没地 / 季节 / 时间 / 天气 / 产地 / 体型 / 排序；
  - 全部筛选为**精确匹配**（季节按原始字符串，如 `冬季、春季`）；
  - 排序：`order`（图鉴顺序）/ `rarity` / `price` / `no` / `name`。
- **弹窗**：
  - 生成条件网格（产地、出没地、时间、天气、季节、体型、尺寸、获得途径、解锁条件、吸引小栖地）；
  - 星屿分布 chips；资料（售价 3 星、收藏积分 3 档、万象展台、学名、体型、实装版本）；
  - 用途（制作材料 / 食材菜肴）、相关物品 / 相关友邻；
  - 万象科普 / 首次捕获长文本（`white-space: pre-line` 保留换行）；
  - 底部 BWIKI 资料页链接 + 页面更新日期。
- **说明页**：由 `renderAbout()` 用数据动态生成统计、25 个套组列表、预留套组、属性规则、来源时间。
- **存档**：
  - localStorage key `xbgd-creature-found-v1`，内容 `{v:1, found:{名称:true}, savedAt}`；
  - 导出 `{app:"xbgd-creature-guide", version:1, exportedAt, count, found}`，文件名 `星布谷地生物图鉴_YYYYMMDD-HHMM.json`；
  - 导入兼容 `found` 对象/数组、`checks`、`opened`，过滤未知名称；有现存记录时 `confirm` 替换；
  - 清空只清 `found`，不动其他板块 localStorage；
  - **不再有剪影 / 防剧透功能**，没有 prefs key。
- **无外链资源**：单文件版所有资源（样式 / 脚本 / 图标）均内联；唯一外链是弹窗里的 BWIKI 资料页 `<a>`（不加载资源）。

---

## 4. 构建与验证

```bash
cd 生物图鉴
python crawl_creatures.py
cd tools
python build_single.py
```

验证环境：本机 PowerShell 里 Chrome 输出中文会被编码截断，**用 `cmd /c "... > file"` 重定向 dump-dom**：

```powershell
cmd /c '"C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --no-sandbox --virtual-time-budget=8000 --dump-dom "file:///C:/.../biotest/index.html" > dump.html'
```

已验证（2026-12）：

- 生物 268：水生 120 / 陆生 80 / 海岸 68；稀有度 74 白 / 125 紫 / 69 金；限定 48；套组 25（水生 10 / 陆生 9 / 海岸 6）。
- 首屏游戏图鉴渲染 120 个 `.tile.js-tile`、10 个 `.group-sec`；全生物速查渲染 268 个 `.card.js-card`；说明页 25 行 `.gl-row`；共 388 张图（120 tile + 268 card），单文件版 388 个 data URI、0 外链 script/href。
- 单文件 2.7 MB，268 个图标全部内联。
- 交互自测（注入脚本模拟点击）通过：
  - 点 tile-check -> `stat-found 0→1`，localStorage 写入 `found`；
  - 勾选状态变化后 tile 加 `is-found`；
  - 切换页签、搜索「草鱼」（命中 3：名字 + 描述/科普里提到草鱼的条目）、重置筛选；
  - 速查分类 陆生 80 / 海岸 68 / 水生 120；分组「冬鱼潜渊」20，再叠季节「冬季、春季」8；稀有度金 69；季节冬 34、再叠雪天 10；
  - 打开/关闭弹窗，弹窗含科普 / 解锁条件 / 相关友邻（独角仙含伊佐奇）；
  - 排序售价第一为「锦绣龙虾」；状态已收集 1 / 未收集 267；
  - 分组折叠/展开；
  - 导入 `{found:{草鱼,三色锦鲤,不存在}}` 后 2 条；导出 JSON 内容正确；清空后 0。
- 截图目检（1360×900）：游戏图鉴、速查卡片、详情弹窗、说明页排版正常。
- 移动端：Chrome 桌面最小窗口 500px；CSS 760px 断点生效，已把 `.statusbar` 移动端改为 `align-items: stretch` 防止 `.progress` 撑宽。

---

## 5. 不要破坏的约定

1. `data.js`、`icons/`、`creatures.*`、`生物图鉴.md` 是生成物；改抓取逻辑请改 `crawl_creatures.py` 后重跑；改 UI 请改 `index.html` / `style.css` / `app.js` 后重跑 `tools/build_single.py`。
2. 单文件必须**离线可用**、无外部脚本/样式/字体/图标请求；图标内联为 WebP data URI。
3. `星布谷地生物图鉴_*.json` 是用户本地存档，`.gitignore` 已忽略；不要提交。
4. 中文目录 / 文件名保留；主入口文件名固定 `星布谷地生物图鉴.html`。
5. 分组顺序、原始字段不要臆造；BWIKI 缺失（例如陆生体型、用途）就留空，不要补假数据。
6. 收藏进度 key `xbgd-creature-found-v1` 不要和种花 / 星海 key 混用。
7. **不要加回剪影模式**（用户明确不需要）。
8. `生物图鉴/README.md`、根 `README.md`、根 `HANDOFF.md` 的入口 / 命令 / 来源已同步；如果再加板块功能记得三处一起改。

---

## 6. 后续可做

- 等 BWIKI 更新春水鱼游 / 滩岸铺春的新生物后重跑爬虫，套组顺序会自动生效（未在 `GROUP_ORDER` 的会排后面）。
- 如果发现游戏内实际组内顺序与「编号升序」不一致，可以改 `build_data()` 的排序规则（可能需要补一份人工顺序表）。
- 补「相关物品」非生物条目的图标 / 用途链接（目前只显示名称）。
- 增加按星屿反向查生物（`生物图鉴.md` 已有星屿分布表，页面可加一个星屿视图）。
- 导出 CSV 可按需拆成按类别分表；目前单表 39 列。
