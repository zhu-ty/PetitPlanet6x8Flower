# HANDOFF · 星布谷地生物图鉴

> 给下一个 session / agent 的交接文档。
> 原「鱼类图鉴/」板块已扩展为「生物图鉴/」，覆盖水生 / 陆生 / 海岸全部 317 种生物（含 50 种春季未开放）。

---

## 0. TL;DR

- 目录：`生物图鉴/`（原名 `鱼类图鉴/`，2026-12 扩展并改名；入口文件改为 `星布谷地生物图鉴.html`）。
- 入口：
  - 单文件版 **`星布谷地生物图鉴.html`**（约 3.4 MB，CSS / JS / 317 个 192px WebP 图标全部内联，双击即用）；
  - 文件夹版 `index.html`（依赖 `data.js` / `app.js` / `style.css` / `icons/`）。
- 数据：317 种生物（水生 139 / 陆生 96 / 海岸 82；含 49 个 BWIKI 隐藏春季页 + 鹤顶粉蝶），来源 BWIKI。
- 核心功能：
  1. **游戏图鉴** 页签：按游戏万象收藏的 **27 个套组顺序 + 组内编号** 排列，带组进度 / 总进度，可打勾收集；春季系列 50 种标 `🌸 春季未开放`；
  2. **全生物速查** 页签：全部字段搜索 + 多条件筛选（类别 / 类型 / 细分 / 稀有度 / 开放状态 / 季节 / 时间 / 天气 / 产地 / 出没地 / 体型 / 分组 / 状态）+ 排序；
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
├── icons/                     # 【生成物】317 个 WebP（192×192 RGBA）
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
   - 抓 `tr.divsort.xbgd-collect-row`，当前 268 条（另有 49 个春季隐藏页不在列表里，见下）；
   - `data-param1` 类别（水生 / 陆生 / 海岸），`param2` 类型，`param3` 细分，`param4` 稀有度（1/4/5），`param5` 出没地，`param6` 出没时间，`param7` 活跃天气，`param8` 活跃季节，`param9` 产地，`param10` 图鉴分组，`param11` 展台，`param12` 展台分区，`param14` 相关友邻提示（如 伊佐奇），`param15` 不可烹饪；
   - 图标取 `<img>` 的 `srcset` 里 `2x`（192px），没有就 1.5x / src。
   - **隐藏春季页**：`HIDDEN_SPRING_PAGES` 写死 49 个名字（春水鱼游 19 / 滩岸铺春 14 / 虫鸣春晓 16；第 17 个鹤顶粉蝶在列表页）；
     BWiki 2026-12-14 编辑 158180 以「暂时隐藏春季系列生物，保留鹤顶粉蝶」把这些页改成 `__NOINDEX__` + `<!-- {{生物 ...}} -->` 且去掉分类；
     `fetch_templates` 直接按 titles 抓 wikitext，`extract_template` 从注释里提取平衡括号模板，`row_from_template` 转成列表行结构，
     `row["wikiHidden"]=True`；图标走 `fetch_file_icon_urls` 从 `File:<名称>.png` 取 256px 原图。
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
   - 每条生物字段：`name, category, type, subtype, no, rarity, rarityName, rarityStars, group, groupIndex, order, desc, obtain, obtainParts, obtainNote, price, priceStars, length, size, season, time, weather, region, habitat, venue, venueZone, venueFull, collectionPoints{total,tiers}, scientificName, version, limited, availability, availabilityLabel, wikiHidden, cookingLimit, islands, islandsRaw, relatedItems, relatedFriends, uses{craft,cook}, unlockHabitats, attractHabitats, science, firstCatch, url, pageUpdated, icon`。
   - `availability`: `"open"` / `"spring"`（春季三组：`春水鱼游`/`滩岸铺春`/`虫鸣春晓`）；`availabilityLabel`: `已开放` / `春季未开放`；`wikiHidden`: 是否来自隐藏页（49 条）。
   - `meta.springGroups` / `meta.springCount`（50） / `meta.springHiddenCount`（49）。

### 已知数据问题 / 坑

- **编号重复**：BWIKI 编号并非全局唯一（陆生 / 海岸 / 春季等新增条目也有重复）。页面用 `(no, name)` 保证稳定顺序，并以名称为唯一键；`生物图鉴.md` / 页面已说明「若游戏内实际顺序不同以游戏内为准」。
- **陆生没有体型**：96 种陆生（含 16 隐藏春季虫）`/size` 为空，页面不显示体型行，只显示尺寸。
- **16 个详情页曾出现解析截断**：原因是 `{{颜色|高亮|...}}` 嵌套模板。现在 `extract_template` 做括号平衡，已修。
- **`GROUP_ORDER` 里还有菜肴分组**（炒菜、炖菜等），`build_groups` 只取实际出现在生物数据里的套组；春季三个套组现已全部有成员，`reservedGroups` 为空。
- **春季隐藏页数据**：49 页均有完整基础字段（描述/获得途径/售价/星级售价/分组/地区/出没地/时间/天气/季节/尺寸/展台/首次捕获），34 页有学名/万象科普，15 页为空（亚东鲑、暗雷龙、皇帝星斑、红绿灯鱼、蓝刀鱼、革鲹、香鱼、黄金蝶鱼、女神鸟尾蛤、海葵岩虾、光明女神闪蝶、宽缘窗萤、月亮蛾、玉带蜻、荨麻蛱蝶）；不要从不可靠站点硬补。
- **隐藏页条目不会进入 SMW 查询**：所以用途 / 小栖地 / 相关友邻为空属正常；反向相关物品会由现有的 螯龙虾→蓝龙虾、海胆→绿海胆 等自动补全。
- **沐雪季分组 tags 为空**：`CREATURE_TAGS` 没写 4 个沐雪套组，前端 `currentGroupTags()` 在 `tags` 为空且名字含「沐雪」时补「沐雪季限定」。
- **用途反查数量少**：`制作材料` 命中 13 种、`食材` 命中 1 种（海胆），合计 14 种有用途，是 Wiki 语义数据本身的覆盖范围，不是漏抓。
- **图标完整性**：抓取结束会检查空图标；当前 317/317，总大小约 2.0 MB。
- 抓取有网络请求（317 详情 + 49 隐藏页 + 49 `File:` 查询 + 49 新图标 + 语义查询），重新抓取约 1~2 分钟；已加 `time.sleep`，不要并发猛刷以防 BWiki WAF。

---

## 3. 页面行为（app.js）

- **全局状态**：`state.tab`、`state.found`（Set，名称）、`state.codex`、`state.wiki`、`state.modal`。
- **游戏图鉴**：
  - 分类按钮（显示 `已收集 / 总数`）切换 `state.codex.cat`；
  - 组按 `D.groups` 顺序渲染；组内用 `ALL.filter(...)` 保留全局顺序；
  - 搜索命中 `c._blob`（名字 / 编号 / 学名 / 描述 / 科普 / 首捕 / 分组 / 产地 / 星屿 / 类型 / 用途等，全部词都需命中）；
  - 状态筛选 全部 / 未收集 / 已收集；
  - 圆点 `.tile-check` 切换已收集；组头点击折叠（`state.codex.collapsed`）；卡片点击开弹窗；春季条目方块右下角 `.tile-flag` 标「春季」。
  - 组头 `.js-group-all` 按钮：`toggleGroupFound(sec)` 取当前 DOM 里本组所有 `.js-tile` 的名称，
    全已收集就全部取消，否则全部标记；只作用于**当前筛选后显示**的条目（搜索 / 未收集等过滤生效），
    文本在「全选 / 取消全选」之间切换；点它不会触发组头折叠。
- **全生物速查**：
  - chips：类别、稀有度（1/4/5）、状态；selects：类型 / 细分 / 分组 / 出没地 / 季节 / 时间 / 天气 / 产地 / 体型 / 开放状态 / 排序；
  - 开放状态 `#w-avail`：`all` / `open`（已开放 267）/ `spring`（🌸 春季未开放 50）；
  - 全部筛选为**精确匹配**（季节按原始字符串，如 `冬季、春季`）；
  - 类型 / 细分 / 分组 / 出没地 / 季节 / 时间 / 天气 / 产地 / 体型 / 开放状态 是**多选**：
    `state.wiki[key]` 存 `Set`，空 = 不限；同项多值取「或」、跨项取「且」。DOM 由 `initMulti()` 生成
    （`.msel` + `.msel-btn` + `.msel-pop`），`syncMulti()` 同步勾选状态与按钮文字（`冬季 +1`，
    `title` 里是全量），`all / clear` 两个按钮批量改。面板点空白 / Esc 关闭；靠右时加 `.align-right` 右对齐。
    开放状态勾满两个 = 不过滤。
  - 排序：`order`（图鉴顺序）/ `rarity` / `price` / `no` / `name`。
- **弹窗**：
  - 生成条件网格（产地、出没地、时间、天气、季节、体型、尺寸、获得途径、解锁条件、吸引小栖地）；
  - 星屿分布 chips；资料（售价 3 星、收藏积分 3 档、万象展台、学名、体型、实装版本）；
  - 用途（制作材料 / 食材菜肴）、相关物品 / 相关友邻；
  - 万象科普 / 首次捕获长文本（`white-space: pre-line` 保留换行）；
  - 底部 BWIKI 资料页链接 + 页面更新日期。
- **说明页**：由 `renderAbout()` 用数据动态生成统计、27 个套组列表、属性规则、来源时间；春季说明动态引用 `springCount` / `springHiddenCount`。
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

- 生物 317：水生 139 / 陆生 96 / 海岸 82；稀有度 81 白 / 151 紫 / 85 金；限定 48；春季未开放 50（隐藏页 49）；套组 27（水生 11 / 陆生 9 / 海岸 7）。
- 首屏游戏图鉴渲染 139 个 `.tile.js-tile`、11 个 `.group-sec`（默认水生，含春水鱼游 19）；全生物速查渲染 317 个 `.card.js-card`；说明页 27 行 `.gl-row`；共 456 张图（139 tile + 317 card），单文件版 456 个 data URI、0 外链 script/href。
- 单文件约 3.4 MB，317 个图标全部内联。
- 交互自测（注入脚本模拟点击）通过：
  - 点 tile-check -> `stat-found 0→1`，localStorage 写入 `found`；
  - 勾选状态变化后 tile 加 `is-found`；
  - 切换页签、搜索「草鱼」（命中 3：名字 + 描述/科普里提到草鱼的条目）、重置筛选；
  - 速查分类 陆生 96 / 海岸 82 / 水生 139；分组「冬鱼潜渊」20，再叠季节「冬季、春季」8；分组「春水鱼游」19；稀有度金 85；
  - 开放状态筛选：全部 317 / 已开放 267 / 🌸 春季未开放 50；卡片 spring 标记 50 个；
  - 游戏图鉴分类：水生 139（11 组 / 19 spring flag）、陆生 96（9 组 / 17 flag）、海岸 82（7 组 / 14 flag）；
  - 组头「全选」：陆生「四季虫歌·高空」9 只一键标记 → 9 个 `is-found`、按钮变「取消全选」、组进度 9/9、总量 0→9；
    再点一次回到 0；搜索「鼠妇」后点「全选」只标记当前显示的 4 只；点按钮不会误触发折叠；0 报错。
  - 点击「滩岸铺春」首个（皮皮虾）打开弹窗，弹窗有 `spring-tag`；
  - 打开/关闭弹窗，弹窗含科普 / 解锁条件 / 相关友邻（独角仙含伊佐奇）；
  - 排序售价第一为「锦绣龙虾」；
  - 分组折叠/展开；
  - 导入 `{found:{草鱼,三色锦鲤,不存在}}` 后 2 条；导出 JSON 内容正确；清空后 0。
- 截图目检（1360×900）：游戏图鉴、速查卡片（春季筛选 50 种 + 春季 tag）、滩岸铺春 14 格 spring flag、详情弹窗、说明页排版正常。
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

- 如果游戏正式进入春季或 BWIKI 恢复隐藏页：重跑爬虫即可（`HIDDEN_SPRING_PAGES` 里如果已在列表页会自动跳过），届时可考虑把 `availability` 改成 open 或按档期区分。
- 补齐隐藏页缺的 15 条学名/万象科普（等 BWIKI 更新或官方资料）。
- 如果发现游戏内实际组内顺序与「编号升序」不一致，可以改 `build_data()` 的排序规则（可能需要补一份人工顺序表）。
- 补「相关物品」非生物条目的图标 / 用途链接（目前只显示名称）。
- 增加按星屿反向查生物（`生物图鉴.md` 已有星屿分布表，页面可加一个星屿视图）。
- 导出 CSV 可按需拆成按类别分表；目前单表 41 列。
