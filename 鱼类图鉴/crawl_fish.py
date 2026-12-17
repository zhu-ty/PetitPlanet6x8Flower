# -*- coding: utf-8 -*-
"""
星布谷地 · 鱼类图鉴爬虫
=======================

数据源：星布谷地 BWIKI（玩家共建）
  - 列表页：https://wiki.biligame.com/xbgd/生物筛选
    （服务端直出全部图鉴行，含稀有度 / 水域 / 天气 / 季节 / 产地 / 水族馆分区）
  - 详情页：每条鱼的 Wiki 页面（含售价、尺寸、学名、描述、实装版本等）

只抓「类别 = 水生生物」的条目（游戏里的鱼），不抓海岸生物 / 昆虫。

输出（与本脚本同目录）：
  fish.json       全量结构化数据（含抓取元信息）
  fish.csv        Excel 可直接打开（UTF-8 with BOM）
  鱼类图鉴.md      人看的汇总表 + 统计
  fish.html       离线可用的筛选页

用法：
  python crawl_fish.py
  python crawl_fish.py --no-detail   # 只抓列表页，不请求 130+ 个详情页（更快）
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

BASE = "https://wiki.biligame.com/xbgd"
INDEX_URL = f"{BASE}/%E7%94%9F%E7%89%A9%E7%AD%9B%E9%80%89"
API_URL = f"{BASE}/api.php"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
# BWiki 的 WAF 要求带 Referer，否则返回 567
HEADERS = {
    "User-Agent": UA,
    "Referer": "https://wiki.biligame.com/xbgd/",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9",
}

OUT_DIR = Path(__file__).resolve().parent

# 稀有度：Wiki 筛选器只提供这三档（见列表页图例）
RARITY = {1: "白色", 4: "紫色", 5: "金色"}

# 属性列在列表页 data-paramN 里的顺序
ROW_FIELDS = [
    "category",      # param1 类别
    "type",          # param2 类型
    "subtype",       # param3 细分（河鱼 / 海鱼）
    "rarity",        # param4 稀有度
    "water",         # param5 出没地（水域）
    "time",          # param6 出没时间
    "weather",       # param7 活跃天气
    "season",        # param8 活跃季节
    "region",        # param9 产地
    "group",         # param10 分组
    "aquarium",      # param11 万象展台
    "aquariumZone",  # param12 万象展台分区
    "collected",     # param13 收录状态
]


def get(url: str, retries: int = 3) -> bytes:
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"请求失败: {url}\n{last}")


def api(params: dict) -> dict:
    params = {**params, "format": "json"}
    url = API_URL + "?" + urllib.parse.urlencode(params)
    return json.loads(get(url).decode("utf-8"))


# ---------------------------------------------------------------- 列表页

ROW_RE = re.compile(r'<tr class="divsort xbgd-collect-row"(.*?)</tr>', re.S)
DATA_RE = re.compile(r'data-([a-zA-Z0-9]+)="([^"]*)"')
ICON_RE = re.compile(r'<img[^>]+src="([^"]+)"')


def crawl_list() -> list[dict]:
    page = get(INDEX_URL).decode("utf-8")
    fish = []
    for chunk in ROW_RE.findall(page):
        attrs = dict(DATA_RE.findall(chunk))
        if attrs.get("param1") != "水生生物":
            continue
        icon = ICON_RE.search(chunk)
        rec = {
            "name": html.unescape(attrs.get("name", "")).strip(),
            "id": int(attrs["no"]) if attrs.get("no", "").isdigit() else None,
            "icon": html.unescape(icon.group(1)) if icon else None,
        }
        for i, key in enumerate(ROW_FIELDS, start=1):
            rec[key] = html.unescape(attrs.get(f"param{i}", "")).strip()
        rec["rarity"] = int(rec["rarity"]) if rec["rarity"].isdigit() else None
        rec["rarityName"] = RARITY.get(rec["rarity"], "未知")
        rec["season"] = rec["season"].replace(",", "、").replace("/", "、")
        rec["limited"] = "沐雪" in (rec["region"] + rec["group"])
        rec["url"] = f"{BASE}/{urllib.parse.quote(rec['name'].replace(' ', '_'))}"
        fish.append(rec)
    fish.sort(key=lambda r: (r["id"] is None, r["id"] or 0, r["name"]))
    return fish


# ---------------------------------------------------------------- 详情页

TEMPLATE_RE = re.compile(r"\{\{生物\s*(.*?)\}\}", re.S)
LINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")


def clean_wiki(text: str) -> str:
    text = LINK_RE.sub(lambda m: m.group(2) or m.group(1), text)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = text.replace("'''", "").replace("''", "")
    return html.unescape(text).strip()


def parse_template(body: str) -> dict:
    fields, key = {}, None
    for line in body.splitlines():
        m = re.match(r"^\|([^=]+)=(.*)$", line)
        if m:
            key = m.group(1).strip()
            fields[key] = m.group(2).strip()
        elif key is not None:
            fields[key] += "\n" + line
    return fields


def crawl_details(fish: list[dict], batch: int = 20) -> None:
    names = [f["name"] for f in fish]
    by_name = {f["name"]: f for f in fish}
    for start in range(0, len(names), batch):
        chunk = names[start:start + batch]
        data = api({
            "action": "query",
            "prop": "revisions",
            "rvprop": "content|timestamp",
            "rvslots": "main",
            "titles": "|".join(chunk),
            "redirects": "1",
        })
        pages = data.get("query", {}).get("pages", {})
        for page in pages.values():
            title = page.get("title")
            if "revisions" not in page:
                print(f"  ! 详情页缺失: {title}", file=sys.stderr)
                continue
            rev = page["revisions"][0]
            fields = parse_template(rev["slots"]["main"]["*"])
            rec = by_name.get(title)
            if not rec:
                continue
            rec["description"] = clean_wiki(fields.get("描述", ""))
            rec["price"] = fields.get("售价", "")
            rec["priceStars"] = fields.get("星级售价", "")
            rec["length"] = fields.get("尺寸", "")
            rec["size"] = fields.get("体型", "")
            rec["scientificName"] = fields.get("学名", "")
            rec["version"] = fields.get("实装版本", "")
            rec["route"] = clean_wiki(fields.get("获得途径", ""))
            rec["firstCatch"] = clean_wiki(fields.get("首次捕获", ""))
            rec["science"] = clean_wiki(fields.get("万象科普", ""))
            rec["islands"] = clean_wiki(fields.get("星屿生物及赶海物", ""))
            rec["pageUpdated"] = rev.get("timestamp", "")
            # 详情页的「地区 / 出没地」偶尔比列表页更细，保留列表页为主
        print(f"  详情页 {min(start + batch, len(names))}/{len(names)}", file=sys.stderr)
        time.sleep(0.3)


# ---------------------------------------------------------------- 导出

def write_json(fish: list[dict], meta: dict) -> None:
    payload = {"meta": meta, "fish": fish}
    (OUT_DIR / "fish.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )


CSV_COLUMNS = [
    ("id", "编号"), ("name", "名称"), ("rarityName", "稀有度"), ("rarity", "稀有度等级"),
    ("subtype", "鱼类细分"), ("water", "水域"), ("region", "产地/地图"),
    ("weather", "活跃天气"), ("season", "活跃季节"), ("time", "出没时间"),
    ("size", "体型"), ("length", "尺寸"), ("price", "售价"), ("priceStars", "星级售价"),
    ("group", "图鉴分组"), ("aquariumZone", "水族馆分区"), ("islands", "星屿产地"),
    ("version", "实装版本"),
    ("scientificName", "学名"), ("description", "描述"),
]


def write_csv(fish: list[dict]) -> None:
    with (OUT_DIR / "fish.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow([label for _, label in CSV_COLUMNS])
        for rec in fish:
            w.writerow([rec.get(key, "") for key, _ in CSV_COLUMNS])


def md_escape(s) -> str:
    return str(s).replace("|", "\\|").replace("\n", "<br>")


def write_markdown(fish: list[dict], meta: dict) -> None:
    lines = []
    add = lines.append
    add("# 星布谷地 · 鱼类图鉴（公测版）")
    add("")
    add(f"> 数据来自 [星布谷地 BWIKI]({INDEX_URL})，抓取时间 {meta['crawledAt']}。")
    add(f"> 共 **{len(fish)}** 条鱼类（水生生物），仅供查询/规划路线，版权归原权利方。")
    add("")
    add("## 怎么读这张表")
    add("")
    add("- **水域**：河流 / 平原湖泊 / 山地湖泊 / 近海 / 瀑布下，决定你该去哪片水。")
    add("- **产地/地图**：全地区 / 禾夏 / 塔法，以及「禾夏H83区星屿特产」这类星海旅行岛屿。")
    add("- **活跃天气 / 季节 / 时间**：三者同时满足才会刷。")
    add("- **稀有度**：白色（1）< 紫色（4）< 金色（5），游戏内只有这三档。")
    add("- **水族馆分区**：温水区 / 热水区 / 冷水区 / 珊瑚区 / 远洋区 / 礁岸区 / 大海水区。")
    add("- **编号**：Wiki 按图鉴分组编排，跨组会重复（如 90 号既有弓纹刺盖鱼也有鳇鱼），只作组内参考；唯一键是名称。")
    add("- **沐雪季限定**指 2026-12-11 开启的「沐雪季」奇季 / 星海旅行新增鱼，标 ⛄。")
    add("- 本表没有「具体小时 / 潮位」字段：Wiki 只记录白天 / 夜晚 / 全天。")
    add("")

    # 概览统计
    add("## 一图流统计")
    add("")
    def dist(key, order=None):
        c = Counter(r[key] for r in fish)
        keys = order or sorted(c, key=lambda k: (-c[k], k))
        return " · ".join(f"{k} {c[k]}" for k in keys if k)

    add(f"- 稀有度：{dist('rarityName', ['白色', '紫色', '金色'])}")
    add(f"- 鱼类细分：{dist('subtype')}")
    add(f"- 水域：{dist('water')}")
    add(f"- 产地：{dist('region')}")
    add(f"- 天气：{dist('weather')}")
    add(f"- 季节：{dist('season')}")
    add(f"- 时间：{dist('time')}")
    add(f"- 水族馆分区：{dist('aquariumZone')}")
    add(f"- 限定：常驻 {sum(1 for r in fish if not r['limited'])} · 沐雪季限定 {sum(1 for r in fish if r['limited'])}")
    add(f"- 图鉴分组：{dist('group')}")
    add("")

    # 主表
    add("## 全部鱼类")
    add("")
    add("| 编号 | 名称 | 稀有度 | 细分 | 水域 | 产地/地图 | 天气 | 季节 | 时间 | 体型 | 售价 | 水族馆 |")
    add("|---:|---|---|---|---|---|---|---|---|---|---:|---|")
    for r in fish:
        name = ("⛄ " if r["limited"] else "") + r["name"]
        add("| {id} | **{name}** | {rarityName} | {subtype} | {water} | {region} | {weather} | {season} | {time} | {size} | {price} | {aquariumZone} |".format(
            **{k: md_escape(r.get(k, "")) for k in [
                "id", "rarityName", "subtype", "water", "region", "weather",
                "season", "time", "size", "price", "aquariumZone"]},
            name=md_escape(name),
        ))
    add("")

    limited = [r for r in fish if r["limited"]]
    if limited:
        add(f"## 沐雪季限定（{len(limited)} 种）")
        add("")
        add("2026-12-11 06:00 ~ 2027-02-22 05:59「沐雪季 · 冬日得闲时」期间，通过星海旅行前往 H84 区获取。")
        add("")
        add("| 名称 | 稀有度 | 细分 | 水域 | 天气 | 季节 | 时间 | 售价 |")
        add("|---|---|---|---|---|---|---|---:|")
        for r in limited:
            add(f"| {md_escape(r['name'])} | {r['rarityName']} | {r['subtype']} | {r['water']} | {r['weather']} | {r['season']} | {r['time']} | {r['price']} |")
        add("")

    # 星海旅行：星屿特产按岛汇总
    island_map: dict[str, list[dict]] = {}
    for r in fish:
        for island in re.split(r"[、,，/]", r.get("islands", "")):
            island = island.strip()
            if island:
                island_map.setdefault(island, []).append(r)
    if island_map:
        add(f"## 星海旅行 · 星屿特产（{len(island_map)} 座岛）")
        add("")
        add("只有带「星屿特产」产地的鱼才会在对应岛屿出现；同一座岛可能同时有河鱼和海鱼。")
        add("")
        add("| 岛 | 鱼种数 | 鱼类（稀有度） |")
        add("|---|---:|---|")
        for island, rows in sorted(island_map.items(), key=lambda kv: (-len(kv[1]), kv[0])):
            names = "、".join(f"{r['name']}（{r['rarityName'][0]}）" for r in rows)
            add(f"| {island} | {len(rows)} | {md_escape(names)} |")
        add("")

    # 按水域分组，方便布鱼塘
    add("## 按水域 / 天气速查")
    add("")
    for water in ["河流", "平原湖泊", "山地湖泊", "瀑布下", "近海"]:
        subset = [r for r in fish if r["water"] == water]
        if not subset:
            continue
        add(f"### {water}（{len(subset)} 种）")
        add("")
        for weather in sorted({r["weather"] for r in subset}):
            names = [f"{r['name']}（{r['rarityName']}）" for r in subset if r["weather"] == weather]
            add(f"- **{weather}**：{'、'.join(names)}")
        add("")

    (OUT_DIR / "鱼类图鉴.md").write_text("\n".join(lines), encoding="utf-8")


def write_html(fish: list[dict], meta: dict) -> None:
    data = json.dumps(fish, ensure_ascii=False, separators=(",", ":"))
    template = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>星布谷地 · 鱼类图鉴</title>
<style>
:root{--bg:#f7f1e3;--card:#fffcf4;--ink:#4b3a28;--line:#e3d9c6;--gold:#d3a63c;--purple:#9f84a5}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);
font:14px/1.55 "Microsoft YaHei",system-ui,sans-serif}
header{padding:20px 18px 12px;max-width:1200px;margin:auto}
h1{margin:0 0 4px;font-size:22px}header p{margin:0;color:#8a7860;font-size:12px}
.controls{max-width:1200px;margin:10px auto;padding:0 18px;display:flex;flex-wrap:wrap;gap:8px}
select,input{background:var(--card);border:1px solid var(--line);border-radius:9px;
padding:7px 9px;color:var(--ink);font:inherit}
input{flex:1;min-width:160px}
#count{margin-left:auto;align-self:center;color:#8a7860;font-size:12px}
.grid{max-width:1200px;margin:0 auto 40px;padding:0 18px;display:grid;
grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;
box-shadow:0 1px 0 #e8dfcd}
.card h3{margin:0 0 6px;font-size:15px;display:flex;gap:6px;align-items:baseline}
.rar{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid}
.rar-1{color:#7b7770;border-color:#cbcac6;background:#f2f1ee}
.rar-4{color:#7b5a86;border-color:var(--purple);background:#f4eef5}
.rar-5{color:#8a6413;border-color:var(--gold);background:#fbf2d9}
.meta{font-size:12px;color:#8a7860;display:flex;flex-wrap:wrap;gap:4px 10px}
.tag{display:inline-block;background:#f1ead9;border-radius:6px;padding:1px 6px;font-size:11px}
.desc{margin:7px 0 0;font-size:12px;color:#6d5c48;border-top:1px dashed var(--line);padding-top:6px}
</style></head><body>
<header><h1>星布谷地 · 鱼类图鉴</h1>
<p>数据源：星布谷地 BWIKI · 抓取 __TIME__ · 共 __COUNT__ 种</p></header>
<div class="controls">
<input id="q" placeholder="搜名字 / 学名 / 描述…">
<select id="water"><option value="">全部水域</option></select>
<select id="weather"><option value="">全部天气</option></select>
<select id="rarity"><option value="">全部稀有度</option></select>
<select id="region"><option value="">全部产地</option></select>
<select id="group"><option value="">全部图鉴分组</option></select>
<span id="count"></span>
</div>
<div class="grid" id="grid"></div>
<script>
const FISH=__DATA__;
const $=s=>document.querySelector(s);
const uniq=k=>[...new Set(FISH.map(f=>f[k]).filter(Boolean))].sort();
for(const [id,k] of [["#water","water"],["#weather","weather"],["#rarity","rarityName"],["#region","region"],["#group","group"]]){
  for(const v of uniq(k)){const o=document.createElement("option");o.value=v;o.textContent=v;$(id).append(o);}
}
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function render(){
  const q=$("#q").value.trim().toLowerCase();
  const rows=FISH.filter(f=>{
    if($("#water").value&&f.water!==$("#water").value)return false;
    if($("#weather").value&&f.weather!==$("#weather").value)return false;
    if($("#rarity").value&&f.rarityName!==$("#rarity").value)return false;
    if($("#region").value&&f.region!==$("#region").value)return false;
    if($("#group").value&&f.group!==$("#group").value)return false;
    if(q&&!(`${f.name} ${f.scientificName} ${f.description}`.toLowerCase().includes(q)))return false;
    return true;
  });
  $("#count").textContent=`${rows.length} / ${FISH.length} 种`;
  $("#grid").innerHTML=rows.map(f=>`<div class="card">
    <h3>${f.limited?"⛄ ":""}${esc(f.name)}<span class="rar rar-${f.rarity}">${esc(f.rarityName)}</span></h3>
    <div class="meta">
      <span class="tag">${esc(f.subtype)}</span><span class="tag">${esc(f.water)}</span>
      <span class="tag">${esc(f.weather)}</span><span class="tag">${esc(f.season)}</span>
      <span class="tag">${esc(f.time)}</span><span class="tag">${esc(f.region)}</span>
    </div>
    <div class="meta" style="margin-top:5px">体型 ${esc(f.size)} · ${esc(f.length)} · 售价 ${esc(f.price)} · ${esc(f.aquariumZone)}</div>
    ${f.islands?`<div class="meta" style="margin-top:4px">星屿：${esc(f.islands)}</div>`:""}
    ${f.description?`<p class="desc">${esc(f.description)}</p>`:""}
  </div>`).join("");
}
["#q","#water","#weather","#rarity","#region","#group"].forEach(s=>$(s).addEventListener("input",render));
render();
</script></body></html>"""
    (OUT_DIR / "fish.html").write_text(
        template.replace("__DATA__", data)
        .replace("__TIME__", meta["crawledAt"])
        .replace("__COUNT__", str(len(fish))),
        encoding="utf-8",
    )


# ---------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-detail", action="store_true", help="不抓详情页")
    args = ap.parse_args()

    print("抓列表页…", file=sys.stderr)
    fish = crawl_list()
    print(f"  水生生物 {len(fish)} 条", file=sys.stderr)

    if not args.no_detail:
        print("抓详情页…", file=sys.stderr)
        crawl_details(fish)

    # 数据新鲜度：列表页最后编辑时间
    rev = api({"action": "query", "prop": "revisions", "rvprop": "timestamp",
               "titles": "生物筛选"})
    page = next(iter(rev["query"]["pages"].values()))
    page_updated = page.get("revisions", [{}])[0].get("timestamp", "")

    meta = {
        "title": "星布谷地 鱼类图鉴",
        "source": INDEX_URL,
        "sourceName": "星布谷地 BWIKI",
        "crawledAt": datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M:%S %z"),
        "wikiPageUpdated": page_updated,
        "gameOpenBeta": "2026-12-04",
        "gameVersion": "1.0（沐雪季 2026-12-11 起）",
        "count": len(fish),
        "fields": {
            "water": "出没地（水域类型）",
            "region": "产地（星球 / 星屿特产岛）",
            "weather": "活跃天气",
            "season": "活跃季节",
            "time": "出没时间",
            "rarity": "1=白色 4=紫色 5=金色",
        },
    }

    write_json(fish, meta)
    write_csv(fish)
    write_markdown(fish, meta)
    write_html(fish, meta)

    print(f"\n完成：{len(fish)} 条鱼 → {OUT_DIR}", file=sys.stderr)
    print(f"  稀有度 {dict(Counter(r['rarityName'] for r in fish))}", file=sys.stderr)
    print(f"  水域 {dict(Counter(r['water'] for r in fish))}", file=sys.stderr)
    print(f"  产地 {dict(Counter(r['region'] for r in fish))}", file=sys.stderr)


if __name__ == "__main__":
    main()
