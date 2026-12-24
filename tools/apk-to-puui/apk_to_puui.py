#!/usr/bin/env python3
"""Конвертер Android приложения в приложение PuUI на JavaScript.

Входом может быть папка Android проекта, папка после apktool или готовый .apk.
На выходе js файл с PuUI.app, который можно вставить в Студию PuUI,
и необязательный json отчет о конвертации.
"""

import argparse
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

from layout_tree import load_input
from logic import analyze_sources
from generate import generate_app


def main(argv=None):
    parser = argparse.ArgumentParser(description='Конвертер APK и Android проекта в PuUI приложение')
    parser.add_argument('input', help='Папка проекта, папка apktool или файл .apk')
    parser.add_argument('--out', default=None, help='Куда писать готовый PuUI app js')
    parser.add_argument('--report', default=None, help='Куда писать json отчет')
    args = parser.parse_args(argv)

    input_path = pathlib.Path(args.input)
    if not input_path.exists():
        parser.error(f'Вход не найден: {input_path}')

    app = load_input(input_path)
    if not app['layouts']:
        parser.error('Не нашел layout в входе. Нужен res/layout в проекте или бинарные layout ресурсы в APK')

    handlers, logic_report = analyze_sources(app)
    code, report = generate_app(app, handlers, logic_report)

    out_path = pathlib.Path(args.out) if args.out else pathlib.Path(input_path.stem + '.puui.js')
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(code, encoding='utf-8')

    print(f"Приложение: {report['name']} ({report['app_id']})")
    print(f"Layout: {report['layout']}, узлов: {report['nodes']}, обработчиков: {report['handlers']}")
    if report['calculator']:
        print('Распознан калькулятор, подключена готовая логика калькулятора')
    if report['unsupported']:
        print(f"Не поддержано: {len(report['unsupported'])} пунктов, детали в отчете")
    print(f"Готово: {out_path}")

    if args.report:
        report_path = pathlib.Path(args.report)
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        print(f"Отчет: {report_path}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
