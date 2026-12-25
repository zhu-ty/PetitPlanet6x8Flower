# HANDOFF · 星海旅行手册

> 给下一个 session / agent 的交接文档。
> 这是一个纯静态页面：3 个星区、36 座星屿的资料 + 一次性宝箱打勾 + 地图/路线/FAQ。

---

## 0. TL;DR

- 目录：`星海旅行/`（仓库里的第四个板块，另外三个是 `种花清单/`、`生物图鉴/`、`友邻礼物/`）。
- 入口：
  - 单文件版 `星海旅行手册.html`（约 286 KB，3 张地图 base64 内联）；
  - 文件夹版 `index.html`（依赖 `data.js` / `app.js` / `assets/`）。
- 交互：36 个「一次性宝箱」勾选，localStorage 自动保存，支持导入 / 导出 JSON、筛选、搜索。
- 数据：`data.js` 手写维护，没有生成脚本。
- 资料来源：5 张玩家攻略图 + BWIKI + 木木 / GameWith / 米游社；已知差异见 README 和本文件第 5 节。

---

## 1. 文件与职责

```
星海旅行/
├── 星海旅行手册.html      # 【产物】单文件版，由 tools/build_single.py 生成
├── index.html              # 文件夹版入口
├── style.css               # 样式（卡片、地图、路线、FAQ）
├── app.js                  # 渲染 36 座岛、筛选、勾选、存档、导入导出
├── data.js                 # 36 座岛 + 站点文案（手写数据源）
├── assets/
│   ├── map-hx.webp         # 禾夏 H83 地图（从 04 攻略图裁出）
│   ├── map-tf.webp         # 塔法 T31
│   └── map-mx.webp         # 沐雪季 H84
├── 攻略原图/                # 5 张原始攻略图（保留备查）
├── tools/build_single.py   # 打包：CSS/JS/地图全部内联
├── README.md
└── HANDOFF.md
```

---

## 2. 数据模型（data.js）

```js
window.STARSEA_DATA = {
  version: 1,
  regions: {
    hx: { key, name:"禾夏 H83", short:"禾夏", color, trees, fruits, set, map:"assets/map-hx.webp" },
    tf: {...}, mx: {...}
  },
  islands: [
    { id:"hx-1", region:"hx", no:1, name:"湖心屿", type:"河鱼", deep:false,
      card:"拾穗阳伞", flower:"青小丽花", tree:"苹果树",
      bio:"5 河鱼", rich:"7 河鱼", seeds:"青风铃草", seedType:"single",
      note:"可选备注" }
  ],
  routes:     [ { region:"mx", title:"沐雪季", lines:["…"] } ],
  exclusives: [ { region:"hx", category:"海鲜", name:"太阳海星", where:"10 号 礁石屿", note:"可选" } ],
  faq:        [ { q:"…", a:"…" } ]
};
```

- **36 座岛**：每个 region 12 座；`no` 1–12；`deep: true` 表示 9–12 号（需先探索 8 座不同星屿）。
- **卡片**：`card: null` 表示该岛宝箱没有创想卡（沐雪季 4 座：雪泉、松泉、雪原、雪栈）。
  当前创想卡总数 **32**（禾夏 12 + 塔法 12 + 沐雪 8）。
- **`bio` / `rich`**：普通 / 丰富（或丰饶）时的生物数量，直接显示原攻略图写法。
- **`seedType`**：`single` = 单色 20 颗；`tri` = 三色各 5；`special` = 沐雪季白/红冰凌花各 5。
- **`type`**：河鱼 / 海鱼 / 河海鱼 / 赶海 / 昆虫 / 矿石 / 作物 / 特产 / 玩法，用于 badge 和筛选。

---

## 3. 页面行为

- **岛屿总览**：
  - 36 张卡片，按数据顺序（禾夏 → 塔法 → 沐雪，各 12）；
  - 卡片显示区域 pill、编号、岛名、类型、深层标记、宝箱/卡名、星海花、树/作物、生物数量、花种；
  - 勾选 = 这个岛的一次性宝箱已开；`done` 样式 + 顶部进度 `已开 X/36 · 创想卡 Y/32`。
- **筛选**：区域 chips、类型下拉、搜索（岛名/卡名/花/花种/区域）、只看未开。
- **地图**：3 个地图 tab，图片来自 `assets/map-*.webp`；说明文字里提示 8+4 解锁、14 颗漂流星。
- **路线与专属生物**：静态渲染 `routes` 和 `exclusives`；七彩水晶旗的 BWIKI 额外记录写在备注里。
- **FAQ**：`<details>` 折叠，第一条默认展开。

### 存档

- localStorage key：`xbgd-starsea-opened-v1`
- 内容：`{ v:1, opened:{ "hx-1": true, ... }, savedAt }`
- 导出：`{ app:"xbgd-starsea-guide", version:1, exportedAt, opened }`
- 导入兼容：`opened` 对象或数组；也接受 `checks` 字段；只保留合法 island id。
- 清空只清 `opened`，不动其他 localStorage。

---

## 4. 构建与验证

```bash
cd tools
python build_single.py     # 输出 ../星海旅行手册.html
```

只依赖 Python 标准库；会把 `data.js` 里的 `assets/map-*.webp` 转成 base64。

验证（本机 Edge 159 的 headless 不出内容，用 Chrome）：

```powershell
$chrome="C:\Program Files\Google\Chrome\Application\chrome.exe"
& $chrome --headless=new --disable-gpu --virtual-time-budget=6000 `
  --dump-dom "file:///<仓库>/星海旅行/index.html" > sea.html
# 期望：36 张 .island-card、36 个 region-pill、13 条 FAQ、12 行专属生物
```

已验证（2026-12）：

- 36 张卡片正常渲染；勾选后 `已开 1/36`、`创想卡 1/32`，卡片变绿。
- 区域筛选 12 座、搜索「向日葵」12 座、只看未开 35 座（勾了 1 个后）。
- 地图 tab 3 个按钮，图片正常加载；路线 3 张卡；专属生物 12 行；FAQ 13 条。
- 单文件版 286 KB，3 张地图内联，0 外链；点击/地图加载正常。

---

## 5. 已知差异 / 坑

1. **4 号岛名字**：攻略图地图标「心海」，数据表 / BWIKI / 另一张图都写「双滩屿」；页面用「双滩屿」。
2. **蓝鳍金枪鱼**：攻略图写「蓝旗」，已更正为「蓝鳍」。
3. **七彩水晶旗**：攻略图写 1/3/5/8 号，BWIKI 另记 6 号小罐、12 号陶罐，页面在备注里标出。
4. **沐雪季创想卡**：攻略图 8 张；木木的家具数据里沐雪挂画套组是 10 张（另有电蛱蝶、鹤顶粉蝶），
   攻略图没有对应到岛，页面按 8 张记录。若以后确认，补 `card` 即可。
5. **雪矿屿「丰富」**：攻略图写「7 矿 / 0 虫」，与常规 2 虫不一致，按原图保留，未擅自改。
6. **一次性宝箱**：玩家对丰饶宝箱 / 珍稀旅行惊喜箱的称呼，游戏内没有固定名词；
   3 星岛 / 玩法岛没有丰富丰饶等级（花园、陶罐、雪栈），但仍可能有一次性宝箱。
7. **地图是攻略图裁的**：底图来自玩家截图，不是游戏原图；岛名/图标只作定位参考。
8. **文件路径**：单文件版和文件夹版共用同一个 localStorage key；单文件版地图是 data URI。
9. **不要把 5 张原图删了**：`攻略原图/` 是唯一可回溯的资料源，改数据时要对照。
10. **Edge headless 问题**：本机 Edge 159 的 `--headless` 无输出，测试请用 Chrome。

---

## 6. 后续可以做的

- 补全沐雪季剩余 2 张挂画（电蛱蝶、鹤顶粉蝶）对应的岛 / 来源。
- 给每座岛加完整生物列表（BWIKI 有 10–40 种/岛，数据量较大，目前只列了区域专属）。
- 增加「按花种 / 星海花」筛选。
- 增加每区进度（已开 X/12）。
- 地图上做可点击的岛点（需要坐标，当前只有截图）。
- 如果游戏更新：以 `攻略原图/` + BWIKI 星屿一览为准，改 `data.js` 后重跑 `build_single.py`。
