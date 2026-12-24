"""Загрузка layout дерева из проекта, apktool папки или бинарного APK."""

import pathlib
import re
import zipfile
import xml.etree.ElementTree as ET

from axml import parse_axml, parse_dex_strings


def clean_attr_name(name):
    return name.rsplit('}', 1)[-1]


def resolve_value(value, strings, colors):
    if not isinstance(value, str):
        return value
    match = re.fullmatch(r'@string/(\w+)', value)
    if match:
        return strings.get(match.group(1), value)
    match = re.fullmatch(r'@color/(\w+)', value)
    if match:
        return colors.get(match.group(1), value)
    return value


def simple_attrs(element, strings, colors):
    attrs = {}
    for key, value in element.attrs.items():
        attrs[clean_attr_name(key)] = resolve_value(value, strings, colors)
    return attrs


def text_element_to_node(element, strings, colors):
    node = {
        'tag': element.tag.rsplit('.', 1)[-1],
        'attrs': {clean_attr_name(k): resolve_value(v, strings, colors) for k, v in element.attrib.items()},
        'children': [text_element_to_node(child, strings, colors) for child in list(element)],
    }
    return node


def binary_value_to_string(value):
    if isinstance(value, str):
        return value
    if isinstance(value, tuple):
        kind, data = value
        if kind == 'ref':
            return f'@ref:0x{data:08x}'
        if kind == 'color':
            return f'#{data:08x}'
        if kind == 'bool':
            return 'true' if data else 'false'
        return str(data)
    return str(value)


def binary_element_to_node(element):
    attrs = {}
    for key, value in element.attrs.items():
        attrs[clean_attr_name(key)] = binary_value_to_string(value)
    return {
        'tag': element.tag.rsplit('.', 1)[-1],
        'attrs': attrs,
        'children': [binary_element_to_node(child) for child in element.children],
    }


def collect_resources(res_dir):
    strings = {}
    colors = {}
    values_dir = res_dir / 'values'
    if not values_dir.exists():
        return strings, colors
    for path in values_dir.glob('*.xml'):
        try:
            root = ET.parse(path).getroot()
        except ET.ParseError:
            continue
        for item in root:
            name = item.get('name')
            if not name:
                continue
            if item.tag == 'string':
                strings[name] = item.text or ''
            elif item.tag == 'color':
                colors[name] = item.text or ''
    return strings, colors


def parse_manifest_text(path):
    info = {'package': '', 'label': '', 'activities': []}
    try:
        root = ET.parse(path).getroot()
    except ET.ParseError:
        return info
    info['package'] = root.get('package', '')
    for element in root.iter():
        tag = element.tag.rsplit('}', 1)[-1]
        if tag == 'application':
            info['label'] = element.get('android:label', '') or element.get('label', '')
        if tag == 'activity':
            is_main = False
            for child in element:
                if child.tag.rsplit('}', 1)[-1] == 'intent-filter':
                    for action in child:
                        if action.get('android:name') == 'android.intent.action.MAIN':
                            is_main = True
            info['activities'].append({
                'name': element.get('android:name', ''),
                'label': element.get('android:label', ''),
                'main': is_main,
            })
    return info


def parse_manifest_binary(data):
    info = {'package': '', 'label': '', 'activities': []}
    try:
        root = parse_axml(data)
    except Exception:
        return info
    info['package'] = str(root.attrs.get('package', '')) if isinstance(root.attrs.get('package'), str) else ''
    for element in root.find_all('activity'):
        name = element.attrs.get('name', '')
        label = element.attrs.get('label', '')
        is_main = False
        for intent_filter in element.find_all('intent-filter'):
            for action in intent_filter.find_all('action'):
                if action.attrs.get('name') == 'android.intent.action.MAIN':
                    is_main = True
        info['activities'].append({
            'name': name if isinstance(name, str) else '',
            'label': label if isinstance(label, str) else '',
            'main': is_main,
        })
    application = root.find('application')
    if application is not None:
        label = application.attrs.get('label', '')
        info['label'] = label if isinstance(label, str) else ''
    return info


def find_res_dir(root):
    candidates = [root / 'src' / 'main' / 'res', root / 'res', root / 'app' / 'src' / 'main' / 'res']
    for candidate in candidates:
        if candidate.exists():
            return candidate
    for candidate in root.rglob('layout'):
        if candidate.is_dir():
            return candidate.parent
    return root / 'res'


def find_manifest(root):
    candidates = [
        root / 'src' / 'main' / 'AndroidManifest.xml',
        root / 'app' / 'src' / 'main' / 'AndroidManifest.xml',
        root / 'AndroidManifest.xml',
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    found = list(root.rglob('AndroidManifest.xml'))
    return found[0] if found else None


def load_project(root):
    root = pathlib.Path(root)
    res_dir = find_res_dir(root)
    strings, colors = collect_resources(res_dir)
    manifest_path = find_manifest(root)
    manifest = parse_manifest_text(manifest_path) if manifest_path else {'package': '', 'label': '', 'activities': []}
    if manifest.get('label', '').startswith('@string/'):
        manifest['label'] = strings.get(manifest['label'].split('/', 1)[-1], manifest['label'])

    layouts = {}
    layout_dir = res_dir / 'layout'
    if layout_dir.exists():
        for path in sorted(layout_dir.glob('*.xml')):
            try:
                layouts[path.stem] = text_element_to_node(ET.parse(path).getroot(), strings, colors)
            except ET.ParseError:
                continue

    sources = []
    for pattern in ('*.kt', '*.java', '*.smali'):
        for path in root.rglob(pattern):
            parts = set(path.parts)
            if 'build' in parts or '.gradle' in parts:
                continue
            sources.append(path)

    return {
        'kind': 'project',
        'root': str(root),
        'manifest': manifest,
        'layouts': layouts,
        'strings': strings,
        'colors': colors,
        'sources': [str(path) for path in sorted(sources)],
        'dex_strings': [],
        'native_libs': [],
    }


def load_apk(path):
    path = pathlib.Path(path)
    layouts = {}
    dex_strings = []
    native_libs = []
    manifest = {'package': '', 'label': '', 'activities': []}
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if 'AndroidManifest.xml' in names:
            manifest = parse_manifest_binary(archive.read('AndroidManifest.xml'))
        for name in names:
            if name.startswith('res/layout/') and name.endswith('.xml'):
                layout_name = pathlib.PurePosixPath(name).stem
                try:
                    element = parse_axml(archive.read(name))
                    layouts[layout_name] = binary_element_to_node(element)
                except Exception:
                    continue
            elif name.startswith('lib/') and name.endswith('.so'):
                native_libs.append(name)
            elif re.fullmatch(r'classes\d*\.dex', pathlib.PurePosixPath(name).name):
                dex_strings.extend(parse_dex_strings(archive.read(name)))
    return {
        'kind': 'apk',
        'root': str(path),
        'manifest': manifest,
        'layouts': layouts,
        'strings': {},
        'colors': {},
        'sources': [],
        'dex_strings': dex_strings,
        'native_libs': native_libs,
    }


def load_input(path):
    path = pathlib.Path(path)
    if path.is_file() and path.suffix.lower() == '.apk':
        return load_apk(path)
    if path.is_dir():
        return load_project(path)
    raise ValueError(f'Не понимаю вход: {path}')
