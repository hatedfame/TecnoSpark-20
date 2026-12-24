"""Анализ исходников приложения: поиск обработчиков и простой транспилятор Kotlin/Java в JS."""

import json
import pathlib
import re
import struct

from axml import parse_dex_strings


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


def extract_fields(sources):
    fields = {}
    literal = r'(-?[\d.]+|true|false|"[^"]*")'
    for path, text in sources:
        if path.suffix.lower() not in ('.kt', '.java'):
            continue
        for match in re.finditer(r'(?:private|public|protected)?\s*(?:static\s+)?(?:final\s+)?(?:int|long|double|float|boolean|String)\s+(\w+)\s*=\s*' + literal + r'\s*;', text):
            fields[match.group(1)] = match.group(2)
        for match in re.finditer(r'(?:private|public|protected)?\s*(?:val|var)\s+(\w+)\s*=\s*' + literal, text):
            fields[match.group(1)] = match.group(2)
    return fields


def _dex_u16(data, offset):
    return struct.unpack_from('<H', data, offset)[0]


def _dex_u32(data, offset):
    return struct.unpack_from('<I', data, offset)[0]


def parse_dex_structure(data):
    strings = parse_dex_strings(data)
    types = [strings[_dex_u32(data, _dex_u32(data, 68) + i * 4)] if _dex_u32(data, 68) + i * 4 + 4 <= len(data) else '' for i in range(_dex_u32(data, 64))]
    fields = []
    for i in range(_dex_u32(data, 80)):
        base = _dex_u32(data, 84) + i * 8
        fields.append({
            'class_name': types[_dex_u16(data, base)] if _dex_u16(data, base) < len(types) else '',
            'type': types[_dex_u16(data, base + 2)] if _dex_u16(data, base + 2) < len(types) else '',
            'name': strings[_dex_u32(data, base + 4)] if _dex_u32(data, base + 4) < len(strings) else '',
        })
    methods = []
    for i in range(_dex_u32(data, 88)):
        base = _dex_u32(data, 92) + i * 8
        class_idx = _dex_u16(data, base)
        name_idx = _dex_u32(data, base + 4)
        methods.append({
            'class_name': types[class_idx] if class_idx < len(types) else '',
            'name': strings[name_idx] if name_idx < len(strings) else '',
        })
    classes = []
    for ci in range(_dex_u32(data, 96)):
        base = _dex_u32(data, 100) + ci * 32
        class_idx = _dex_u32(data, base)
        interfaces_off = _dex_u32(data, base + 12)
        class_data_off = _dex_u32(data, base + 24)
        interfaces = []
        if interfaces_off:
            for k in range(_dex_u32(data, interfaces_off)):
                type_idx = _dex_u16(data, interfaces_off + 4 + k * 2)
                interfaces.append(types[type_idx] if type_idx < len(types) else '')
        class_fields = []
        class_methods = []
        if class_data_off:
            pos = [class_data_off]

            def read_uleb():
                result = 0
                shift = 0
                while True:
                    byte = data[pos[0]]
                    pos[0] += 1
                    result |= (byte & 0x7F) << shift
                    if not (byte & 0x80):
                        break
                    shift += 7
                return result

            static_fields = read_uleb()
            instance_fields = read_uleb()
            direct_methods = read_uleb()
            virtual_methods = read_uleb()
            static_idx = 0
            for _ in range(static_fields):
                static_idx += read_uleb()
                read_uleb()
            field_idx = 0
            for _ in range(instance_fields):
                field_idx += read_uleb()
                read_uleb()
                class_fields.append({'name': fields[field_idx]['name'], 'type': fields[field_idx]['type']} if field_idx < len(fields) else {'name': '', 'type': ''})
            method_idx = 0
            for _ in range(direct_methods):
                method_idx += read_uleb()
                read_uleb()
                code_off = read_uleb()
                info = methods[method_idx] if method_idx < len(methods) else {}
                class_methods.append({'name': info.get('name', ''), 'class_name': info.get('class_name', ''), 'code_off': code_off})
            method_idx = 0
            for _ in range(virtual_methods):
                method_idx += read_uleb()
                read_uleb()
                code_off = read_uleb()
                info = methods[method_idx] if method_idx < len(methods) else {}
                class_methods.append({'name': info.get('name', ''), 'class_name': info.get('class_name', ''), 'code_off': code_off})
        classes.append({
            'type': types[class_idx] if class_idx < len(types) else '',
            'interfaces': interfaces,
            'methods': class_methods,
            'fields': class_fields,
        })
    return {'strings': strings, 'types': types, 'fields': fields, 'methods': methods, 'classes': classes}


def _find_dex_method(dex, class_name, method_name):
    for cls in dex['classes']:
        if cls['type'] != class_name:
            continue
        for method in cls['methods']:
            if method['name'] == method_name and method['code_off']:
                return method
    return None


def analyze_dex_method(data, dex, code_off, res_id_to_ref, captures=None, initial_args=None, depth=0):
    def u16(offset):
        return _dex_u16(data, offset)

    def u32(offset):
        return _dex_u32(data, offset)

    regs_size = u16(code_off)
    insns_size = u32(code_off + 12)
    insns_at = code_off + 16
    regs = [None] * regs_size
    if initial_args:
        params_start = max(0, regs_size - len(initial_args))
        for index, arg in enumerate(initial_args):
            if params_start + index < regs_size:
                if arg:
                    copied = dict(arg)
                    if copied.get('parts') is not None:
                        copied['parts'] = list(copied['parts'])
                    if copied.get('captureArgs') is not None:
                        copied['captureArgs'] = list(copied['captureArgs'])
                    regs[params_start + index] = copied
                else:
                    regs[params_start + index] = arg
    statements = []
    listeners = []
    used_fields = set()
    used_arrays = set()
    state = {'pending': None, 'return': None, 'unsupported': False}

    def expr_js(abs_value):
        if not abs_value:
            return "''"
        kind = abs_value.get('t')
        if kind == 'string':
            return json.dumps(abs_value['v'], ensure_ascii=False)
        if kind == 'int':
            return str(abs_value['v'])
        if kind == 'field':
            used_fields.add(abs_value['name'])
            return f"fields[{json.dumps(abs_value['name'])}]"
        if kind == 'fieldPlus':
            used_fields.add(abs_value['name'])
            return f"(fields[{json.dumps(abs_value['name'])}] + {abs_value['delta']})"
        if kind == 'arrayElem':
            used_arrays.add(abs_value['name'])
            return f"fields[{json.dumps(abs_value['name'])}][{abs_value['index']}]"
        if kind == 'textOf':
            ref = res_id_to_ref(abs_value['resId'])
            if not ref:
                return "''"
            view_expr = f"views[{json.dumps(ref)}]"
            return f"({view_expr}.value ?? {view_expr}.textContent ?? '')"
        if kind == 'builder':
            if not abs_value['parts']:
                return "''"
            return ' + '.join(expr_js(part) for part in abs_value['parts'])
        if kind == 'expr':
            return abs_value['js']
        return "''"

    def combine(a, b, symbol):
        if a and b and a.get('t') == 'int' and b.get('t') == 'int':
            ops = {'+': a['v'] + b['v'], '-': a['v'] - b['v'], '*': a['v'] * b['v'],
                   '/': 0 if b['v'] == 0 else int(a['v'] / b['v']), '%': 0 if b['v'] == 0 else a['v'] % b['v'],
                   '&': a['v'] & b['v'], '|': a['v'] | b['v'], '^': a['v'] ^ b['v']}
            if symbol in ops:
                return {'t': 'int', 'v': ops[symbol]}
        if symbol == '+' and a and b:
            if a.get('t') == 'field' and b.get('t') == 'int':
                return {'t': 'fieldPlus', 'name': a['name'], 'delta': b['v']}
            if b.get('t') == 'field' and a.get('t') == 'int':
                return {'t': 'fieldPlus', 'name': b['name'], 'delta': a['v']}
        return {'t': 'expr', 'js': f"({expr_js(a)} {symbol} {expr_js(b)})"}

    def handle_invoke(method, args):
        method_name = method.get('name', '') if method else ''
        class_name = method.get('class_name', '') if method else ''
        if method_name == 'findViewById' and len(args) > 1 and args[1] and args[1].get('t') == 'int':
            state['pending'] = {'t': 'view', 'resId': args[1]['v']}
            return
        if method_name == '<init>' and 'StringBuilder' in class_name:
            target = args[0] if args else None
            if target and target.get('t') == 'object':
                target['t'] = 'builder'
                target.setdefault('parts', [])
                if len(args) > 1:
                    target['parts'].append(args[1])
                state['pending'] = target
            return
        if method_name == 'append' and args and args[0] and args[0].get('t') == 'builder':
            args[0]['parts'].append(args[1] if len(args) > 1 else None)
            state['pending'] = args[0]
            return
        if method_name == 'toString' and args and args[0] and args[0].get('t') == 'builder':
            state['pending'] = {'t': 'expr', 'js': expr_js(args[0])}
            return
        if method_name == 'setText' and args and args[0] and args[0].get('t') == 'view':
            ref = res_id_to_ref(args[0]['resId'])
            if ref:
                statements.append(f"views[{json.dumps(ref)}].textContent = {expr_js(args[1] if len(args) > 1 else None)};")
            else:
                state['unsupported'] = True
            state['pending'] = None
            return
        if method_name == 'makeText' and 'Toast' in class_name:
            statements.append(f"ui.toast({expr_js(args[1] if len(args) > 1 else None)});")
            state['pending'] = {'t': 'object', 'type': 'android/widget/Toast'}
            return
        if method_name == 'show':
            state['pending'] = None
            return
        if method_name == '<init>' and args and args[0] and args[0].get('t') == 'object':
            args[0]['captureArgs'] = args[1:]
            state['pending'] = args[0]
            return
        if method_name == 'getText' and args and args[0] and args[0].get('t') == 'view':
            state['pending'] = {'t': 'textOf', 'resId': args[0]['resId']}
            return
        if method_name == 'equals':
            state['pending'] = {'t': 'expr', 'js': f"({expr_js(args[0] if args else None)} === {expr_js(args[1] if len(args) > 1 else None)})"}
            return
        if method_name == 'startActivity':
            intent = args[1] if len(args) > 1 else None
            target_name = 'другое окно'
            class_arg = intent.get('captureArgs', [None, None])[1] if intent and intent.get('captureArgs') else None
            if class_arg and class_arg.get('type'):
                target_name = class_arg['type'].split('/')[-1].rstrip(';')
            statements.append(f"ui.toast('Переход: ' + {json.dumps(target_name, ensure_ascii=False)});")
            state['pending'] = None
            return
        if method_name == 'setOnClickListener' and len(args) > 1:
            receiver, listener = args[0], args[1]
            if receiver and receiver.get('t') == 'view' and listener and listener.get('t') == 'object':
                listeners.append({'resId': receiver['resId'], 'type': listener['type'], 'captureArgs': listener.get('captureArgs', [])})
            state['pending'] = None
            return
        if method_name == 'toString':
            state['pending'] = {'t': 'expr', 'js': f"String({expr_js(args[0] if args else None)})"}
            return
        if method_name == 'valueOf':
            state['pending'] = {'t': 'expr', 'js': f"String({expr_js(args[0] if args else None)})"}
            return
        if depth < 2 and method_name not in ('onCreate', 'onCreateView', 'onViewCreated'):
            target_method = _find_dex_method(dex, class_name, method_name)
            if target_method and target_method['code_off']:
                analyzed_target = analyze_dex_method(data, dex, target_method['code_off'], res_id_to_ref, captures, args, depth + 1)
                if not analyzed_target['unsupported']:
                    statements.extend(analyzed_target['statements'])
                    used_fields.update(analyzed_target['used_fields'])
                    used_arrays.update(analyzed_target['used_arrays'])
                    returned = analyzed_target['return_abstract']
                    if returned and returned.get('t') == 'fieldPlus':
                        returned = {'t': 'field', 'name': returned['name']}
                    state['pending'] = returned or {'t': 'unknown'}
                    return
        state['pending'] = {'t': 'unknown'}

    def clone_regs(source):
        cloned = []
        for reg in source:
            if not reg:
                cloned.append(reg)
                continue
            copy = dict(reg)
            if reg.get('parts') is not None:
                copy['parts'] = list(reg['parts'])
            if reg.get('captureArgs') is not None:
                copy['captureArgs'] = list(reg['captureArgs'])
            cloned.append(copy)
        return cloned

    def instruction_length_at(at_pc):
        opcode = u16(insns_at + at_pc * 2) & 0xFF
        if (0x6E <= opcode <= 0x72) or (0x74 <= opcode <= 0x78):
            return 3
        if opcode in (0x14, 0x17, 0x18, 0x24, 0x25, 0x2A):
            return 3
        if opcode in (0x13, 0x15, 0x16, 0x1A, 0x1B, 0x1C, 0x1F, 0x22, 0x23, 0x29, 0x02, 0x03) or \
                (0x32 <= opcode <= 0x3D) or (0x44 <= opcode <= 0x51) or (0x52 <= opcode <= 0x5F) or \
                (0x60 <= opcode <= 0x6A) or (0xD8 <= opcode <= 0xDF):
            return 2
        return 1

    def branch_condition_js(branch_op, a_abs, b_abs):
        a_js = expr_js(a_abs)
        if branch_op == 0x32:
            return f"{a_js} !== {expr_js(b_abs)}"
        if branch_op == 0x33:
            return f"{a_js} === {expr_js(b_abs)}"
        if branch_op == 0x34:
            return f"{a_js} >= {expr_js(b_abs)}"
        if branch_op == 0x35:
            return f"{a_js} < {expr_js(b_abs)}"
        if branch_op == 0x36:
            return f"{a_js} <= {expr_js(b_abs)}"
        if branch_op == 0x37:
            return f"{a_js} > {expr_js(b_abs)}"
        if branch_op == 0x38:
            return f"({a_abs['js']})" if a_abs and a_abs.get('t') == 'expr' else f"{a_js} !== 0"
        if branch_op == 0x39:
            return f"!({a_abs['js']})" if a_abs and a_abs.get('t') == 'expr' else f"{a_js} === 0"
        if branch_op == 0x3A:
            return f"{a_js} >= 0"
        if branch_op == 0x3B:
            return f"{a_js} < 0"
        if branch_op == 0x3C:
            return f"{a_js} <= 0"
        if branch_op == 0x3D:
            return f"{a_js} > 0"
        return 'false'

    def goto_offset_at(at_pc, opcode, unit):
        if opcode == 0x28:
            offset = (unit >> 8) & 0xFF
            return offset - 256 if offset & 0x80 else offset
        if opcode == 0x29:
            return struct.unpack_from('<h', data, insns_at + (at_pc + 1) * 2)[0]
        return struct.unpack_from('<i', data, insns_at + (at_pc + 1) * 2)[0]

    block_stack = []
    pc = 0
    while pc < insns_size and not state['unsupported']:
        unit = u16(insns_at + pc * 2)
        op = unit & 0xFF
        aa = (unit >> 8) & 0xFF
        while block_stack and pc == block_stack[-1]['end_target']:
            finished_block = block_stack.pop()
            statements.append('}')
            if finished_block['phase'] == 'thenNoElse':
                regs = clone_regs(finished_block['snapshot'])
        if 0x32 <= op <= 0x3D:
            is_zero_branch = op >= 0x38
            target_offset = struct.unpack_from('<h', data, insns_at + (pc + 1) * 2)[0]
            target_pc = pc + target_offset
            if target_pc <= pc:
                state['unsupported'] = True
                break
            cond_js = branch_condition_js(op, regs[aa] if aa < len(regs) else None, None if is_zero_branch else regs[(unit >> 12) & 0xF])
            goto_info = None
            scan_pc = pc + 2
            while scan_pc < target_pc:
                scan_unit = u16(insns_at + scan_pc * 2)
                scan_op = scan_unit & 0xFF
                scan_len = instruction_length_at(scan_pc)
                if scan_len <= 0:
                    break
                if scan_op in (0x28, 0x29, 0x2A):
                    goto_target = scan_pc + goto_offset_at(scan_pc, scan_op, scan_unit)
                    if goto_target >= target_pc:
                        goto_info = {'goto_pc': scan_pc, 'goto_target': goto_target}
                        break
                scan_pc += scan_len
            if goto_info:
                statements.append(f'if ({cond_js}) {{')
                block_stack.append({'phase': 'then', 'end_target': goto_info['goto_target'], 'goto_pc': goto_info['goto_pc'], 'else_target': target_pc, 'snapshot': clone_regs(regs), 'cond_pc': pc, 'stmt_index': len(statements) - 1})
            else:
                statements.append(f'if ({cond_js}) {{')
                block_stack.append({'phase': 'thenNoElse', 'end_target': target_pc, 'snapshot': clone_regs(regs), 'cond_pc': pc, 'stmt_index': len(statements) - 1})
            pc += 2
            continue
        if op in (0x28, 0x29, 0x2A):
            goto_target = pc + goto_offset_at(pc, op, unit)
            top_block = block_stack[-1] if block_stack else None
            if top_block and top_block['phase'] == 'thenNoElse' and top_block.get('cond_pc') == goto_target:
                stmt_idx = top_block['stmt_index']
                statements[stmt_idx] = statements[stmt_idx].replace('if (', 'while (', 1)
                block_stack.pop()
                pc = top_block['end_target']
                continue
            if top_block and top_block['phase'] == 'then' and pc == top_block['goto_pc']:
                statements.append('} else {')
                regs = clone_regs(top_block['snapshot'])
                top_block['phase'] = 'else'
                pc = top_block['else_target']
                continue
            if goto_target > pc:
                pc = goto_target
                continue
            state['unsupported'] = True
            break
        if op == 0x00:
            pc += 1
        elif op == 0x12:
            lit = (unit >> 12) & 0xF
            if lit & 8:
                lit -= 16
            regs[(unit >> 8) & 0xF] = {'t': 'int', 'v': lit}
            pc += 1
        elif op == 0x13:
            regs[aa] = {'t': 'int', 'v': struct.unpack_from('<h', data, insns_at + (pc + 1) * 2)[0]}
            pc += 2
        elif op == 0x14:
            regs[aa] = {'t': 'int', 'v': struct.unpack_from('<i', data, insns_at + (pc + 1) * 2)[0]}
            pc += 3
        elif op == 0x15:
            regs[aa] = {'t': 'int', 'v': u16(insns_at + (pc + 1) * 2) << 16}
            pc += 2
        elif op == 0x1A:
            regs[aa] = {'t': 'string', 'v': dex['strings'][u16(insns_at + (pc + 1) * 2)] if u16(insns_at + (pc + 1) * 2) < len(dex['strings']) else ''}
            pc += 2
        elif op in (0x1C, 0x1F):
            if op == 0x1C:
                type_idx = u16(insns_at + (pc + 1) * 2)
                regs[aa] = {'t': 'object', 'type': dex['types'][type_idx] if type_idx < len(dex['types']) else ''}
            pc += 2
        elif op == 0x22:
            type_idx = u16(insns_at + (pc + 1) * 2)
            regs[aa] = {'t': 'object', 'type': dex['types'][type_idx] if type_idx < len(dex['types']) else ''}
            pc += 2
        elif op == 0x01:
            regs[(unit >> 8) & 0xF] = regs[(unit >> 12) & 0xF]
            pc += 1
        elif op == 0x02:
            regs[aa] = regs[u16(insns_at + (pc + 1) * 2) & 0xFF]
            pc += 2
        elif op == 0x03:
            regs[aa] = regs[u16(insns_at + (pc + 1) * 2)]
            pc += 2
        elif op in (0x0A, 0x0B, 0x0C):
            regs[aa] = state['pending']
            pc += 1
        elif op == 0x0E:
            break
        elif op in (0x0F, 0x11):
            state['return'] = regs[aa]
            break
        elif op == 0x10:
            state['return'] = {'t': 'unknown'}
            break
        elif 0x52 <= op <= 0x58:
            dest = (unit >> 8) & 0xF
            field = dex['fields'][u16(insns_at + (pc + 1) * 2)] if u16(insns_at + (pc + 1) * 2) < len(dex['fields']) else None
            if field and captures and field['name'] in captures:
                regs[dest] = {'t': 'view', 'resId': captures[field['name']]}
            elif op == 0x54 and field and field['type'].startswith('['):
                regs[dest] = {'t': 'array', 'name': field['name']}
            else:
                regs[dest] = {'t': 'field', 'name': field['name']} if field else {'t': 'unknown'}
            pc += 2
        elif 0x59 <= op <= 0x5F:
            value_reg = (unit >> 8) & 0xF
            field = dex['fields'][u16(insns_at + (pc + 1) * 2)] if u16(insns_at + (pc + 1) * 2) < len(dex['fields']) else None
            if field:
                used_fields.add(field['name'])
                statements.append(f"fields[{json.dumps(field['name'])}] = {expr_js(regs[value_reg] if value_reg < len(regs) else None)};")
            pc += 2
        elif 0x44 <= op <= 0x4A:
            dest = (unit >> 8) & 0xF
            array_reg = (unit >> 12) & 0xF
            index_reg = u16(insns_at + (pc + 1) * 2) & 0xF
            array_abs = regs[array_reg]
            index_abs = regs[index_reg]
            if array_abs and array_abs.get('t') == 'array':
                regs[dest] = {'t': 'arrayElem', 'name': array_abs['name'], 'index': index_abs['v'] if index_abs and index_abs.get('t') == 'int' else 0}
            else:
                regs[dest] = {'t': 'unknown'}
            pc += 2
        elif 0x4B <= op <= 0x51:
            value_reg = (unit >> 8) & 0xF
            array_reg = (unit >> 12) & 0xF
            index_reg = u16(insns_at + (pc + 1) * 2) & 0xF
            array_abs = regs[array_reg]
            index_abs = regs[index_reg]
            if array_abs and array_abs.get('t') == 'array':
                used_arrays.add(array_abs['name'])
                index = index_abs['v'] if index_abs and index_abs.get('t') == 'int' else 0
                statements.append(f"fields[{json.dumps(array_abs['name'])}][{index}] = {expr_js(regs[value_reg] if value_reg < len(regs) else None)};")
            pc += 2
        elif (0x60 <= op <= 0x6A) or (0xB0 <= op <= 0xBA):
            symbols = {0x60: '+', 0x61: '-', 0x62: '*', 0x63: '/', 0x64: '%', 0x65: '&', 0x66: '|', 0x67: '^',
                       0xB0: '+', 0xB1: '-', 0xB2: '*', 0xB3: '/', 0xB4: '%'}
            symbol = symbols.get(op)
            if not symbol:
                state['unsupported'] = True
                break
            if op >= 0xB0:
                dest = (unit >> 8) & 0xF
                src_b = (unit >> 12) & 0xF
                regs[dest] = combine(regs[dest], regs[src_b], symbol)
                pc += 1
            else:
                dest = (unit >> 8) & 0xF
                src1 = (unit >> 12) & 0xF
                src2 = u16(insns_at + (pc + 1) * 2) & 0xF
                regs[dest] = combine(regs[src1], regs[src2], symbol)
                pc += 2
        elif 0xD8 <= op <= 0xDF:
            src_reg = (unit >> 12) & 0xF
            lit = (u16(insns_at + (pc + 1) * 2) >> 8) & 0xFF
            if lit & 0x80:
                lit -= 256
            if op == 0xD9:
                regs[aa] = combine({'t': 'int', 'v': lit}, regs[src_reg], '-')
            else:
                symbols = {0xD8: '+', 0xDA: '*', 0xDB: '/', 0xDC: '%', 0xDD: '&', 0xDE: '|', 0xDF: '^'}
                regs[aa] = combine(regs[src_reg], {'t': 'int', 'v': lit}, symbols[op])
            pc += 2
        elif op == 0x21:
            regs[(unit >> 8) & 0xF] = {'t': 'unknown'}
            pc += 1
        elif 0x6E <= op <= 0x72:
            word_count = (aa >> 4) & 0xF
            fifth_reg = aa & 0xF
            method_idx = u16(insns_at + (pc + 1) * 2)
            unit2 = u16(insns_at + (pc + 2) * 2)
            reg_nibbles = [unit2 & 0xF, (unit2 >> 4) & 0xF, (unit2 >> 8) & 0xF, (unit2 >> 12) & 0xF, fifth_reg]
            args = [regs[reg] if reg < len(regs) else None for reg in reg_nibbles[:word_count]]
            handle_invoke(dex['methods'][method_idx] if method_idx < len(dex['methods']) else None, args)
            pc += 3
        elif 0x74 <= op <= 0x78:
            word_count = aa & 0xFF
            method_idx = u16(insns_at + (pc + 1) * 2)
            first_reg = u16(insns_at + (pc + 2) * 2)
            args = [regs[first_reg + k] if first_reg + k < len(regs) else None for k in range(word_count)]
            handle_invoke(dex['methods'][method_idx] if method_idx < len(dex['methods']) else None, args)
            pc += 3
        else:
            state['unsupported'] = True
    while block_stack:
        block_stack.pop()
        statements.append('}')
    return {
        'statements': statements,
        'listeners': listeners,
        'used_fields': used_fields,
        'used_arrays': used_arrays,
        'unsupported': state['unsupported'],
        'return_abstract': state['return'],
    }


def extract_dex_handlers(app, tree):
    handlers = {}
    dex_list = app.get('dex_bytes') or []
    if not tree or not dex_list:
        return handlers
    resources = app.get('resources') or {}

    used_refs = set()
    counter = [0]

    def assign_refs(node):
        raw_id = node['attrs'].get('id')
        ref = None
        if isinstance(raw_id, str) and raw_id:
            pure = raw_id.rsplit('/', 1)[-1] if '/' in raw_id else raw_id
            if pure.startswith('@ref:'):
                pure = 'view_' + pure.split('0x', 1)[-1].lstrip('0')
            pure = re.sub(r'[^A-Za-z0-9_]', '_', pure)
            if pure:
                ref = pure
                suffix = 2
                while ref in used_refs:
                    ref = f'{pure}_{suffix}'
                    suffix += 1
        if ref is None:
            counter[0] += 1
            ref = f'view_{counter[0]}'
        used_refs.add(ref)
        node['_ref'] = ref
        for child in node['children']:
            assign_refs(child)

    assign_refs(tree)
    ref_by_id_name = {}
    for node in walk_nodes(tree):
        raw_id = node['attrs'].get('id')
        if isinstance(raw_id, str) and raw_id.startswith('@id/'):
            ref_by_id_name[raw_id.split('/', 1)[-1]] = node.get('_ref')

    def res_id_to_ref(res_id):
        info = resources.get(res_id)
        if not info or info.get('type') != 'id':
            return None
        return ref_by_id_name.get(info['name'])

    for dex_data in dex_list:
        try:
            dex = parse_dex_structure(dex_data)
        except Exception:
            continue
        registrations = []
        for cls in dex['classes']:
            for method in cls['methods']:
                if not method['code_off']:
                    continue
                if method['name'] not in ('onCreate', 'onCreateView', 'onViewCreated', '<init>'):
                    continue
                analyzed = analyze_dex_method(dex_data, dex, method['code_off'], res_id_to_ref, None)
                registrations.extend(analyzed['listeners'])
        captures_by_type = {}
        for registration in registrations:
            listener_class = next((cls for cls in dex['classes'] if cls['type'] == registration['type']), None)
            if not listener_class:
                continue
            outer_type = registration['type'].split('$')[0]
            all_fields = listener_class['fields']
            capture_fields = [field for field in all_fields if field['name'] != 'this$0' and not (field['name'] == 'f$0' and outer_type in field['type'])]
            has_outer = len(capture_fields) != len(all_fields)
            captures = {}
            for index, field in enumerate(capture_fields):
                args = registration.get('captureArgs') or []
                arg_index = index + (1 if has_outer else 0)
                if arg_index < len(args) and args[arg_index] and args[arg_index].get('t') == 'view':
                    captures[field['name']] = args[arg_index]['resId']
            captures_by_type[registration['type']] = captures
        for cls in dex['classes']:
            is_listener = any('View$OnClickListener' in item for item in cls['interfaces']) or '$' in cls['type']
            if not is_listener:
                continue
            on_click = next((method for method in cls['methods'] if method['name'] == 'onClick' and method['code_off']), None)
            if not on_click:
                continue
            analyzed = analyze_dex_method(dex_data, dex, on_click['code_off'], res_id_to_ref, captures_by_type.get(cls['type']))
            if analyzed['unsupported'] or not analyzed['statements']:
                continue
            for registration in registrations:
                if registration['type'] != cls['type']:
                    continue
                ref = res_id_to_ref(registration['resId'])
                if not ref:
                    continue
                lines = []
                for field_name in sorted(analyzed['used_fields']):
                    lines.append(f"if (fields[{json.dumps(field_name)}] === undefined) fields[{json.dumps(field_name)}] = 0;")
                for array_name in sorted(analyzed['used_arrays']):
                    lines.append(f"if (!fields[{json.dumps(array_name)}]) fields[{json.dumps(array_name)}] = [];")
                handlers[ref] = lines + analyzed['statements']
    return handlers


def analyze_sources(app):
    sources = read_sources(app.get('sources', []))
    layout_name = choose_layout(app, sources)
    report = {
        'layout': layout_name,
        'logic_source': 'none',
        'handlers': 0,
        'unsupported': [],
        'fields': extract_fields(sources),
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

    if app.get('dex_bytes'):
        dex_handlers = extract_dex_handlers(app, app['layouts'][layout_name])
        for ref, lines in dex_handlers.items():
            if ref not in handlers:
                handlers[ref] = lines
        report['handlers'] = len(handlers)
        if report['logic_source'] == 'none' and dex_handlers:
            report['logic_source'] = 'dex'

    return handlers, report
