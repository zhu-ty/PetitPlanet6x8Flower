# -*- coding: utf-8 -*-
"""
星布谷地 · 生物图鉴爬虫
========================

数据源：星布谷地 BWIKI（玩家共建）
  - 列表页：https://wiki.biligame.com/xbgd/生物筛选
    服务端直出全部 268 条生物（水生 120 / 陆生 80 / 海岸 68），
    含类别、类型、稀有度、出没地、时间、天气、季节、产地、图鉴分组、展台分区等。
  - 隐藏春季页：49 个被 __NOINDEX__ + <!-- {{生物 ...}} --> 暂时隐藏的页面
    （春水鱼游 19 / 滩岸铺春 14 / 虫鸣春晓 16；第 17 个鹤顶粉蝶在列表页），
    直接按 names 抓 wikitext，连图标（File:<名称>.png）一起补进来，合计 317 种。
  - 详情页：每条生物的 Wiki 页面（{{生物}} 模板），
    含描述、获得途径、售价（1/2/3 星）、尺寸、学名、科普、首次捕获、星屿产地等。
  - 图鉴分组顺序与标签：MediaWiki:XbgdCodex.js 里的 GROUP_ORDER / CREATURE_TAGS
    （与游戏内万象收藏的分组顺序、标签一致；顺序号来自游戏数据整理）。
  - 用途 / 解锁小栖地 / 相关友邻：通过 BWIKI 的 Semantic MediaWiki ask API 反查。

输出（与本脚本同目录）：
  icons/<名称>.webp   317 个图标（192px，RGBA WebP，用于单文件内联 & 文件夹版）
  data.js             开发版数据：window.CREATURE_DATA = {...}
  creatures.json      全量结构化数据
  creatures.csv       Excel 可直接打开（UTF-8 with BOM）
  生物图鉴.md          人看的汇总表 + 分组顺序 + 统计
  星布谷地生物图鉴.html 由 tools/build_single.py 另行打包

依赖：Python 3.10+、Pillow（图标转 WebP）。
用法：
  python crawl_creatures.py
  python crawl_creatures.py --skip-icons      # 不下载/更新图标
  python crawl_creatures.py --refresh-icons   # 强制重新下载全部图标
"""

from __future__ import annotations

import argparse
import csv
import html
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

try:
    from PIL import Image
except Exception:  # pragma: no cover
    Image = None

BASE = "https://wiki.biligame.com/xbgd"
INDEX_URL = f"{BASE}/%E7%94%9F%E7%89%A9%E7%AD%9B%E9%80%89"  # 生物筛选
BIO_URL = f"{BASE}/%E7%94%9F%E7%89%A9"                        # 生物图鉴
API_URL = f"{BASE}/api.php"
GADGET_URL = f"{BASE}/index.php?title=MediaWiki:XbgdCodex.js&action=raw"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
HEADERS = {
    "User-Agent": UA,
    "Referer": "https://wiki.biligame.com/xbgd/",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9",
}

OUT_DIR = Path(__file__).resolve().parent
ICON_DIR = OUT_DIR / "icons"

CATEGORY_ORDER = ["水生生物", "陆生生物", "海岸生物"]
CATEGORY_SHORT = {"水生生物": "鱼", "陆生生物": "虫", "海岸生物": "赶海"}

# 春季系列（当前冬季版本未开放；计入总图鉴，页面标「春季未开放」）
SPRING_GROUPS = ["春水鱼游", "滩岸铺春", "虫鸣春晓"]
# BWIKI 上被 __NOINDEX__ + <!-- {{生物 ...}} --> 暂时隐藏的 49 个春季页面
# （2026-12-14 编辑 158180 隐藏；鹤顶粉蝶是唯一保留在线的虫鸣春晓成员）
HIDDEN_SPRING_PAGES = [
    # 春水鱼游 19
    "亚东鲑", "哲罗鲑", "宅泥鱼", "斑腰单孔鲀", "暗雷龙", "松毬鱼", "烛光鱼",
    "玫瑰鿕", "皇帝星斑", "红纹刺鳅", "红绿灯鱼", "红薄荷神仙鱼", "蓝刀鱼",
    "金球鲀", "金翅雀鲷", "革鲹", "香鱼", "黄身海猪鱼", "黄金蝶鱼",
    # 滩岸铺春 14
    "豆形拳蟹", "医生虾", "十三齿琴虾蛄", "博比特虫", "女神鸟尾蛤", "杂色龙虾",
    "海葵岩虾", "皮皮虾", "竹蛏", "绿海胆", "蓝巨海菊蛤", "蓝龙虾", "蜜蜂虾",
    "骷髅熊猫海鞘",
    # 虫鸣春晓 16（第 17 个是已在线的鹤顶粉蝶）
    "兰花螳螂", "咖啡透翅天蛾", "夹竹桃天蛾", "绿罗花金龟", "虎纹剑尾凤蝶",
    "蜜蜂", "光明女神闪蝶", "嘉翠蛱蝶", "宽缘窗萤", "彩艳吉丁虫", "月亮蛾",
    "玉带蜻", "电蛱蝶", "荨麻蛱蝶", "长尾大蚕蛾", "麋鹿鬼艳锹",
]

RARITY_NAME = {1: "白色", 3: "蓝色", 4: "紫色", 5: "金色", 6: "奇迹"}
RARITY_STARS = {1: 1, 4: 2, 5: 3}  # 与 Wiki 图鉴页一致：白1星 / 紫2星 / 金3星
POINT_TIERS = {
    1: [5, 8, 10],
    4: [10, 16, 20],
    5: [30, 48, 60],
    3: [10, 16, 20],
}
POINT_TOTAL = {1: 23, 4: 46, 5: 138, 3: 46}

# 列表页 data-paramN 的含义（三类生物共用同一套属性列）
LIST_FIELDS = {
    1: "category", 2: "type", 3: "subtype", 4: "rarity", 5: "habitat",
    7: "weather", 8: "season", 9: "region", 10: "group",
    11: "venue", 12: "venueZone", 13: "collected", 14: "favoriteRaw", 15: "cookFlag",
}
# 注意 param6 是出没时间（单独处理）

TEMPLATE_FIELDS = {
    "编号": "noRaw", "类别": "categoryRaw", "类型": "typeRaw", "细分": "subtypeRaw",
    "稀有度": "rarityRaw", "描述": "desc", "获得途径": "obtain", "获取说明": "obtainNote",
    "售价": "price", "星级售价": "priceStars", "尺寸": "length", "体型": "size",
    "分组": "groupRaw", "万象收藏": "collectionMark", "实装版本": "version",
    "地区": "regionRaw", "出没地": "habitatRaw", "出没时间": "time", "活跃天气": "weather",
    "活跃季节": "season", "烹饪限制": "cookingLimit", "学名": "scientificName",
    "万象展台": "venueFull", "万象科普": "science", "首次捕获": "firstCatch",
    "相关物品": "relatedItemsRaw", "星屿生物及赶海物": "islandsRaw", "图片": "iconName",
}


def log(*args):
    print(*args, file=sys.stderr)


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


def ask(query: str) -> dict:
    data = api({"action": "ask", "query": query})
    return data.get("query", {}).get("results", {})


# ---------------------------------------------------------------- 列表页

ROW_RE = re.compile(r'<tr class="divsort xbgd-collect-row"(.*?)</tr>', re.S)
DATA_RE = re.compile(r'data-([a-zA-Z0-9]+)="([^"]*)"')


def pick_icon_url(chunk: str) -> str | None:
    """优先取 srcset 里的 2x（192px），其次 1.5x（144px），最后 src。"""
    m = re.search(r'srcset="([^"]+)"', chunk)
    if m:
        cand = {}
        for part in m.group(1).split(","):
            bits = part.strip().split()
            if len(bits) == 2:
                cand[bits[1]] = bits[0]
        if "2x" in cand:
            return html.unescape(cand["2x"])
        if "1.5x" in cand:
            return html.unescape(cand["1.5x"])
    m = re.search(r'<img[^>]+src="([^"]+)"', chunk)
    return html.unescape(m.group(1)) if m else None


def crawl_list() -> list[dict]:
    page = get(INDEX_URL).decode("utf-8")
    rows = []
    for chunk in ROW_RE.findall(page):
        attrs = {k: html.unescape(v) for k, v in DATA_RE.findall(chunk)}
        p1 = attrs.get("param1", "").strip()
        if p1 not in CATEGORY_ORDER:
            continue
        name = (attrs.get("name") or attrs.get("name") or "").strip()
        if not name:
            name = (attrs.get("collect") or "").strip()
        rec = {
            "name": name,
            "no": int(attrs["no"]) if attrs.get("no", "").isdigit() else None,
            "iconUrl": pick_icon_url(chunk),
            "category": p1,
            "time": attrs.get("param6", "").strip(),
        }
        for idx, key in LIST_FIELDS.items():
            rec[key] = attrs.get(f"param{idx}", "").strip()
        rec["rarity"] = int(rec["rarity"]) if rec["rarity"].isdigit() else None
        rec["season"] = rec["season"].replace(",", "、").replace("/", "、")
        rec["wikiHidden"] = False
        rows.append(rec)
    rows.sort(key=lambda r: (CATEGORY_ORDER.index(r["category"]), r["no"] or 0, r["name"]))
    return rows


def row_from_template(name: str, info: dict) -> dict:
    """把被隐藏页面（不在列表页）的 {{生物}} 模板转成列表行结构。"""
    f = info.get("fields", {})
    venue_full = clean_wiki(f.get("万象展台", ""))
    venue, zone = "", ""
    if " - " in venue_full:
        venue, zone = [x.strip() for x in venue_full.split(" - ", 1)]
    rarity_raw = str(f.get("稀有度", "")).strip()
    no_raw = str(f.get("编号", "")).strip()
    return {
        "name": name,
        "no": int(no_raw) if no_raw.isdigit() else None,
        "iconUrl": None,
        "category": f.get("类别", "").strip(),
        "type": f.get("类型", "").strip(),
        "subtype": f.get("细分", "").strip(),
        "rarity": int(rarity_raw) if rarity_raw.isdigit() else None,
        "habitat": f.get("出没地", "").strip(),
        "time": f.get("出没时间", "").strip(),
        "weather": f.get("活跃天气", "").strip(),
        "season": f.get("活跃季节", "").strip().replace(",", "、").replace("/", "、"),
        "region": f.get("地区", "").strip(),
        "group": f.get("分组", "").strip(),
        "venue": venue,
        "venueZone": zone,
        "collected": "",
        "favoriteRaw": "",
        "cookFlag": "不可烹饪" if f.get("烹饪限制", "").strip() else "",
        "wikiHidden": True,
    }


def fetch_file_icon_urls(names: list[str], batch: int = 25) -> dict[str, str]:
    """隐藏页不在列表页输出图标，从 File:<名称>.png 取原图 URL。"""
    def query(chunk: list[str], prefix: str) -> dict[str, str]:
        found = {}
        titles = "|".join(f"File:{prefix}{n}.png" for n in chunk)
        d = api({"action": "query", "prop": "imageinfo", "iiprop": "url", "titles": titles})
        for p in d.get("query", {}).get("pages", {}).values():
            if "imageinfo" not in p:
                continue
            base = p.get("title", "").split(":", 1)[-1]
            if base.endswith(".png"):
                base = base[:-4]
            if base.startswith(prefix):
                base = base[len(prefix):]
            found[base] = p["imageinfo"][0]["url"]
        return found

    out: dict[str, str] = {}
    for start in range(0, len(names), batch):
        chunk = names[start:start + batch]
        out.update(query(chunk, ""))
        time.sleep(0.2)
    missing = [n for n in names if n not in out]
    if missing:
        for start in range(0, len(missing), batch):
            chunk = missing[start:start + batch]
            out.update(query(chunk, "生物 "))
            time.sleep(0.2)
    return out


# ---------------------------------------------------------------- 详情页

LINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")
COLOR_TPL_RE = re.compile(r"\{\{颜色\|[^{}]*?\|([^{}]+)\}\}")


def clean_wiki(text: str) -> str:
    text = COLOR_TPL_RE.sub(r"\1", text or "")
    text = LINK_RE.sub(lambda m: m.group(2) or m.group(1), text)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = text.replace("'''", "").replace("''", "")
    text = html.unescape(text)
    text = "\n".join(line.strip() for line in text.splitlines()).strip()
    return text


def extract_template(text: str) -> str | None:
    """从页面源码里取 {{生物 ...}}（括号平衡，能处理内部的 {{颜色|…}}）。"""
    start = text.find("{{生物")
    if start < 0:
        return None
    depth, i = 0, start
    while i < len(text) - 1:
        if text[i:i + 2] == "{{":
            depth += 1
            i += 2
        elif text[i:i + 2] == "}}":
            depth -= 1
            i += 2
            if depth == 0:
                return text[start + 2:i - 2]
        else:
            i += 1
    return None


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


def fetch_templates(names: list[str], batch: int = 25) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for start in range(0, len(names), batch):
        chunk = names[start:start + batch]
        data = api({
            "action": "query", "prop": "revisions", "rvprop": "content|timestamp",
            "rvslots": "main", "titles": "|".join(chunk), "redirects": "1",
        })
        pages = data.get("query", {}).get("pages", {})
        for page in pages.values():
            title = page.get("title")
            if "revisions" not in page:
                log(f"  ! 详情页缺失: {title}")
                continue
            rev = page["revisions"][0]
            raw = rev["slots"]["main"]["*"]
            body = extract_template(raw)
            if body is None:
                log(f"  ! 未找到生物模板: {title}")
                continue
            out[title] = {
                "fields": parse_template(body),
                "pageUpdated": rev.get("timestamp", ""),
                "raw": raw,
            }
        log(f"  详情页 {min(start + batch, len(names))}/{len(names)}")
        time.sleep(0.25)
    return out


# ---------------------------------------------------------------- 图鉴分组 & 标签

def fetch_group_meta() -> tuple[dict, dict, str]:
    raw = get(GADGET_URL).decode("utf-8")
    go = re.search(r"var GROUP_ORDER = (\{.*?\});", raw, re.S)
    tags = re.search(r"var CREATURE_TAGS = (\{.*?\});", raw, re.S)
    if not go or not tags:
        raise RuntimeError("无法从 XbgdCodex.js 解析 GROUP_ORDER / CREATURE_TAGS")
    group_order = json.loads(go.group(1))
    group_tags = json.loads(tags.group(1))
    updated = ""
    try:
        d = api({"action": "query", "prop": "revisions", "rvprop": "timestamp",
                 "titles": "MediaWiki:XbgdCodex.js"})
        p = next(iter(d["query"]["pages"].values()))
        updated = p.get("revisions", [{}])[0].get("timestamp", "")
    except Exception:  # noqa: BLE001
        pass
    return group_order, group_tags, updated


def build_groups(creatures: list[dict], group_order: dict, group_tags: dict) -> list[dict]:
    present = defaultdict(set)
    for c in creatures:
        present[c["category"]].add(c["group"])
    groups = []
    for ci, cat in enumerate(CATEGORY_ORDER):
        names = sorted(
            (g for g in present[cat] if g),
            key=lambda g: tuple(group_order.get(g, [1, 9e9])),
        )
        for gi, g in enumerate(names):
            groups.append({
                "name": g,
                "category": cat,
                "sortKey": group_order.get(g, [1, 999999]),
                "tags": group_tags.get(g, []),
                "categoryIndex": ci,
                "groupIndex": gi,
            })
    return groups


# ---------------------------------------------------------------- 反查：用途 / 小栖地 / 友邻

def split_list(text: str) -> list[str]:
    return [x.strip() for x in re.split(r"[、,，/]", text or "") if x.strip()]


def fetch_uses(creature_names: set[str]) -> dict[str, dict[str, list[str]]]:
    """制作材料（家具/物品）和 食材（菜肴）反查。"""
    uses: dict[str, dict[str, list[str]]] = defaultdict(lambda: {"craft": [], "cook": []})
    for query, key, field in [
        ("[[制作材料::+]]|?制作材料|limit=500", "craft", "制作材料"),
        ("[[食材::+]]|?食材|limit=500", "cook", "食材"),
    ]:
        try:
            results = ask(query)
        except Exception as e:  # noqa: BLE001
            log(f"  ! 用途查询失败（{key}）: {e}")
            continue
        for page, data in results.items():
            vals = data.get("printouts", {}).get(field, [])
            if not isinstance(vals, list):
                vals = [vals]
            for v in vals:
                name = v if isinstance(v, str) else (v.get("fulltext") if isinstance(v, dict) else str(v))
                if name in creature_names:
                    uses[name][key].append(page)
    log(f"  用途：{sum(1 for v in uses.values() if v['craft'] or v['cook'])} 种生物有制作/烹饪用途")
    return uses


def fetch_habitats() -> tuple[dict[str, list[dict]], dict[str, list[str]]]:
    unlock: dict[str, list[dict]] = defaultdict(list)
    attract: dict[str, list[str]] = defaultdict(list)
    try:
        results = ask("[[分类:小栖地]]|?解锁生物|?吸引生物|?解锁等级|?前置小栖地|limit=200")
    except Exception as e:  # noqa: BLE001
        log(f"  ! 小栖地查询失败: {e}")
        return unlock, attract
    for hab, data in results.items():
        p = data.get("printouts", {})
        level = p.get("解锁等级", [])
        level = str(level[0]) if level else ""
        prereq = p.get("前置小栖地", [])
        prereq = str(prereq[0]) if prereq else ""
        for b in p.get("解锁生物", []) or []:
            if isinstance(b, dict):
                b = b.get("fulltext", "")
            if b:
                unlock[str(b)].append({"habitat": hab, "level": level, "prereq": prereq})
        for b in p.get("吸引生物", []) or []:
            if isinstance(b, dict):
                b = b.get("fulltext", "")
            if b:
                attract[str(b)].append(hab)
    return unlock, attract


def fetch_friends(creature_names: set[str]) -> dict[str, list[str]]:
    friends: dict[str, list[str]] = defaultdict(list)
    try:
        results = ask("[[分类:友邻]]|?喜爱|limit=100")
    except Exception as e:  # noqa: BLE001
        log(f"  ! 友邻喜爱查询失败: {e}")
        return friends
    for friend, data in results.items():
        for item in data.get("printouts", {}).get("喜爱", []) or []:
            name = item if isinstance(item, str) else item.get("fulltext", "")
            if name in creature_names and friend not in friends[name]:
                friends[name].append(friend)
    return friends


# ---------------------------------------------------------------- 组装数据

def safe_filename(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "_", name)


def prepare_icon(rec: dict, refresh: bool = False, skip: bool = False) -> str:
    name = rec["name"]
    url = rec.get("iconUrl")
    fname = safe_filename(name) + ".webp"
    path = ICON_DIR / fname
    if skip and path.exists():
        return f"icons/{fname}"
    if path.exists() and not refresh:
        return f"icons/{fname}"
    if not url:
        log(f"  ! 没有图标地址: {name}")
        return ""
    data = get(url)
    if Image is None:
        raise RuntimeError("需要 Pillow 把图标转成 WebP：pip install pillow")
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    if im.size != (192, 192):
        im = im.resize((192, 192), Image.LANCZOS)
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=82, method=4)
    return f"icons/{fname}"


def build_data(list_rows: list[dict], templates: dict[str, dict], group_order: dict,
               group_tags: dict, gadget_updated: str) -> dict:
    names = {r["name"] for r in list_rows}
    uses = fetch_uses(names)
    unlock, attract = fetch_habitats()
    friends = fetch_friends(names)

    creatures = []
    for r in list_rows:
        name = r["name"]
        info = templates.get(name, {})
        f = info.get("fields", {})

        def fld(key, fallback=""):
            val = f.get(key)
            if val is None or str(val).strip() == "":
                return fallback
            return val

        def clean_fld(key, fallback=""):
            return clean_wiki(fld(key, fallback))

        cat = r["category"]
        group = r["group"]
        rarity = r["rarity"]
        no = int(f["编号"]) if str(f.get("编号", "")).strip().isdigit() else r["no"]
        if r["no"] is not None and str(f.get("编号", "")).strip().isdigit() and int(f["编号"]) != r["no"]:
            log(f"  ! 编号不一致（列表 {r['no']} vs 模板 {f['编号']}）: {name}")

        islands_raw = clean_fld("星屿生物及赶海物")
        islands = split_list(islands_raw)
        obtain = clean_fld("获得途径")
        obtain_parts = split_list(obtain)
        related_raw = clean_fld("相关物品")
        related_items = split_list(related_raw)
        friends_list = list(friends.get(name, []))
        for x in split_list(r.get("favoriteRaw", "")):
            if x not in friends_list:
                friends_list.append(x)

        tiers = POINT_TIERS.get(rarity, POINT_TIERS[1])
        is_spring = group in SPRING_GROUPS
        rec = {
            "name": name,
            "category": cat,
            "type": fld("类型", r["type"]),
            "subtype": fld("细分", r["subtype"]),
            "no": no,
            "rarity": rarity,
            "rarityName": RARITY_NAME.get(rarity, "未知"),
            "rarityStars": RARITY_STARS.get(rarity, 1),
            "group": group,
            "desc": clean_fld("描述"),
            "obtain": obtain,
            "obtainParts": obtain_parts,
            "obtainNote": clean_fld("获取说明"),
            "price": str(fld("售价", "")).strip(),
            "priceStars": str(fld("星级售价", "")).strip(),
            "length": str(fld("尺寸", "")).strip(),
            "size": str(fld("体型", "")).strip(),
            "season": r["season"],
            "time": r["time"],
            "weather": r["weather"],
            "region": r["region"],
            "habitat": r["habitat"],
            "venue": r["venue"],
            "venueZone": r["venueZone"],
            "venueFull": clean_fld("万象展台", f"{r['venue']} - {r['venueZone']}"),
            "collectionPoints": {"total": POINT_TOTAL.get(rarity, 23), "tiers": tiers},
            "scientificName": clean_fld("学名"),
            "version": clean_fld("实装版本"),
            "limited": ("沐雪" in r["region"] or "沐雪" in group),
            "availability": "spring" if is_spring else "open",
            "availabilityLabel": "春季未开放" if is_spring else "已开放",
            "wikiHidden": bool(r.get("wikiHidden", False)),
            "cookingLimit": clean_fld("烹饪限制"),
            "islands": islands,
            "islandsRaw": islands_raw,
            "relatedItems": related_items,
            "relatedFriends": friends_list,
            "uses": {
                "craft": uses.get(name, {}).get("craft", []),
                "cook": uses.get(name, {}).get("cook", []),
            },
            "unlockHabitats": unlock.get(name, []),
            "attractHabitats": attract.get(name, []),
            "science": clean_fld("万象科普"),
            "firstCatch": clean_fld("首次捕获"),
            "url": f"{BASE}/{urllib.parse.quote(name.replace(' ', '_'))}",
            "pageUpdated": info.get("pageUpdated", ""),
            "icon": "",
        }
        creatures.append(rec)

    groups = build_groups(creatures, group_order, group_tags)
    group_pos = {g["name"]: i for i, g in enumerate(groups)}
    for c in creatures:
        c["groupIndex"] = group_pos.get(c["group"], 999)
    # 组间按游戏套组顺序；组内按图鉴编号升序，同号按名称稳定排序（与 Wiki 图鉴页一致）
    creatures.sort(key=lambda c: (
        c["groupIndex"],
        c["no"] if c["no"] is not None else 9999,
        c["name"],
    ))
    for i, c in enumerate(creatures):
        c["order"] = i

    # 相关物品反向补齐（只补生物）
    by_name = {c["name"]: c for c in creatures}
    for c in creatures:
        for rel in list(c["relatedItems"]):
            if rel in by_name and rel != c["name"] and c["name"] not in by_name[rel]["relatedItems"]:
                by_name[rel]["relatedItems"].append(c["name"])

    present_groups = {g["name"] for g in groups}
    reserved = []
    for gname, key in sorted(group_order.items(), key=lambda kv: tuple(kv[1])):
        if gname not in present_groups and gname in ("春水鱼游", "滩岸铺春"):
            reserved.append({"name": gname, "sortKey": key, "tags": group_tags.get(gname, [])})

    spring_count = sum(1 for c in creatures if c["availability"] == "spring")
    spring_hidden_count = sum(1 for c in creatures if c["availability"] == "spring" and c["wikiHidden"])
    by_cat = Counter(c["category"] for c in creatures)
    by_rar = Counter(c["rarityName"] for c in creatures)
    by_type = Counter(c["type"] for c in creatures)
    by_subtype = Counter(c["subtype"] for c in creatures)
    meta = {
        "title": "星布谷地 生物图鉴",
        "source": INDEX_URL,
        "sourceName": "星布谷地 BWIKI",
        "crawledAt": datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M:%S %z"),
        "wikiIndexUpdated": wiki_rev_time("生物筛选"),
        "wikiBioPageUpdated": wiki_rev_time("生物"),
        "wikiGadgetUpdated": gadget_updated,
        "gameOpenBeta": "2026-12-04",
        "gameVersion": "1.0（沐雪季 2026-12-11 起）",
        "count": len(creatures),
        "stats": {
            "byCategory": dict(by_cat),
            "byRarity": dict(by_rar),
            "byType": dict(by_type),
            "bySubtype": dict(by_subtype),
        },
        "categoryOrder": CATEGORY_ORDER,
        "categoryShort": CATEGORY_SHORT,
        "rarityName": RARITY_NAME,
        "rarityStars": RARITY_STARS,
        "pointTiers": POINT_TIERS,
        "pointTotal": POINT_TOTAL,
        "springGroups": SPRING_GROUPS,
        "springCount": spring_count,
        "springHiddenCount": spring_hidden_count,
        "reservedGroups": reserved,
        "notes": [
            "数据来自星布谷地 BWIKI（玩家共建），游戏《星布谷地》公测 1.0「沐雪季」。",
            "春季系列（春水鱼游 / 滩岸铺春 / 虫鸣春晓）共 50 种已计入总图鉴：49 种来自 BWIKI 暂时隐藏的页面（2026-12-14 隐藏），鹤顶粉蝶为在线页；均已标「春季未开放」。",
            "图鉴分组顺序与标签取自 BWIKI 图鉴页内置的 GROUP_ORDER / CREATURE_TAGS，与游戏内万象收藏分组对齐。",
            "同一分组内按 BWIKI 图鉴编号升序排列；BWIKI 少量编号存在重复，同号按名称稳定排序。",
            "收藏积分为模板按稀有度自动计算：白色 5/8/10（合计 23），紫色 10/16/20（合计 46），金色 30/48/60（合计 138）。",
        ],
    }
    return {
        "version": 1,
        "meta": meta,
        "groups": groups,
        "groupOrder": group_order,
        "groupTags": group_tags,
        "creatures": creatures,
    }


def wiki_rev_time(title: str) -> str:
    try:
        d = api({"action": "query", "prop": "revisions", "rvprop": "timestamp", "titles": title})
        p = next(iter(d["query"]["pages"].values()))
        return p.get("revisions", [{}])[0].get("timestamp", "")
    except Exception:  # noqa: BLE001
        return ""


# ---------------------------------------------------------------- 导出

def write_json(data: dict) -> None:
    (OUT_DIR / "creatures.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def write_data_js(data: dict) -> None:
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (OUT_DIR / "data.js").write_text(
        "/* 由 crawl_creatures.py 自动生成，请勿手改 */\n"
        f"window.CREATURE_DATA = {payload};\n", encoding="utf-8"
    )


CSV_COLUMNS = [
    ("order", "图鉴顺序"), ("category", "类别"), ("type", "类型"), ("subtype", "细分"),
    ("no", "编号"), ("name", "名称"), ("rarity", "稀有度等级"), ("rarityName", "稀有度"),
    ("rarityStars", "星级"), ("group", "图鉴分组"), ("availabilityLabel", "开放状态"),
    ("wikiHidden", "Wiki隐藏页"), ("desc", "描述"),
    ("season", "活跃季节"), ("time", "出没时间"), ("weather", "活跃天气"),
    ("region", "产地"), ("habitat", "出没地"), ("obtain", "获得途径"),
    ("price", "售价"), ("priceStars", "星级售价"), ("size", "体型"), ("length", "尺寸"),
    ("totalPoints", "收藏积分"), ("pointTiers", "收藏积分档位"),
    ("scientificName", "学名"), ("venue", "展台"), ("venueZone", "展台分区"),
    ("cookingLimit", "烹饪限制"), ("islands", "星屿分布"), ("usesCraft", "制作用途"),
    ("usesCook", "烹饪用途"), ("relatedItems", "相关物品"), ("relatedFriends", "相关友邻"),
    ("unlock", "解锁小栖地"), ("attract", "吸引小栖地"), ("limited", "沐雪季限定"),
    ("version", "实装版本"), ("url", "Wiki页面"), ("icon", "图标"),
]


def flat_row(c: dict) -> dict:
    return {
        "order": c["order"] + 1,
        "category": c["category"], "type": c["type"], "subtype": c["subtype"],
        "no": c["no"], "name": c["name"], "rarity": c["rarity"],
        "rarityName": c["rarityName"], "rarityStars": c["rarityStars"],
        "group": c["group"], "availabilityLabel": c["availabilityLabel"],
        "wikiHidden": "是" if c["wikiHidden"] else "",
        "desc": c["desc"], "season": c["season"],
        "time": c["time"], "weather": c["weather"], "region": c["region"],
        "habitat": c["habitat"], "obtain": c["obtain"], "price": c["price"],
        "priceStars": c["priceStars"], "size": c["size"], "length": c["length"],
        "totalPoints": c["collectionPoints"]["total"],
        "pointTiers": "/".join(map(str, c["collectionPoints"]["tiers"])),
        "scientificName": c["scientificName"], "venue": c["venue"],
        "venueZone": c["venueZone"], "cookingLimit": c["cookingLimit"],
        "islands": c["islandsRaw"], "usesCraft": "、".join(c["uses"]["craft"]),
        "usesCook": "、".join(c["uses"]["cook"]),
        "relatedItems": "、".join(c["relatedItems"]),
        "relatedFriends": "、".join(c["relatedFriends"]),
        "unlock": "；".join(
            f"{u['habitat']}" + (f"（装饰等级 {u['level']} 级）" if u["level"] else "") +
            (f"（前置：{u['prereq']}）" if u["prereq"] else "")
            for u in c["unlockHabitats"]
        ),
        "attract": "、".join(c["attractHabitats"]),
        "limited": "是" if c["limited"] else "",
        "version": c["version"], "url": c["url"], "icon": c["icon"],
    }


def write_csv(data: dict) -> None:
    with (OUT_DIR / "creatures.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow([label for _, label in CSV_COLUMNS])
        for c in data["creatures"]:
            row = flat_row(c)
            w.writerow([row.get(key, "") for key, _ in CSV_COLUMNS])


def md_escape(s) -> str:
    return str(s).replace("|", "\\|").replace("\n", "<br>")


def rarity_short(name: str) -> str:
    return {"白色": "白", "蓝色": "蓝", "紫色": "紫", "金色": "金", "奇迹": "奇"}.get(name, name[:1])


def write_markdown(data: dict) -> None:
    meta = data["meta"]
    creatures = data["creatures"]
    groups = data["groups"]
    lines = []
    add = lines.append
    add("# 星布谷地 · 生物图鉴（公测 1.0 沐雪季）")
    add("")
    add(f"> 数据来自 [星布谷地 BWIKI]({INDEX_URL})，抓取时间 {meta['crawledAt']}。")
    add(f"> 共 **{len(creatures)}** 种生物：水生 {meta['stats']['byCategory'].get('水生生物', 0)} · "
        f"陆生 {meta['stats']['byCategory'].get('陆生生物', 0)} · "
        f"海岸 {meta['stats']['byCategory'].get('海岸生物', 0)}。")
    add("> 网页版入口：`星布谷地生物图鉴.html`（单文件、图标内联，双击即用）。")
    add("")
    add("## 怎么读")
    add("")
    add("- **分类**：水生生物（河鱼 / 海鱼）、陆生生物（昆虫 / 陆生节肢 / 软体 / 爬行）、海岸生物（赶海）。")
    add("- **图鉴分组 / 顺序**：按游戏万象收藏的套组顺序排列；组内按 BWIKI 图鉴编号升序（同号按名称）。")
    add("- **生成条件**：活跃季节、出没时间、活跃天气三者需同时满足；产地决定可去的星域 / 星屿；出没地是具体位置。")
    add("- **稀有度**：白色 1 星（收藏积分 23）< 紫色 2 星（46）< 金色 3 星（138）。当前没有蓝色生物。")
    add("- **沐雪季限定**：2026-12-11 ~ 2027-02-22「沐雪季 · 冬日得闲时」，星海旅行 H84 区。")
    add("- **春季未开放（🌸）**：春水鱼游 19 / 滩岸铺春 14 / 虫鸣春晓 17，共 50 种，计入总图鉴；"
        "其中 49 种来自 BWIKI 暂时隐藏的页面（2026-12-14 隐藏），鹤顶粉蝶为在线页；当前冬季版本尚未开放。")
    add("- **编号**：BWIKI 编号不是全局唯一（少量重复），只作检索 / 组内排序参考；网页以名称为唯一键。")
    add("")
    add("## 统计")
    add("")
    add("- 类别：" + " · ".join(f"{k} {v}" for k, v in meta["stats"]["byCategory"].items()))
    add("- 类型：" + " · ".join(f"{k} {v}" for k, v in meta["stats"]["byType"].items()))
    add("- 细分：" + " · ".join(f"{k} {v}" for k, v in meta["stats"]["bySubtype"].items()))
    add("- 稀有度：" + " · ".join(f"{k} {v}" for k, v in meta["stats"]["byRarity"].items()))
    add(f"- 限定：常驻 {sum(1 for c in creatures if not c['limited'])} · 沐雪季限定 {sum(1 for c in creatures if c['limited'])}")
    add(f"- 开放状态：已开放 {sum(1 for c in creatures if c['availability'] == 'open')} · "
        f"春季未开放 {meta.get('springCount', 0)}（其中隐藏页 {meta.get('springHiddenCount', 0)}）")
    add("")

    # 游戏图鉴顺序
    add("## 游戏内图鉴分组与顺序")
    add("")
    add("分组顺序与标签取自 BWIKI 图鉴页的 `GROUP_ORDER` / `CREATURE_TAGS`。")
    add("组内按图鉴编号升序排列；`✦` 数量 = 游戏内稀有度星级。")
    add("")
    for cat in CATEGORY_ORDER:
        cat_groups = [g for g in groups if g["category"] == cat]
        if not cat_groups:
            continue
        add(f"### {cat}（{meta['stats']['byCategory'].get(cat, 0)} 种）")
        add("")
        for g in cat_groups:
            items = [c for c in creatures if c["category"] == cat and c["group"] == g["name"]]
            tags = " · ".join(g["tags"]) if g["tags"] else ""
            add(f"#### {g['name']}（{len(items)} 种）" + (f"　`{tags}`" if tags else ""))
            add("")
            for c in items:
                stars = "✦" * c["rarityStars"]
                extra = []
                if c["limited"]:
                    extra.append("⛄沐雪季")
                if c["availability"] == "spring":
                    extra.append("🌸春季未开放")
                if c["islands"]:
                    extra.append("星屿：" + "、".join(c["islands"]))
                add(f"- **{c['name']}** {stars}（{rarity_short(c['rarityName'])}） · "
                    f"#{c['no']} · {c['subtype']} · {c['season']} / {c['time']} / {c['weather']} · "
                    f"{c['region']} · {c['habitat']}" + (" · " + " · ".join(extra) if extra else ""))
            add("")
    if meta.get("reservedGroups"):
        add("> 分组表中已预留但当前 "
            + str(len(creatures)) + " 种里没有成员的套组："
            + "、".join(f"{g['name']}（{' / '.join(g['tags'])}）" for g in meta["reservedGroups"]))
        add("")

    # 主表
    add("## 全部生物表")
    add("")
    add("| # | 类别 | 类型·细分 | 编号 | 名称 | 稀有度 | 分组 | 季节 | 时间 | 天气 | 产地 | 出没地 | 售价 | 积分 | 尺寸 |")
    add("|---:|---|---|---:|---|---|---|---|---|---|---|---|---|---:|---:|---|")
    for c in creatures:
        name = ("⛄ " if c["limited"] else "") + ("🌸 " if c["availability"] == "spring" else "") + c["name"]
        add("| {order} | {category} | {ts} | {no} | **{name}** | {rar} | {group} | {season} | {time} | {weather} | {region} | {habitat} | {price} | {pts} | {length} |".format(
            order=c["order"] + 1,
            category=md_escape(c["category"]),
            ts=md_escape(f"{c['type']}·{c['subtype']}"),
            no=c["no"],
            name=md_escape(name),
            rar=f"{c['rarityName']} {'✦' * c['rarityStars']}",
            group=md_escape(c["group"]),
            season=md_escape(c["season"]), time=md_escape(c["time"]),
            weather=md_escape(c["weather"]), region=md_escape(c["region"]),
            habitat=md_escape(c["habitat"]), price=md_escape(c["price"]),
            pts=c["collectionPoints"]["total"], length=md_escape(c["length"]),
        ))
    add("")

    # 星屿分布
    island_map: dict[str, list[dict]] = defaultdict(list)
    for c in creatures:
        for isl in c["islands"]:
            island_map[isl].append(c)
    if island_map:
        add(f"## 星海旅行 · 星屿生物分布（{len(island_map)} 座岛）")
        add("")
        add("按「星屿生物及赶海物」字段反查，同一座岛可能同时有多种类别。")
        add("")
        add("| 岛 | 数量 | 生物（类别·稀有度） |")
        add("|---|---:|---|")
        for isl, rows in sorted(island_map.items(), key=lambda kv: (-len(kv[1]), kv[0])):
            names = "、".join(f"{r['name']}（{CATEGORY_SHORT.get(r['category'], r['category'][:1])}·{rarity_short(r['rarityName'])}）" for r in rows)
            add(f"| {isl} | {len(rows)} | {md_escape(names)} |")
        add("")

    # 来源
    add("## 来源与说明")
    add("")
    add("- 数据源：[星布谷地 BWIKI](https://wiki.biligame.com/xbgd/) 「生物筛选 / 生物」页（文本 CC BY-SA 4.0）。")
    add("- 春季系列 49 个隐藏页：BWIKI 页面原始 wikitext（2026-12-14 被编辑暂时隐藏，2026-12-25 抓取）；图标来自 BWIKI `File:<名称>.png`。")
    add("- 图鉴分组顺序：BWIKI `MediaWiki:XbgdCodex.js` 的 `GROUP_ORDER` / `CREATURE_TAGS`。")
    add("- 收藏积分按模板规则依稀有度计算；用途 / 小栖地 / 相关友邻通过语义查询反查。")
    add("- 游戏：《星布谷地》© 米哈游 / HoYoverse。资料为玩家整理，版本更新后以游戏内为准。")
    (OUT_DIR / "生物图鉴.md").write_text("\n".join(lines), encoding="utf-8")


# ---------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-icons", action="store_true", help="跳过图标下载（已有图标保留）")
    ap.add_argument("--refresh-icons", action="store_true", help="强制重新下载全部图标")
    args = ap.parse_args()

    log("抓列表页…")
    list_rows = crawl_list()
    log("  " + " / ".join(f"{cat} {sum(1 for r in list_rows if r['category'] == cat)}" for cat in CATEGORY_ORDER))
    live_names = [r["name"] for r in list_rows]
    if len(live_names) != len(set(live_names)):
        dup = [n for n, k in Counter(live_names).items() if k > 1]
        raise RuntimeError(f"列表页出现重名: {dup}")
    live_set = set(live_names)
    hidden_names = [n for n in HIDDEN_SPRING_PAGES if n not in live_set]
    names = live_names + hidden_names

    log("抓详情页模板…")
    templates = fetch_templates(names)
    log(f"  详情模板 {len(templates)}/{len(names)}")

    # 把 BWIKI 暂时隐藏的春季页面（不在列表页）补进来
    hidden_rows = []
    icon_urls = {}
    if hidden_names:
        missing_hidden = [n for n in hidden_names if n not in templates]
        if missing_hidden:
            log(f"  ! 隐藏春季页缺失 {len(missing_hidden)}: {missing_hidden}")
        hidden_ok = [n for n in hidden_names if n in templates]
        hidden_rows = [row_from_template(n, templates[n]) for n in hidden_ok]
        icon_urls = fetch_file_icon_urls(hidden_ok)
        missing_icon = [n for n in hidden_ok if n not in icon_urls]
        if missing_icon:
            log(f"  ! 隐藏春季页缺少图标 {len(missing_icon)}: {missing_icon}")
        for r in hidden_rows:
            r["iconUrl"] = icon_urls.get(r["name"])
        log(f"  + 隐藏春季页 {len(hidden_rows)} 条（春水鱼游 / 滩岸铺春 / 虫鸣春晓）")
        list_rows.extend(hidden_rows)
    row_by_name = {r["name"]: r for r in list_rows}

    log("抓图鉴分组元数据…")
    group_order, group_tags, gadget_updated = fetch_group_meta()
    log(f"  分组顺序 {len(group_order)} · 标签 {len(group_tags)}")

    log("组装数据 & 反查用途/小栖地/友邻…")
    data = build_data(list_rows, templates, group_order, group_tags, gadget_updated)

    log("处理图标…")
    if args.skip_icons:
        for c in data["creatures"]:
            fname = safe_filename(c["name"]) + ".webp"
            c["icon"] = f"icons/{fname}" if (ICON_DIR / fname).exists() else ""
    else:
        for i, c in enumerate(data["creatures"], 1):
            row = row_by_name.get(c["name"], {})
            # 列表顺序与最终顺序不同，用名称对应源行
            c["icon"] = prepare_icon({"name": c["name"], "iconUrl": row.get("iconUrl")},
                                     refresh=args.refresh_icons, skip=False)
            if i % 30 == 0:
                log(f"  图标 {i}/{len(data['creatures'])}")
    missing_icons = [c["name"] for c in data["creatures"] if not c["icon"]]
    if missing_icons:
        log(f"  ! 缺少图标 {len(missing_icons)}: {missing_icons[:10]}")

    # 重新排序后 icon 已写入；组内/整表顺序保持不变
    write_json(data)
    write_data_js(data)
    write_csv(data)
    write_markdown(data)

    meta = data["meta"]
    log(f"\n完成：{len(data['creatures'])} 种生物 → {OUT_DIR}")
    log("  类别 " + str(dict(Counter(c["category"] for c in data["creatures"]))))
    log("  稀有度 " + str(dict(Counter(c["rarityName"] for c in data["creatures"]))))
    log("  类型 " + str(dict(Counter(c["type"] for c in data["creatures"]))))
    log("  分组 " + str(len(data["groups"])) + " 个")


if __name__ == "__main__":
    main()
