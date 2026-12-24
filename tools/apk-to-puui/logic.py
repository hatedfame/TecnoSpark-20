"""Анализ исходников приложения: поиск обработчиков и простой транспилятор Kotlin/Java в JS."""

import pathlib
import re


def brace_match(text, open_index):
    depth = 0
    for index in range(open_index, len(text)):
        char = text[index]
        if char == '{':
            depth += 1
        elif char == '}':
            depth -= 1
            if depth == 0:
                return text[open_index + 1:index], index
    return text[open_index + 1:], len(text)


def read_sources(source_paths):
    sources = []
    for path in source_paths:
        file_path = pathlib.Path(path)
        try:
            sources.append((file_path, file_path.read_text(encoding='utf-8', errors='replace')))
        except OSError:
            continue
    return sources


def layout_ids(node):
    ids = set()
    stack = [node]
    while stack:
        current = stack.pop()
        raw_id = current['attrs'].get('id', '')
        if isinstance(raw_id, str) and '/' in raw_id:
            ids.add(raw_id.rsplit('/', 1)[-1])
        stack.extend(current['children'])
    return ids


def walk_nodes(node):
    stack = [node]
    while stack:
        current = stack.pop(0)
        yield current
        stack.extend(current['children'])


def node_texts(node):
    texts = []
    for current in walk_nodes(node):
        text = current['attrs'].get('text')
        if isinstance(text, str) and text and not text.startswith('@'):
            texts.append(text.strip())
    return texts


def detect_calculator(app, layout_node):
    texts = node_texts(layout_node)
    digit_labels = {text for text in texts if re.fullmatch(r'[0-9]', text)}
    operators = {'+', '-', '*', '/', '=', 'AC', 'C', '%'}
    has_operator = any(text in operators or text in {'\u2212', '\u00d7', '\u00f7'} for text in texts)
    package = app['manifest'].get('package', '')
    activity_names = ' '.join(activity.get('name', '') for activity in app['manifest'].get('activities', []))
    dex_calc = any('calc' in value.lower() for value in app.get('dex_strings', []) if value.startswith('L'))
    if 'calc' in (package + activity_names).lower() or dex_calc:
        return True
    return len(digit_labels) >= 4 and '=' in texts and has_operator


def choose_layout(app, sources):
    layouts = app['layouts']
    if not layouts:
        return None
    activities = app['manifest'].get('activities', [])
    main_activity = next((item for item in activities if item.get('main')), activities[0] if activities else None)

    for path, text in sources:
        if main_activity and main_activity.get('name'):
            simple_name = main_activity['name'].rsplit('.', 1)[-1]
            if simple_name not in text:
                continue
        match = re.search(r'setContentView\(\s*R\.layout\.(\w+)', text)
        if match and match.group(1) in layouts:
            return match.group(1)

    for path, text in sources:
        match = re.search(r'setContentView\(\s*R\.layout\.(\w+)', text)
        if match and match.group(1) in layouts:
            return match.group(1)

    if main_activity and main_activity.get('name'):
        simple_name = main_activity['name'].rsplit('.', 1)[-1]
        snake = re.sub(r'(?<!^)(?=[A-Z])', '_', simple_name).lower()
        for candidate in (f'activity_{snake}', snake, 'main', 'activity_main'):
            if candidate in layouts:
                return candidate

    calculator_layout = None
    calculator_score = -1
    for name, node in layouts.items():
        texts = node_texts(node)
        digits = len({text for text in texts if re.fullmatch(r'[0-9]', text)})
        operators = sum(1 for text in texts if text in {'+', '-', '=', 'AC', 'C', '%', '\u00d7', '\u00f7'})
        score = digits * 10 + operators
        if score > calculator_score and digits >= 4:
            calculator_score = score
            calculator_layout = name
    if calculator_layout:
        return calculator_layout

    return max(layouts, key=lambda name: len(list(walk_nodes(layouts[name]))))


def transpile_expr(expr, var_to_id):
    def template_repl(match):
        inner = match.group(1)
        return '${' + transpile_expr(inner, var_to_id) + '}'

    expr = re.sub(r'\$\{([^}]+)\}', template_repl, expr)
    expr = re.sub(r'\$(\w+)', r'${\1}', expr)
    expr = re.sub(r'(\w+)\.getText\(\)', lambda m: f"views['{var_to_id[m.group(1)]}'].textContent" if m.group(1) in var_to_id else m.group(0), expr)
    expr = re.sub(r'([\w.\[\]()]+)\.toInt\(\)', r'parseInt(\1, 10)', expr)
    expr = re.sub(r'([\w.\[\]()]+)\.toDouble\(\)', r'parseFloat(\1)', expr)
    expr = re.sub(r'([\w.\[\]()]+)\.toFloat\(\)', r'parseFloat(\1)', expr)
    expr = re.sub(r'([\w.\[\]()]+)\.toString\(\)', r'String(\1)', expr)
    expr = re.sub(r'String\.valueOf\(([^()]*)\)', r'String(\1)', expr)
    expr = re.sub(r'new\s+\w+\[\]\{([^}]*)\}', r'[\1]', expr)
    expr = re.sub(r'([\w.\[\]()]+)\.equals\(([^()]*)\)', r'(\1 === \2)', expr)
    for var, view_id in var_to_id.items():
        expr = re.sub(rf'\b{re.escape(var)}\.text\b', f"views['{view_id}'].textContent", expr)
    expr = expr.replace('?:', '??')
    expr = re.sub(r'(\w)!!', r'\1', expr)
    expr = expr.replace('.size', '.length')
    return expr


def transpile_body(body, var_to_id, unsupported, source_name, handler_name):
    lines = []
    for raw_line in body.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if re.match(r'Log\.\w+\(', line):
            continue
        if 'when' in line or 'startActivity' in line or 'findViewById' in line:
            unsupported.append(f'{source_name}: {handler_name}: {line[:80]}')
            lines.append("ui.toast('Это действие пока не поддерживается');")
            continue
        if 'Toast.makeText' in line:
            match = re.search(r'Toast\.makeText\([^,]+,\s*(.+),\s*[^)]*\)\.show\(\)', line)
            if match:
                lines.append(f"ui.toast({transpile_expr(match.group(1).rstrip(';'), var_to_id)});")
                continue
        if re.match(r'println\(', line):
            lines.append(f"console.log({transpile_expr(line[len('println('):-1].rstrip(')'), var_to_id)});")
            continue

        handled = False
        for var, view_id in var_to_id.items():
            text_match = re.match(rf'{re.escape(var)}\.text\s*=\s*(.+?);?$', line)
            if text_match:
                lines.append(f"views['{view_id}'].textContent = {transpile_expr(text_match.group(1), var_to_id)};")
                handled = True
                break
            set_match = re.match(rf'{re.escape(var)}\.setText\((.*)\);?$', line)
            if set_match:
                lines.append(f"views['{view_id}'].textContent = {transpile_expr(set_match.group(1), var_to_id)};")
                handled = True
                break
        if handled:
            continue

        decl = re.match(r'(?:val|var)\s+(\w+)(?::[^=]+)?\s*=\s*(.+)$', line)
        if decl:
            lines.append(f"let {decl.group(1)} = {transpile_expr(decl.group(2).rstrip(';'), var_to_id)};")
            continue
        decl_typed = re.match(r'(?:val|var)\s+(\w+)(?::[^=]+)\s*$', line)
        if decl_typed:
            lines.append(f"let {decl_typed.group(1)};")
            continue
        java_decl = re.match(r'(?:final\s+)?(?:int|long|double|float|boolean|String|char)(?:\s*\[\s*\])?\s+(\w+)(?:\s*\[\s*\])?\s*=\s*(.+?);?$', line)
        if java_decl:
            lines.append(f"let {java_decl.group(1)} = {transpile_expr(java_decl.group(2), var_to_id)};")
            continue

        lines.append(transpile_expr(line, var_to_id))
    return lines


def find_var_to_id(text):
    var_to_id = {}
    patterns = [
        r'(\w+)\s*(?::[^=\n]+)?=\s*findViewById(?:<[^>]+>)?\(\s*R\.id\.(\w+)',
        r'(\w+)\s*=\s*\([^)]*\)\s*findViewById\(\s*R\.id\.(\w+)',
        r'(\w+)\s*=\s*findViewById\(\s*R\.id\.(\w+)',
    ]
    for pattern in patterns:
        for match in re.finditer(pattern, text):
            var_to_id[match.group(1)] = match.group(2)
    return var_to_id


def extract_methods(sources):
    methods = {}
    for path, text in sources:
        for match in re.finditer(r'(?:fun|void)\s+(\w+)\s*\([^)]*\)\s*\{', text):
            body, _ = brace_match(text, match.end() - 1)
            methods[match.group(1)] = (body, path)
    return methods


def analyze_sources(app):
    sources = read_sources(app.get('sources', []))
    layout_name = choose_layout(app, sources)
    report = {
        'layout': layout_name,
        'logic_source': 'none',
        'handlers': 0,
        'unsupported': [],
    }
    handlers = {}
    if not layout_name or layout_name not in app['layouts']:
        report['unsupported'].append('Не найден layout для конвертации')
        return handlers, report

    known_ids = layout_ids(app['layouts'][layout_name])
    methods = extract_methods(sources)

    for path, text in sources:
        suffix = path.suffix.lower()
        if suffix == '.smali':
            report['logic_source'] = 'smali'
            report['unsupported'].append(f'Smali логика в {path.name} не транспиллируется, только структура экрана')
            continue
        if suffix not in ('.kt', '.java'):
            continue
        if report['logic_source'] == 'none':
            report['logic_source'] = 'kotlin' if suffix == '.kt' else 'java'
        var_to_id = find_var_to_id(text)

        kotlin_pattern = re.compile(r'(\w+)\.setOnClickListener\s*\{')
        for match in kotlin_pattern.finditer(text):
            var = match.group(1)
            view_id = var_to_id.get(var) or (var if var in known_ids else None)
            if not view_id:
                continue
            body, _ = brace_match(text, match.end() - 1)
            handlers[view_id] = transpile_body(body, var_to_id, report['unsupported'], path.name, view_id)
            report['handlers'] += 1

        java_pattern = re.compile(
            r'(\w+)\.setOnClickListener\(.*?new\s+View\.OnClickListener\(\)\s*\{.*?public\s+void\s+onClick\s*\([^)]*\)\s*\{',
            re.S,
        )
        for match in java_pattern.finditer(text):
            var = match.group(1)
            view_id = var_to_id.get(var) or (var if var in known_ids else None)
            if not view_id:
                continue
            body, _ = brace_match(text, match.end() - 1)
            handlers[view_id] = transpile_body(body, var_to_id, report['unsupported'], path.name, view_id)
            report['handlers'] += 1

    for node in walk_nodes(app['layouts'][layout_name]):
        onclick = node['attrs'].get('onClick')
        if not isinstance(onclick, str) or not onclick:
            continue
        view_id = node['attrs'].get('id', '')
        view_id = view_id.rsplit('/', 1)[-1] if isinstance(view_id, str) else ''
        if onclick in methods and view_id:
            body, path = methods[onclick]
            text = path.read_text(encoding='utf-8', errors='replace')
            var_to_id = find_var_to_id(text)
            handlers[view_id] = transpile_body(body, var_to_id, report['unsupported'], path.name, onclick)
            report['handlers'] += 1

    return handlers, report
