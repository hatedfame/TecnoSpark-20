#!/usr/bin/env python3
"""Собирает проект в один HTML-файл: прошивает CSS и JS прямо в страницу.

Использование:
    python3 build.py
    python3 build.py --three three.min.js   # вшить three.js локально вместо CDN
"""

import argparse
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
LOCAL_STYLES = ["puui-2d.css"]
LOCAL_SCRIPTS = ["wallpaper.js", "phone-3d.js", "puui-2d.js", "puui-2d-apps.js"]
THREE_CDN_TAG = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'


def inline_styles(html: str) -> str:
    for name in LOCAL_STYLES:
        tag = f'<link rel="stylesheet" href="{name}">'
        if html.count(tag) != 1:
            sys.exit(f"Не нашел тег стилей {name} в HTML")
        css = (SRC / name).read_text(encoding="utf-8")
        if "</style>" in css:
            sys.exit(f"{name} содержит </style>, такой файл нельзя вшить в HTML")
        html = html.replace(tag, f"<style>\n/* {name} */\n{css}\n</style>")
    return html


def inline_script(html: str, tag: str, code: str, label: str) -> str:
    if html.count(tag) != 1:
        sys.exit(f"Не нашел тег скрипта {label} в HTML")
    if "</script>" in code:
        sys.exit(f"{label} содержит </script>, такой файл нельзя вшить в HTML")
    return html.replace(tag, f"<script>\n// {label}\n{code}\n</script>")


def inline_local_scripts(html: str) -> str:
    for name in LOCAL_SCRIPTS:
        code = (SRC / name).read_text(encoding="utf-8")
        html = inline_script(html, f'<script src="{name}"></script>', code, name)
    return html


def inline_three(html: str, three_path: pathlib.Path | None) -> str:
    local_three = three_path or (ROOT / "three.min.js")
    if not local_three.exists():
        print("three.js не найден локально, оставляю ссылку на CDN")
        return html
    code = local_three.read_text(encoding="utf-8")
    print(f"Вшиваю three.js из {local_three}")
    return inline_script(html, THREE_CDN_TAG, code, "three.min.js")


def main() -> None:
    parser = argparse.ArgumentParser(description="Собрать PuUI в один HTML-файл")
    parser.add_argument("--output", default="build/tecno.html", help="Имя выходного файла")
    parser.add_argument("--three", type=pathlib.Path, default=None, help="Локальный three.min.js, чтобы вшить его вместо CDN")
    args = parser.parse_args()

    html = (SRC / "index.html").read_text(encoding="utf-8")
    html = inline_styles(html)
    html = inline_three(html, args.three)
    html = inline_local_scripts(html)

    output_path = ROOT / args.output
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(html, encoding="utf-8")
    size_kb = output_path.stat().st_size // 1024
    print(f"Готово: {output_path} ({size_kb} КБ)")


if __name__ == "__main__":
    main()
