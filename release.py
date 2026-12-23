#!/usr/bin/env python3
"""Создает релиз на GitHub и прикладывает билд и загрузчик.

Токен берется из переменной окружения GH_TOKEN, в код он не пишется.
Токену нужны права Contents: Read and write на репозиторий.

Пример:
    GH_TOKEN=... python3 release.py --notes-file notes.md
"""

import argparse
import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
REPO = "hatedfame/TecnoSpark-20"
API = "https://api.github.com"


def api_request(method, path, token, data=None, content_type="application/json", upload=False):
    body = None
    if data is not None:
        body = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode("utf-8")
    base = "https://uploads.github.com" if upload else API
    request = urllib.request.Request(base + path, data=body, method=method)
    request.add_header("Authorization", "Bearer " + token)
    request.add_header("Accept", "application/vnd.github+json")
    request.add_header("X-GitHub-Api-Version", "2022-11-28")
    request.add_header("Content-Type", content_type)
    request.add_header("User-Agent", "PuUI-Release")
    try:
        with urllib.request.urlopen(request) as response:
            raw = response.read()
            return response.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as error:
        raw = error.read().decode("utf-8", "replace")
        try:
            details = json.loads(raw)
        except json.JSONDecodeError:
            details = {"message": raw}
        return error.code, details


def main() -> None:
    parser = argparse.ArgumentParser(description="Создать релиз PuUI на GitHub")
    parser.add_argument("--version", default=None, help="Версия без префикса v, по умолчанию из version.txt")
    parser.add_argument("--notes-file", type=pathlib.Path, default=None, help="Файл с описанием релиза")
    args = parser.parse_args()

    token = os.environ.get("GH_TOKEN")
    if not token:
        sys.exit("Нет GH_TOKEN в окружении")

    version = args.version or (ROOT / "version.txt").read_text(encoding="utf-8").strip()
    tag = "v" + version

    assets = {
        "tecno.html": ROOT / "build" / "tecno.html",
        "puui-loader.apk": ROOT / "build" / "puui-loader.apk",
    }
    for name, path in assets.items():
        if not path.exists():
            sys.exit(f"Не хватает {path}, сначала собери билд: python3 build.py и ./build_apk.sh")

    body = ""
    if args.notes_file:
        body = args.notes_file.read_text(encoding="utf-8")
        assets["changelog.txt"] = args.notes_file

    status, release_or_error = api_request("GET", f"/repos/{REPO}/releases/tags/{tag}", token)
    if status == 200:
        release = release_or_error
        print(f"Релиз {tag} уже есть: {release['html_url']}")
    else:
        status, release = api_request("POST", f"/repos/{REPO}/releases", token, {
            "tag_name": tag,
            "name": "PuUI " + version,
            "body": body,
        })
        if status not in (200, 201):
            sys.exit(f"Не удалось создать релиз: {release.get('message', status)}")
        print(f"Релиз создан: {release['html_url']}")

    uploaded = {asset["name"] for asset in release.get("assets", [])}
    for name, path in assets.items():
        if name in uploaded:
            print(f"Уже приложен: {name}")
            continue
        content_type = "text/html" if name.endswith(".html") else "application/vnd.android.package-archive"
        status, result = api_request(
            "POST",
            f"/repos/{REPO}/releases/{release['id']}/assets?name={name}",
            token,
            data=path.read_bytes(),
            content_type=content_type,
            upload=True,
        )
        if status not in (200, 201):
            sys.exit(f"Не удалось приложить {name}: {result.get('message', status)}")
        print(f"Приложен: {name}")

    print("Готово")


if __name__ == "__main__":
    main()
