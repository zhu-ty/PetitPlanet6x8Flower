# -*- coding: utf-8 -*-
"""
把 生物图鉴/ 打包成单文件网页 星布谷地生物图鉴.html
====================================================
- 读取 index.html / style.css / app.js / data.js
- 把 data.js 里 268 条生物的 icons/<名>.webp 转成 base64 data URI 内联
- 输出 ../星布谷地生物图鉴.html（无外链脚本 / 样式 / 图标，双击即用）

用法：
  cd 生物图鉴/tools
  python build_single.py
"""

from __future__ import annotations

import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "星布谷地生物图鉴.html"


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def main() -> None:
    html = read_text(ROOT / "index.html")
    css = read_text(ROOT / "style.css")
    app_js = read_text(ROOT / "app.js")
    data_js = read_text(ROOT / "data.js")

    m = re.search(r"window\.CREATURE_DATA\s*=\s*(\{.*\})\s*;?\s*$", data_js, re.S)
    if not m:
        raise RuntimeError("无法从 data.js 解析 CREATURE_DATA")
    data = json.loads(m.group(1))
    data.setdefault("meta", {})["singleFile"] = True

    missing = []
    inlined = 0
    for c in data.get("creatures", []):
        rel = c.get("icon") or ""
        if not rel:
            continue
        path = ROOT / rel
        if not path.exists():
            missing.append(rel)
            continue
        raw = path.read_bytes()
        b64 = base64.b64encode(raw).decode("ascii")
        c["icon"] = "data:image/webp;base64," + b64
        inlined += 1
    if missing:
        raise RuntimeError(f"缺少图标文件 {len(missing)} 个，例如：{missing[:5]}")

    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    # 防止 </script> 出现在数据里（当前数据没有，做一层保险）
    payload = payload.replace("</", "<\\/")

    # 替换样式（原地替换 <link>）
    style_tag = "<style>\n" + css + "\n</style>"
    new_html = re.sub(
        r'<link\s+rel="stylesheet"\s+href="style\.css"\s*/?>',
        lambda _m: style_tag,
        html,
        count=1,
    )
    if "<style>" not in new_html:
        raise RuntimeError("index.html 里没找到 style.css 的 link 标签")

    data_tag = "<script>\n/* 由 crawl_creatures.py 生成并内联，请勿手改 */\n" \
               f"window.CREATURE_DATA = {payload};\n</script>"
    new_html = re.sub(
        r'<script\s+src="data\.js"\s*>\s*</script>',
        lambda _m: data_tag,
        new_html,
        count=1,
    )
    if "window.CREATURE_DATA = " not in new_html:
        raise RuntimeError("index.html 里没找到 data.js 的 script 标签")

    app_tag = "<script>\n" + app_js.replace("</script", "<\\/script") + "\n</script>"
    new_html = re.sub(
        r'<script\s+src="app\.js"\s*>\s*</script>',
        lambda _m: app_tag,
        new_html,
        count=1,
    )
    if app_tag not in new_html:
        raise RuntimeError("index.html 里没找到 app.js 的 script 标签")

    OUT.write_text(new_html, encoding="utf-8")

    size_kb = OUT.stat().st_size / 1024
    print(f"已生成 {OUT.name}：{size_kb:.1f} KB，内联图标 {inlined} 个，生物 {len(data.get('creatures', []))} 种")
    # 简单的自检：不应再有外部脚本 / 样式 / 图标引用
    bad = []
    if re.search(r'<script[^>]+src=', new_html):
        bad.append("外部 script")
    if re.search(r'<link[^>]+rel="stylesheet"', new_html):
        bad.append("外部 stylesheet")
    if "icons/" in app_js and '<img src="icons/' in new_html:
        bad.append("外部图标路径")
    if bad:
        print("警告：" + "、".join(bad), file=sys.stderr)


if __name__ == "__main__":
    main()
