# -*- coding: utf-8 -*-
"""把 checklist/ 打成一个自包含的单文件 HTML（图标转 base64 内联）。

用法：python build_single.py
输出：仓库根目录/分享版/星布谷地种花清单_单文件版.html
"""
import base64
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.dirname(HERE)                 # checklist/
ROOT = os.path.dirname(SRC)                 # 星布谷地花朵/

OUT_NAME = "星布谷地种花清单_单文件版.html"


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def data_uri(rel):
    with open(os.path.join(SRC, rel), "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode("ascii")


def main():
    html = read(os.path.join(SRC, "index.html"))
    css = read(os.path.join(SRC, "style.css"))
    app = read(os.path.join(SRC, "app.js"))
    data = read(os.path.join(SRC, "data.js"))

    # 图标 -> data URI
    n_icons = [0]

    def repl(m):
        n_icons[0] += 1
        return '"' + data_uri(m.group(1)) + '"'

    data = re.sub(r'"(icons/\d+\.png)"', repl, data)

    html = html.replace('<link rel="stylesheet" href="style.css">',
                        "<style>\n" + css + "\n</style>")
    html = html.replace('<script src="data.js"></script>',
                        "<script>\n" + data + "\n</script>")
    html = html.replace('<script src="app.js"></script>',
                        "<script>\n" + app + "\n</script>")

    note = ("<!--\n  星布谷地 · 48 组合种花清单（单文件版）\n"
            "  CSS / JS / 87 个图标全部内联，双击即可打开，不用联网。\n"
            "  进度保存在打开它的那个浏览器里；换电脑前记得「导出存档」。\n-->\n")
    html = html.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n" + note, 1)

    out = os.path.join(ROOT, "分享版", OUT_NAME)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)

    size = os.path.getsize(out) / 1024 / 1024
    left = html.count("icons/")
    print("图标内联 %d 个；输出 %s（%.2f MB）；残留外链 %d 处" % (n_icons[0], OUT_NAME, size, left))


if __name__ == "__main__":
    main()