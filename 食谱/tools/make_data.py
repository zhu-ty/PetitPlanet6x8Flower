# -*- coding: utf-8 -*-
"""把 source/wiki_pages.json（160 个菜肴页的 wikitext）转成网页用的 data.js。

160 道 = 普通 119 + 秘制 21 + 什锦 9 + 盛宴 8 + 失败产物 3。
额外字段：
  - rarity      菜肴稀有度 1 白 / 3 蓝 / 4 紫 / 5 金
  - quality     食材品质要求 0 无 / 2 紫 / 3 金
  - upgrade     概率升阶目标；upgradeFrom 反查来源
  - feast       同分类烹饪可概率产出的奇迹盛宴
  - failure     失败时对应厨具的失败产物
  - origin      秘制的来源（友邻 / 生日 / 活动）
用法：python make_data.py
"""
import io
import json
import os
import re
from collections import defaultdict, Counter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "source", "wiki_pages.json")
TSV = os.path.join(ROOT, "source", "wiki_food.tsv")
OUT = os.path.join(ROOT, "data.js")

FEAST = {
    "主食": "奇迹盛宴丰年饭",
    "烧烤": "奇迹盛宴大烤串",
    "炖菜": "奇迹盛宴大锅炖",
    "炒菜": "奇迹盛宴极火炒",
    "炸物": "奇迹盛宴炸串碗",
    "汤羹": "奇迹盛宴瓦罐汤",
    "甜点": "奇迹盛宴甜点塔",
    "饮品": "奇迹盛宴畅饮桶",
}
FAIL = {"煮锅": "神秘的菜", "烤箱": "神秘的烘焙", "榨汁机": "神秘的果汁"}
SPECIAL_ID = {
    "神秘的果汁": "m1", "神秘的烘焙": "m2", "神秘的菜": "m3",
    "庆祝时刻蛋糕": "c1", "原香醇麦蛋糕": "c2",
    "阳光菠菠蛋糕": "c3", "鲜莓慕雪蛋糕": "c4",
}
KIND_ORDER = ["普通", "秘制", "什锦", "盛宴", "失败"]


def fields(text):
    f = {}
    for line in text.splitlines():
        if line.startswith("|") and "=" in line:
            k, v = line[1:].split("=", 1)
            f[k.strip()] = v.strip()
    return f


def load_flavor():
    out = {}
    if not os.path.exists(TSV):
        return out
    with io.open(TSV, encoding="utf-8") as fh:
        for line in fh:
            cols = line.rstrip("\n").split("\t")
            if len(cols) >= 11 and cols[1].strip():
                out[cols[1].strip()] = cols[10].strip()
    return out


def parse_items(raw):
    items = []
    for name, qty in re.findall(r"([^、]+?)\s*\*\s*(\d+)", raw):
        name = name.strip()
        q = 0
        if name.startswith("金色"):
            q = 3
        elif name.startswith("紫色"):
            q = 2
        items.append({"name": name, "qty": int(qty), "quality": q})
    return items


def parse_effect(raw):
    raw = (raw or "").strip()
    if not raw:
        return "", "", "", ""
    m = re.match(r"^(.*?)\*(.*)$", raw)
    main, extra = (m.group(1).strip(), m.group(2).strip()) if m else (raw, "")
    lv = ""
    mm = re.match(r"^(.*?)\s*([一二三]阶)$", main)
    if mm:
        base, lv = mm.group(1).strip(), mm.group(2)
    else:
        base = main
    return main, extra, base, lv


def main():
    pages = json.load(io.open(SRC, encoding="utf-8"))
    flavor_tsv = load_flavor()
    rows = []

    for title, text in pages.items():
        f = fields(text)
        if f.get("类别") != "菜肴":
            continue

        if f.get("分组") == "奇迹盛宴":
            kind = "盛宴"
        elif f.get("类型") == "神秘菜肴":
            kind = "失败"
        elif "什锦" in title:
            kind = "什锦"
        elif f.get("秘方") == "是":
            kind = "秘制"
        else:
            kind = "普通"

        no = f.get("编号", "")
        rid = no if no.isdigit() else SPECIAL_ID.get(title, "x")
        src = f.get("菜谱获得途径", "")
        if kind == "秘制":
            origin = "生日" if "生日" in src else ("活动" if "活动" in src else "友邻")
        elif kind == "盛宴":
            origin = "概率产出"
        elif kind == "失败":
            origin = "烹饪失败"
        elif kind == "什锦":
            origin = "通用"
        else:
            origin = ""

        typ = f.get("类型", "")
        sub = f.get("细分", "")
        if kind == "失败":
            typ, sub = "失败产物", ""
        if kind == "盛宴":
            sub = ""

        raw_ing = f.get("食材", "")
        ing_display = re.sub(r"\*(\d+)", r" × \1", raw_ing)
        items = parse_items(raw_ing)
        quality = max([it["quality"] for it in items] or [0])

        eff, eff_extra, eff_name, eff_lv = parse_effect(f.get("食用效果", ""))
        cat = sub or typ
        rows.append({
            "id": rid,
            "no": int(no) if no.isdigit() else 0,
            "name": title,
            "kind": kind,
            "origin": origin,
            "rarity": int(f.get("稀有度", "0") or 0),
            "difficulty": f.get("难度", ""),
            "type": typ,
            "sub": sub,
            "tool": f.get("厨具", ""),
            "level": ("Lv." + f["烹饪能力"]) if f.get("烹饪能力") else "",
            "ingredients": ing_display,
            "items": items,
            "quality": quality,
            "stamina": int(f.get("体力恢复", "0") or 0),
            "effect": eff,
            "effectExtra": eff_extra,
            "effectName": eff_name,
            "effectLevel": eff_lv,
            "flavor": f.get("星系风味", "") or flavor_tsv.get(title, ""),
            "upgrade": f.get("概率升阶", ""),
            "feast": ("" if kind in ("盛宴", "失败") else FEAST.get(cat, "")),
            "failure": ("" if kind in ("盛宴", "失败") else FAIL.get(f.get("厨具", ""), "")),
            "icon": "icons/%s.webp" % rid,
        })

    rev = defaultdict(list)
    for r in rows:
        if r["upgrade"]:
            rev[r["upgrade"]].append(r["name"])
    for r in rows:
        r["upgradeFrom"] = rev.get(r["name"], [])

    rows.sort(key=lambda r: (KIND_ORDER.index(r["kind"]), r["no"], r["name"]))
    kinds = Counter(r["kind"] for r in rows)
    data = {
        "version": 1,
        "total": len(rows),
        "counts": {
            "kind": {k: kinds[k] for k in KIND_ORDER},
            "quality": {str(q): sum(1 for r in rows if r["quality"] == q) for q in (0, 2, 3)},
            "rarity": {str(q): sum(1 for r in rows if r["rarity"] == q) for q in (1, 3, 4, 5)},
        },
        "recipes": rows,
    }
    js = ("/* 由 tools/make_data.py 从 source/wiki_pages.json 生成，请勿手改 */\n"
          "window.RECIPE_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
    with io.open(OUT, "w", encoding="utf-8", newline="") as fh:
        fh.write(js)
    print("菜谱 %d；类别 %s；品质 %s" % (len(rows), dict(kinds), data["counts"]["quality"]))


if __name__ == "__main__":
    main()
