# -*- coding: utf-8 -*-
"""从两张攻略原图里导出 87 个花色图标 + 6 个矮牵牛图标（BWIKI）+ 生成网页用的 data.js。

用法：在 src/tools 下运行  python build_assets.py
依赖：pillow、numpy
原图放在本板块的  原图/攻略原图1.png、原图/攻略原图2.png
矮牵牛图标（2026-12 新花，攻略图里还没有）放在  原图/矮牵牛/*.png
"""
import json
import os
from collections import deque

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)                       # src/
ROOT = os.path.dirname(OUT)                       # 种花清单/
ICON_DIR = os.path.join(OUT, "icons")
SRC_DIR = os.path.join(ROOT, "原图")

im1 = Image.open(os.path.join(SRC_DIR, "攻略原图1.png")).convert("RGB")
im2 = Image.open(os.path.join(SRC_DIR, "攻略原图2.png")).convert("RGB")

R = [(33, 819), (892, 1669), (1745, 2526)]
C = [(18, 618), (658, 1258)]
T = [(25, 527), (12, 397), (424, 809), (836, 1221), (1248, 1632)]
B = [(578, 1248), (16, 529), (565, 1078), (1115, 1627)]

# ---------------- 图鉴抠图 ----------------
SPECIES_ICON = [
    ("雏菊", im1, R[0], C[1], ["白雏菊", "黄雏菊", "青雏菊", "淡粉雏菊", "青夏雏菊", "堇紫雏菊"]),
    ("月季", im1, R[2], C[0], ["粉月季", "蓝月季", "青月季", "紫霞月季", "奶黄月季", "黑绒月季"]),
    ("百合花", im2, T[0], T[2], ["白百合", "黄百合", "青百合", "灿黄百合", "紫霞百合", "黑绒百合"]),
    ("向日葵", im1, R[1], C[1], ["红向日葵", "黄向日葵", "绿向日葵", "炽橙向日葵", "奶黄向日葵", "淡粉向日葵"]),
    ("帝王花", im2, T[0], T[1], ["紫帝王花", "白帝王花", "红帝王花", "奶桃帝王花", "瑰茶帝王花", "炽霞帝王花"]),
    ("朱顶红", im1, R[2], C[1], ["橘朱顶红", "红朱顶红", "白朱顶红", "雀黄朱顶红", "奶桃朱顶红", "青夏朱顶红"]),
    ("小丽花", im1, R[0], C[0], ["黄小丽花", "橙小丽花", "青小丽花", "淡粉小丽花", "奶黄小丽花", "嫣紫小丽花", "奶桃小丽花"]),
    ("风铃草", im1, R[1], C[0], ["白风铃草", "青风铃草", "黄风铃草", "浅粉风铃草", "淡蓝风铃草", "绯粉风铃草", "星漫风铃草"]),
    ("紫罗兰", im2, T[0], T[3], ["紫罗兰", "粉紫罗兰", "青紫罗兰", "嫣红紫罗兰", "鹅黄紫罗兰", "嫣夜紫罗兰", "雾绒紫罗兰", "星什紫罗兰"]),
    ("大花马齿苋", im2, T[0], T[4], ["白大花马齿苋", "紫大花马齿苋", "黄大花马齿苋", "嫣红大花马齿苋", "奶桃大花马齿苋", "霞粉大花马齿苋", "炽橙大花马齿苋", "绮霞大花马齿苋"]),
    ("冰凌花", im2, B[0], B[1], ["橙冰凌花", "红冰凌花", "白冰凌花", "奶黄冰凌花", "奶桃冰凌花", "浅蓝冰凌花", "寒霜冰凌花"]),
    ("百子莲", im2, B[0], B[2], ["蓝百子莲", "紫百子莲", "白百子莲", "蓝白百子莲", "奶桃百子莲", "摇蓝百子莲", "黑绒百子莲"]),
    ("美人蕉", im2, B[0], B[3], ["橙美人蕉", "黄美人蕉", "红美人蕉", "炽金美人蕉", "奶桃美人蕉", "玉金美人蕉", "香槟美人蕉"]),
]

THR = 13
OVR = {k: dict(y=(70, 102), xs=[(25 + 45 * i - 17, 25 + 45 * i + 17) for i in range(8)])
       for k in ("紫罗兰", "大花马齿苋")}

# 矮牵牛：2026-12 新花，攻略原图里没有，图标取自 BWIKI（原图/矮牵牛/<花色>.png，256px 透明底）
PETUNIA_ICON = ["白矮牵牛", "红矮牵牛", "紫矮牵牛", "朝颜矮牵牛", "浅紫矮牵牛", "浅蓝矮牵牛"]
PETUNIA_DIR = os.path.join(SRC_DIR, "矮牵牛")
PETUNIA_H = 90          # 最终图标高度；页面上 chip 只有 38px，留足 2 倍


def fit_icon(im, target_h):
    """裁掉透明边，按比例缩到 target_h 高（矮牵牛图标自带透明底，不用抠图）"""
    bbox = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        im = im.crop(bbox)
    w = max(1, round(im.width * target_h / im.height))
    return im.resize((w, target_h), Image.LANCZOS)


def find_label_band(a):
    lum = a.mean(axis=2)
    h, w = lum.shape
    dense = (lum < 140).sum(axis=1).astype(float)
    sm = np.convolve(dense, np.ones(3) / 3, mode="same")
    lo, hi = int(h * 0.14), int(h * 0.45)
    y = lo + int(np.argmax(sm[lo:hi]))
    th = 0.10 * w
    top = y
    while top > lo and sm[top - 1] > th:
        top -= 1
    bot = y
    while bot < hi and sm[bot + 1] > th:
        bot += 1
    return top, bot


def clean_edges(crop):
    a = np.asarray(crop).astype(int)
    for _ in range(40):
        lum = a.mean(axis=2)
        mx, mn = a.max(axis=2), a.min(axis=2)
        sat = (mx - mn) / np.maximum(mx, 1)
        if a.shape[0] > 8 and (lum[0] < 175).mean() > 0.62:
            a = a[1:]
        elif a.shape[0] > 8 and (lum[-1] < 175).mean() > 0.62:
            a = a[:-1]
        elif a.shape[1] > 10 and (sat[:, 0] < 0.2).mean() > 0.6 and 100 < lum[:, 0].mean() < 215:
            a = a[:, 1:]
        elif a.shape[1] > 10 and (sat[:, -1] < 0.2).mean() > 0.6 and 100 < lum[:, -1].mean() < 215:
            a = a[:, :-1]
        else:
            break
    return Image.fromarray(a.astype(np.uint8))


def largest_blob_bbox(mask):
    H, Wd = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    best, best_area = None, 0
    for y in range(H):
        for x in range(Wd):
            if not mask[y, x] or seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            area = 0
            y0 = y1 = y
            x0 = x1 = x
            while q:
                cy, cx = q.popleft()
                area += 1
                y0, y1 = min(y0, cy), max(y1, cy)
                x0, x1 = min(x0, cx), max(x1, cx)
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < Wd and mask[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((ny, nx))
            if y0 == 0:
                continue
            if area > best_area:
                best_area, best = area, (x0, y0, x1 + 1, y1 + 1)
    if best is None:
        ys, xs = np.where(mask)
        if len(ys) == 0:
            return None
        return (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    return best


def extract(im, yb, xb, names, key):
    a = np.asarray(im.crop((xb[0], yb[0], xb[1], yb[1]))).astype(int)
    h, w = a.shape[:2]
    lt, lb = find_label_band(a)
    iy0 = max(0, lt - int(w * 0.080) - 10)
    iy1 = lt - 4
    x0m, x1m = int(w * 0.04), int(w * 0.96)
    band = a[iy0:iy1, x0m:x1m]
    bg = np.median(np.concatenate([band[:, :6].reshape(-1, 3), band[:, -6:].reshape(-1, 3)]), axis=0)
    mask = np.abs(band - bg).max(axis=2) > THR
    keep = np.zeros_like(mask)
    for x in range(mask.shape[1]):
        col = mask[:, x]
        run = 0
        for y in range(len(col)):
            run = run + 1 if col[y] else 0
            if run >= 4:
                keep[y - run + 1:y + 1, x] = True
    cols = keep.sum(axis=0) > 0
    runs, s = [], None
    for x in range(len(cols)):
        if cols[x] and s is None:
            s = x
        if not cols[x] and s is not None:
            runs.append([s, x - 1])
            s = None
    if s is not None:
        runs.append([s, len(cols) - 1])
    gap = max(2, int(w * 0.02))
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] <= gap:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    merged = [m for m in merged if m[1] - m[0] >= max(4, w * 0.015)]
    if len(merged) == len(names) - 1:
        ws = sorted(m[1] - m[0] for m in merged[1:])
        wm = ws[len(ws) // 2]
        if merged[0][1] - merged[0][0] > 1.7 * wm:
            merged[0] = [merged[0][1] - int(wm), merged[0][1]]

    if key in OVR:
        iy0, iy1 = OVR[key]["y"]
        b2 = a[iy0:iy1]
        bg = np.median(b2[b2.mean(axis=2) > 200].reshape(-1, 3), axis=0)
        spans, base = OVR[key]["xs"], 0
    else:
        spans = [(m[0] + x0m, m[1] + x0m) for m in merged]
        base = 0

    icons = []
    for (sx0, sx1) in spans:
        cx0 = max(0, int(sx0) + base - 2)
        cx1 = min(w, int(sx1) + base + 3)
        sub = a[iy0:iy1, cx0:cx1]
        m = np.abs(sub - bg).max(axis=2) > THR
        bb = largest_blob_bbox(m)
        if bb is None:
            icons.append(None)
            continue
        crop = Image.fromarray(sub[bb[1]:bb[3], bb[0]:bb[2]].astype(np.uint8))
        crop = clean_edges(crop)
        b3 = np.asarray(crop).astype(int)
        d2 = np.abs(b3 - bg).max(axis=2) > THR
        ys, xs = np.where(d2)
        if len(ys):
            crop = crop.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        icons.append(crop)
    return icons


# ---------------- 排布数据（与排布图一致） ----------------
def combos_of():
    d = {
        "雏菊": [("白雏菊", "黄雏菊", "淡粉雏菊"), ("青雏菊", "青雏菊", "青夏雏菊"), ("青夏雏菊", "淡粉雏菊", "堇紫雏菊")],
        "月季": [("蓝月季", "粉月季", "紫霞月季"), ("青月季", "青月季", "奶黄月季"), ("紫霞月季", "紫霞月季", "黑绒月季")],
        "百合花": [("白百合", "黄百合", "灿黄百合"), ("青百合", "青百合", "紫霞百合"), ("紫霞百合", "紫霞百合", "黑绒百合")],
        "向日葵": [("黄向日葵", "红向日葵", "炽橙向日葵"), ("绿向日葵", "绿向日葵", "奶黄向日葵"), ("奶黄向日葵", "炽橙向日葵", "淡粉向日葵")],
        "帝王花": [("白帝王花", "紫帝王花", "奶桃帝王花"), ("红帝王花", "红帝王花", "瑰茶帝王花"), ("瑰茶帝王花", "瑰茶帝王花", "炽霞帝王花")],
        "朱顶红": [("白朱顶红", "红朱顶红", "奶桃朱顶红"), ("橘朱顶红", "橘朱顶红", "雀黄朱顶红"), ("雀黄朱顶红", "雀黄朱顶红", "青夏朱顶红")],
        "小丽花": [("黄小丽花", "橙小丽花", "淡粉小丽花"), ("黄小丽花", "青小丽花", "奶黄小丽花"),
                   ("淡粉小丽花", "淡粉小丽花", "嫣紫小丽花"), ("奶黄小丽花", "淡粉小丽花", "奶桃小丽花")],
        "风铃草": [("青风铃草", "黄风铃草", "淡蓝风铃草"), ("白风铃草", "白风铃草", "浅粉风铃草"),
                   ("浅粉风铃草", "黄风铃草", "绯粉风铃草"), ("淡蓝风铃草", "绯粉风铃草", "星漫风铃草")],
        "紫罗兰": [("紫罗兰", "粉紫罗兰", "嫣红紫罗兰"), ("粉紫罗兰", "青紫罗兰", "鹅黄紫罗兰"),
                   ("嫣红紫罗兰", "紫罗兰", "嫣夜紫罗兰"), ("嫣夜紫罗兰", "嫣夜紫罗兰", "雾绒紫罗兰"),
                   ("鹅黄紫罗兰", "嫣夜紫罗兰", "星什紫罗兰")],
        "大花马齿苋": [("白大花马齿苋", "紫大花马齿苋", "嫣红大花马齿苋"), ("黄大花马齿苋", "紫大花马齿苋", "炽橙大花马齿苋"),
                       ("嫣红大花马齿苋", "白大花马齿苋", "奶桃大花马齿苋"), ("奶桃大花马齿苋", "黄大花马齿苋", "绮霞大花马齿苋"),
                       ("奶桃大花马齿苋", "奶桃大花马齿苋", "霞粉大花马齿苋")],
        "冰凌花": [("白冰凌花", "红冰凌花", "奶桃冰凌花"), ("白冰凌花", "橙冰凌花", "奶黄冰凌花"),
                   ("奶黄冰凌花", "白冰凌花", "浅蓝冰凌花"), ("浅蓝冰凌花", "白冰凌花", "寒霜冰凌花")],
        "百子莲": [("白百子莲", "蓝百子莲", "蓝白百子莲"), ("白百子莲", "紫百子莲", "奶桃百子莲"),
                   ("蓝白百子莲", "白百子莲", "摇蓝百子莲"), ("奶桃百子莲", "紫百子莲", "黑绒百子莲")],
        "美人蕉": [("黄美人蕉", "黄美人蕉", "炽金美人蕉"), ("红美人蕉", "橙美人蕉", "奶桃美人蕉"),
                   ("炽金美人蕉", "炽金美人蕉", "玉金美人蕉"), ("奶桃美人蕉", "玉金美人蕉", "香槟美人蕉")],
        # 矮牵牛：游戏未公布配方，这 3 条是玩家整理（白+紫→浅紫 一说，别站有 紫+紫 的旧写法），暂无实测
        "矮牵牛": [("白矮牵牛", "红矮牵牛", "朝颜矮牵牛"),
                   ("白矮牵牛", "紫矮牵牛", "浅紫矮牵牛"),
                   ("朝颜矮牵牛", "浅紫矮牵牛", "浅蓝矮牵牛")],
    }
    # 按排布图里的阅读顺序（第 1 列开始）排列，统计区也跟着这个顺序
    order = ["小丽花", "风铃草", "冰凌花", "百子莲", "紫罗兰", "大花马齿苋",
             "美人蕉", "百合花", "帝王花", "向日葵", "朱顶红", "雏菊", "月季", "矮牵牛"]
    return {k: d[k] for k in order}


SPECIES_STYLE = {
    "小丽花": ("#f7ecdb", "#cbae84"),
    "风铃草": ("#d3efec", "#4fa39e"),
    "冰凌花": ("#cedcf8", "#5f7fc8"),
    "百子莲": ("#e6e6f8", "#9696c8"),
    "紫罗兰": ("#eae2f5", "#a08abe"),
    "大花马齿苋": ("#dff0e7", "#80b29c"),
    "美人蕉": ("#fde7d8", "#d49c7a"),
    "百合花": ("#e6f2de", "#90ba84"),
    "帝王花": ("#f0e4f2", "#b08aba"),
    "向日葵": ("#fae8c8", "#cca66a"),
    "朱顶红": ("#fbe3dc", "#d09482"),
    "雏菊": ("#fbf0d2", "#c8ac68"),
    "月季": ("#fbe4e8", "#ce949e"),
    "矮牵牛": ("#f7eaf7", "#b47cb8"),
}

# 三种花所属区域（禾夏 / 塔法 是常驻商店，星屿是星海探索旅行带回来的 7 种）
REGION = {
    "雏菊": "禾夏", "月季": "禾夏", "百合花": "禾夏",
    "向日葵": "塔法", "帝王花": "塔法", "朱顶红": "塔法",
    "小丽花": "星屿", "风铃草": "星屿", "紫罗兰": "星屿", "大花马齿苋": "星屿",
    "冰凌花": "星屿", "百子莲": "星屿", "美人蕉": "星屿",
    "矮牵牛": "任务",
}

# 成品花速查：只列“不再当父本”的最终产物（当前 23 个）。
# 顺序 = 页面上按品种分组的展示顺序（先星屿，再禾夏，再塔法）。
# 每项是 (品种, 该品种里的第几号组合)，最终产物由 combos_of() 反查，写死名字容易打错。
FINAL_ORDER = [
    ("小丽花", 2), ("风铃草", 3), ("冰凌花", 0), ("百子莲", 2), ("紫罗兰", 3),
    ("小丽花", 3), ("冰凌花", 3), ("百子莲", 3), ("紫罗兰", 4),
    ("美人蕉", 3),
    ("大花马齿苋", 1), ("大花马齿苋", 3), ("大花马齿苋", 4),
    ("百合花", 0), ("百合花", 2), ("雏菊", 2), ("月季", 1), ("月季", 2),
    ("帝王花", 0), ("帝王花", 2), ("向日葵", 2), ("朱顶红", 0), ("朱顶红", 2),
    ("矮牵牛", 2),
]

GRID = [
    [("小丽花", 0), ("小丽花", 1), ("紫罗兰", 0), ("大花马齿苋", 0), ("美人蕉", 0), ("美人蕉", 1)],
    [("小丽花", 2), ("小丽花", 3), ("紫罗兰", 1), ("大花马齿苋", 1), ("美人蕉", 2), ("美人蕉", 3)],
    [("风铃草", 0), ("风铃草", 1), ("紫罗兰", 2), ("大花马齿苋", 2), ("百合花", 0), ("帝王花", 0)],
    [("风铃草", 2), ("风铃草", 3), ("紫罗兰", 3), ("大花马齿苋", 3), ("百合花", 1), ("帝王花", 1)],
    [("冰凌花", 0), ("冰凌花", 1), ("紫罗兰", 4), ("大花马齿苋", 4), ("百合花", 2), ("帝王花", 2)],
    [("冰凌花", 2), ("冰凌花", 3), ("雏菊", 0), ("月季", 0), ("向日葵", 0), ("朱顶红", 0)],
    [("百子莲", 0), ("百子莲", 1), ("雏菊", 1), ("月季", 1), ("向日葵", 1), ("朱顶红", 1)],
    [("百子莲", 2), ("百子莲", 3), ("雏菊", 2), ("月季", 2), ("向日葵", 2), ("朱顶红", 2)],
]

# 6×8 布局之外的新花：矮牵牛 3 个组合，横向排在最后（r = len(GRID)），不动原来的 48 格
EXTRA = [("矮牵牛", 0), ("矮牵牛", 1), ("矮牵牛", 2)]


def main():
    # 1. 抠图标
    icons = {}
    for name, im, yb, xb, names in SPECIES_ICON:
        got = extract(im, yb, xb, names, name)
        for n, ic in zip(names, got):
            if ic is None:
                raise RuntimeError("图标缺失：" + n)
            icons[n] = ic

    # 1b. 矮牵牛图标（BWIKI 原图，透明底，等比缩小即可）
    for n in PETUNIA_ICON:
        p = os.path.join(PETUNIA_DIR, n + ".png")
        if not os.path.exists(p):
            raise RuntimeError("矮牵牛图标缺失：" + p)
        icons[n] = fit_icon(Image.open(p).convert("RGBA"), PETUNIA_H)

    # 2. 统一 2 倍尺寸导出
    os.makedirs(ICON_DIR, exist_ok=True)
    combos = combos_of()
    # 杂交花 = 出现在任一组合“结果”里的花色；其余是基础色（商店 / 星屿直接获取，采摘不退化）
    hybrid = {c for rows in combos.values() for _, _, c in rows}
    # 稀有度：基础色 = 0(白)；子代 = max(亲本) + 1 → 1(蓝) / 2(紫) / 3(金)
    all_names = {n for rows in combos.values() for t in rows for n in t}
    quality = {n: 0 for n in all_names if n not in hybrid}
    changed = True
    while changed:
        changed = False
        for rows in combos.values():
            for a, b, c in rows:
                if c in quality:
                    continue
                if a in quality and b in quality:
                    quality[c] = max(quality[a], quality[b]) + 1
                    changed = True
    missing = all_names - set(quality)
    if missing:
        raise RuntimeError("稀有度推导失败：%s" % missing)
    if max(quality.values()) > 3:
        raise RuntimeError("稀有度超过金色：%s" % {n: q for n, q in quality.items() if q > 3})
    order = []
    for sp, rows in combos.items():
        for a, b, c in rows:
            for n in (a, b, c):
                if n not in order:
                    order.append(n)
    flowers = {}
    for i, n in enumerate(order, 1):
        ic = icons[n]
        # 攻略图抠出来的图标都是小图，统一放大 2 倍；矮牵牛已经是目标尺寸
        big = ic if n in PETUNIA_ICON else ic.resize((ic.width * 2, ic.height * 2), Image.LANCZOS)
        fn = f"{i}.png"
        big.save(os.path.join(ICON_DIR, fn), optimize=True)
        flowers[n] = {"icon": f"icons/{fn}", "sp": None, "hybrid": n in hybrid,
                      "quality": quality[n]}

    for sp, rows in combos.items():
        for a, b, c in rows:
            for n in (a, b, c):
                flowers[n]["sp"] = sp

    cells = []
    for r, row in enumerate(GRID):
        for c, (sp, idx) in enumerate(row):
            a, b, cc = combos[sp][idx]
            cells.append({"r": r, "col": c, "sp": sp, "idx": idx,
                          "a": a, "b": b, "res": cc})

    # 额外区（矮牵牛）接在第 8 行下面，保持横向排列，不改动原来的 8×6
    for c, (sp, idx) in enumerate(EXTRA):
        a, b, cc = combos[sp][idx]
        cells.append({"r": len(GRID), "col": c, "sp": sp, "idx": idx,
                      "a": a, "b": b, "res": cc})

    # 最终产物 = 从没被当作父本用过的花色；它们的格子种完就不用再留种了
    used = set()
    for c in cells:
        used.add(c["a"])
        used.add(c["b"])
    finals = {c["res"] for c in cells if c["res"] not in used}

    # 成品花速查（校验：不多不少，正好覆盖全部最终产物）
    by_key = {(c["sp"], c["idx"]): c for c in cells}
    final_cells = []
    for sp, idx in FINAL_ORDER:
        src = by_key[(sp, idx)]
        name = src["res"]
        if name not in finals:
            raise RuntimeError("成品花速查里放了还要继续杂交的花：%s（%s）" % (name, sp))
        final_cells.append({"sp": sp, "idx": idx, "name": name,
                            "fromR": src["r"], "fromCol": src["col"]})
    placed = {f["name"] for f in final_cells}
    if placed != finals:
        raise RuntimeError("成品花速查漏了：%s；多了：%s" % (finals - placed, placed - finals))

    species = [{"name": sp, "region": REGION[sp], "fill": SPECIES_STYLE[sp][0], "line": SPECIES_STYLE[sp][1],
                "count": len(combos[sp])} for sp in combos]

    data = {"version": 1, "rows": len(GRID), "cols": 6,
            "species": species, "flowers": flowers, "cells": cells, "finals": final_cells}
    js = "/* 由 tools/build_assets.py 自动生成，请勿手改 */\nwindow.FLOWER_DATA = " + \
         json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
    with open(os.path.join(OUT, "data.js"), "w", encoding="utf-8") as f:
        f.write(js)
    print("图标", len(order), "个；格子", len(cells), "个；最终产物", len(final_cells), "个；data.js 已生成")


if __name__ == "__main__":
    main()