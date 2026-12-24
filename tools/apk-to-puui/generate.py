"""Генерация PuUI приложения из промежуточного дерева layout."""

import json
import re

from logic import detect_calculator

CALC_LABELS = {'0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', ',', '+', '-', '\u2212', '*', '\u00d7', '/', '\u00f7', '=', 'AC', 'C', '%', '\u232b', '\u2190', '+/-', '\u00b1'}

WIDGET_MAPPING = {
    'LinearLayout': ('div', 'converted-layout-vertical'),
    'FrameLayout': ('div', 'converted-layout'),
    'ConstraintLayout': ('div', 'converted-layout'),
    'RelativeLayout': ('div', 'converted-layout'),
    'TableLayout': ('div', 'converted-layout'),
    'GridLayout': ('div', 'converted-layout'),
    'ScrollView': ('div', 'converted-scroll'),
    'HorizontalScrollView': ('div', 'converted-scroll'),
    'TextView': ('div', 'converted-text'),
    'Button': ('button', 'btn converted-button'),
    'EditText': ('input', 'text-field converted-input'),
    'ImageView': ('div', 'converted-image'),
    'ImageButton': ('button', 'converted-image-button'),
    'Switch': ('label', 'converted-toggle-row'),
    'CheckBox': ('label', 'converted-toggle-row'),
    'ToggleButton': ('label', 'converted-toggle-row'),
    'SeekBar': ('input', 'slider converted-range'),
    'ProgressBar': ('div', 'converted-progress'),
    'RecyclerView': ('div', 'converted-list'),
    'ListView': ('div', 'converted-list'),
    'Toolbar': ('div', 'converted-toolbar'),
    'WebView': ('div', 'converted-webview'),
    'Spinner': ('button', 'btn converted-button converted-spinner'),
    'RadioGroup': ('div', 'converted-layout'),
    'RadioButton': ('label', 'converted-toggle-row'),
    'View': ('div', 'converted-box'),
    'ViewGroup': ('div', 'converted-box'),
}


def js_string(value):
    return json.dumps(str(value), ensure_ascii=False)


def sanitize_ref(raw_id, used):
    if isinstance(raw_id, str) and raw_id.startswith('@ref:'):
        name = 'view_' + raw_id.split('0x', 1)[-1].lstrip('0')
    elif isinstance(raw_id, str) and '/' in raw_id:
        name = raw_id.rsplit('/', 1)[-1]
    elif isinstance(raw_id, str):
        name = raw_id
    else:
        name = ''
    name = re.sub(r'[^A-Za-z0-9_]', '_', name)
    if not name:
        return None
    candidate = name
    suffix = 2
    while candidate in used:
        candidate = f'{name}_{suffix}'
        suffix += 1
    used.add(candidate)
    return candidate


def assign_refs(root):
    mapping = {}
    used = set()
    counter = [0]

    def visit(node):
        raw_id = node['attrs'].get('id')
        ref = sanitize_ref(raw_id, used) if raw_id else None
        if ref is None:
            counter[0] += 1
            ref = f'view_{counter[0]}'
            used.add(ref)
        mapping[id(node)] = ref
        for child in node['children']:
            visit(child)

    visit(root)
    return mapping


def dimension_css(value, is_height=False):
    if not isinstance(value, str):
        return None
    value = value.strip()
    if re.fullmatch(r'0(dp|sp|px)?', value):
        return 'auto'
    if value == '-1':
        return '100%'
    if value == '-2':
        return 'auto'
    if value == 'match_parent':
        return '100%' if is_height else '100%'
    if value == 'wrap_content':
        return 'auto'
    match = re.fullmatch(r'(-?[\d.]+)dp', value)
    if match:
        return f'{int(float(match.group(1)))}px'
    match = re.fullmatch(r'(-?[\d.]+)sp', value)
    if match:
        return f'{int(float(match.group(1)))}px'
    if re.fullmatch(r'-?[\d.]+', value):
        return f'{int(float(value))}px'
    return None


def color_css(value):
    if not isinstance(value, str):
        return None
    if value.startswith('#'):
        digits = value[1:]
        if len(digits) == 8 and digits[:2].lower() == 'ff':
            return '#' + digits[2:]
        if len(digits) == 8:
            alpha = int(digits[:2], 16) / 255
            red = int(digits[2:4], 16)
            green = int(digits[4:6], 16)
            blue = int(digits[6:8], 16)
            return f'rgb({red} {green} {blue} / {alpha:.2f})'
        return value
    if re.fullmatch(r'#[0-9a-fA-F]{6}', value):
        return value
    return None


def _color_alpha(value):
    if not isinstance(value, str) or not value.startswith('#') or len(value) != 9:
        return 1.0
    return int(value[1:3], 16) / 255


def style_for(node, parent_tag, drawables=None):
    attrs = node['attrs']
    styles = []
    width = dimension_css(attrs.get('layout_width'), False)
    if width:
        styles.append(f'width:{width}')
    height = dimension_css(attrs.get('layout_height'), True)
    if height:
        styles.append(f'height:{height}')
    padding = dimension_css(attrs.get('padding'))
    if padding:
        styles.append(f'padding:{padding}')
    for side in ('Left', 'Top', 'Right', 'Bottom'):
        side_padding = dimension_css(attrs.get(f'padding{side}'))
        if side_padding:
            styles.append(f'padding-{side.lower()}:{side_padding}')
    margin = dimension_css(attrs.get('margin'))
    if margin:
        styles.append(f'margin:{margin}')
    for side in ('Left', 'Top', 'Right', 'Bottom'):
        side_margin = dimension_css(attrs.get(f'margin{side}'))
        if side_margin:
            styles.append(f'margin-{side.lower()}:{side_margin}')
    text_size = attrs.get('textSize')
    if isinstance(text_size, str):
        match = re.fullmatch(r'([\d.]+)sp', text_size.strip())
        if match:
            styles.append(f'font-size:{int(float(match.group(1)))}px')
    text_color = color_css(attrs.get('textColor'))
    if text_color:
        styles.append(f'color:{text_color}')
    background_raw = attrs.get('background')
    needs_blur = False
    if isinstance(background_raw, str) and background_raw.startswith('@drawable/'):
        drawable = (drawables or {}).get(background_raw.rsplit('/', 1)[-1])
        if drawable:
            if drawable['kind'] == 'gradient':
                start = color_css(drawable.get('start'))
                end = color_css(drawable.get('end'))
                if start and end:
                    gradient_type = drawable.get('gradient_type', 'linear')
                    if gradient_type == 'radial':
                        styles.append(f'background:radial-gradient(circle,{start},{end})')
                    elif gradient_type == 'sweep':
                        try:
                            sweep_angle = float(drawable.get('angle') or 0)
                        except (TypeError, ValueError):
                            sweep_angle = 0
                        styles.append(f'background:conic-gradient(from {sweep_angle}deg,{start},{end},{start})')
                    else:
                        try:
                            css_angle = (90 - float(drawable.get('angle') or 0)) % 360
                        except (TypeError, ValueError):
                            css_angle = 90
                        styles.append(f'background:linear-gradient({css_angle}deg,{start},{end})')
                    if _color_alpha(drawable.get('start')) < 0.85 or _color_alpha(drawable.get('end')) < 0.85:
                        needs_blur = True
            elif drawable['kind'] == 'solid':
                solid_color = color_css(drawable.get('color'))
                if solid_color:
                    styles.append(f'background:{solid_color}')
                if _color_alpha(drawable.get('color')) < 0.85:
                    needs_blur = True
                stroke_color = color_css(drawable.get('stroke'))
                if stroke_color:
                    stroke_width = dimension_css(drawable.get('stroke_width')) or '1px'
                    styles.append(f'border:{stroke_width} solid {stroke_color}')
            radius = dimension_css(drawable.get('radius'))
            if radius:
                styles.append(f'border-radius:{radius}')
    else:
        background = color_css(background_raw)
        if background:
            styles.append(f'background:{background}')
        if _color_alpha(background_raw) < 0.85:
            needs_blur = True
    if needs_blur or attrs.get('blurRadius') or attrs.get('backgroundBlur'):
        styles.append('backdrop-filter:blur(14px) saturate(1.4)')
        styles.append('-webkit-backdrop-filter:blur(14px) saturate(1.4)')
    font_family = attrs.get('fontFamily')
    if isinstance(font_family, str) and font_family.startswith('@font/'):
        font_name = re.sub(r'[^A-Za-z0-9_-]', '_', font_family.rsplit('/', 1)[-1])
        styles.append(f"font-family:'converted-font-{font_name}'")
    text_style = attrs.get('textStyle', '')
    if isinstance(text_style, str):
        if 'bold' in text_style:
            styles.append('font-weight:700')
        if 'italic' in text_style:
            styles.append('font-style:italic')
    gravity = attrs.get('gravity', '')
    if isinstance(gravity, str) and 'center' in gravity:
        styles.append('text-align:center')
    weight = attrs.get('layout_weight')
    if weight is not None and parent_tag in ('LinearLayout',):
        try:
            styles.append(f'flex:{float(weight)} 1 0px')
        except (TypeError, ValueError):
            pass
    if attrs.get('visibility') == 'gone':
        styles.append('display:none')
    alpha = attrs.get('alpha')
    if alpha is not None:
        try:
            styles.append(f'opacity:{float(alpha)}')
        except (TypeError, ValueError):
            pass
    rotation = attrs.get('rotation')
    if rotation is not None:
        try:
            styles.append(f'rotate:{float(rotation)}deg')
        except (TypeError, ValueError):
            pass
    return ';'.join(styles)


def resolved_text(node):
    text = node['attrs'].get('text', '')
    if not isinstance(text, str):
        return ''
    if text.startswith('@string/'):
        return text.rsplit('/', 1)[-1].replace('_', ' ').title()
    if text.startswith('@ref:'):
        return ''
    return text


def icon_for_drawable(src):
    if not isinstance(src, str):
        return 'image'
    name = src.rsplit('/', 1)[-1].lower()
    guesses = [
        ('calc', 'calculate'),
        ('arrow', 'arrow_back'),
        ('setting', 'settings'),
        ('star', 'star'),
        ('home', 'home'),
        ('search', 'search'),
        ('music', 'music_note'),
        ('user', 'person'),
        ('person', 'person'),
        ('play', 'play_arrow'),
        ('check', 'check'),
    ]
    for key, icon_name in guesses:
        if key in name:
            return icon_name
    return 'image'


def find_display_ref(root, refs):
    preferred_words = ('display', 'result', 'screen', 'output', 'value')
    text_nodes = []

    def visit(node):
        if node['tag'] in ('TextView', 'EditText'):
            text_nodes.append(node)
        for child in node['children']:
            visit(child)

    visit(root)
    for node in text_nodes:
        ref = refs.get(id(node), '')
        if any(word in ref.lower() for word in preferred_words):
            return ref
    for node in text_nodes:
        if node['attrs'].get('text') in ('0', '0.0', ''):
            return refs.get(id(node), '')
    return refs.get(id(text_nodes[0]), '') if text_nodes else ''


def build_css(app_id, used_classes, fonts=None):
    scope = f'.converted-{app_id}'
    font_lines = []
    for font_name, font in (fonts or {}).items():
        font_lines.append(
            f"@font-face{{font-family:'converted-font-{font_name}';src:url({font['src']}) format('{font.get('format', 'truetype')}');font-style:normal;font-weight:normal}}"
        )
    rules = {
        'converted-screen': 'display:flex;flex-direction:column;gap:12px;height:100%',
        'converted-layout-vertical': 'display:flex;flex-direction:column;gap:8px',
        'converted-layout-horizontal': 'display:flex;flex-direction:row;gap:8px;align-items:center',
        'converted-layout': 'display:flex;flex-direction:column;gap:8px',
        'converted-text': 'min-width:0',
        'converted-button': 'min-height:44px',
        'converted-input': 'width:100%',
        'converted-image': 'display:grid;place-items:center;width:56px;height:56px;border-radius:16px;background:var(--con2);color:var(--pri)',
        'converted-image-button': 'width:44px;height:44px;display:grid;place-items:center;padding:0',
        'converted-list': 'display:flex;flex-direction:column;gap:8px;overflow-y:auto',
        'converted-scroll': 'overflow-y:auto',
        'converted-toggle-row': 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 4px',
        'converted-range': 'width:100%;accent-color:var(--pri)',
        'converted-progress': 'height:8px;border-radius:999px;background:color-mix(in srgb, var(--on) 18%, transparent);overflow:hidden',
        'converted-progress-fill': 'height:100%;border-radius:inherit;background:var(--pri)',
        'converted-toolbar': 'display:flex;align-items:center;gap:10px;min-height:48px;font-weight:700',
        'converted-webview': 'display:grid;place-items:center;min-height:160px;border-radius:20px;background:var(--con2);opacity:0.8',
        'converted-spinner': 'min-height:44px',
        'converted-box': 'display:flex;flex-direction:column;gap:8px',
        'converted-image-img': 'width:100%;height:auto;object-fit:cover;border-radius:16px;display:block',
    }
    lines = list(font_lines)
    for class_name, declaration in rules.items():
        if class_name not in used_classes and class_name != 'converted-screen':
            continue
        if class_name == 'converted-screen':
            lines.append(f'{scope}.converted-screen{{{declaration}}}')
        else:
            lines.append(f'{scope} .{class_name}{{{declaration}}}')
    return '\n'.join(lines)


def calculator_helpers(display_ref):
    return [
        f"const calcDisplayId = {js_string(display_ref)};",
        "let calcDisplayValue = '0';",
        'let calcStoredValue = null;',
        'let calcOperator = null;',
        'let calcWaiting = false;',
        'function formatCalcValue(value) {',
        "  if (!isFinite(value)) return 'Ошибка';",
        '  return String(parseFloat(value.toPrecision(12)));',
        '}',
        'function showCalcValue() {',
        '  const display = views[calcDisplayId];',
        '  if (display) display.textContent = calcDisplayValue;',
        '}',
        'function calculateCalc(left, right, operator) {',
        "  if (operator === '+') return left + right;",
        "  if (operator === '-') return left - right;",
        "  if (operator === '*') return left * right;",
        "  if (operator === '/') return right === 0 ? NaN : left / right;",
        '  return right;',
        '}',
        'function pressCalcButton(rawLabel) {',
        "  const label = rawLabel.replace('−', '-').replace('×', '*').replace('÷', '/').replace(',', '.').trim();",
        "  if (label === 'AC') {",
        "    calcDisplayValue = '0';",
        '    calcStoredValue = null;',
        '    calcOperator = null;',
        '    calcWaiting = false;',
        "  } else if (label === 'C' || label === '⌫' || label === '←') {",
        "    if (!calcWaiting) calcDisplayValue = calcDisplayValue.length > 1 ? calcDisplayValue.slice(0, -1) : '0';",
        "  } else if (label === '+/-' || label === '±') {",
        "    calcDisplayValue = calcDisplayValue.startsWith('-') ? calcDisplayValue.slice(1) : '-' + calcDisplayValue;",
        "  } else if (label === '%') {",
        '    calcDisplayValue = formatCalcValue(parseFloat(calcDisplayValue) / 100);',
        "  } else if (/^[0-9.]$/.test(label)) {",
        '    if (calcWaiting) {',
        "      calcDisplayValue = label === '.' ? '0.' : label;",
        '      calcWaiting = false;',
        "    } else if (label === '.') {",
        "      if (!calcDisplayValue.includes('.')) calcDisplayValue += '.';",
        "    } else if (calcDisplayValue === '0') {",
        '      calcDisplayValue = label;',
        "    } else if (calcDisplayValue.replace('-', '').replace('.', '').length < 12) {",
        '      calcDisplayValue += label;',
        '    }',
        "  } else if (label === '=') {",
        '    if (calcStoredValue !== null && calcOperator) {',
        '      calcDisplayValue = formatCalcValue(calculateCalc(calcStoredValue, parseFloat(calcDisplayValue), calcOperator));',
        '      calcStoredValue = null;',
        '      calcOperator = null;',
        '      calcWaiting = true;',
        '    }',
        "  } else if (['+', '-', '*', '/'].indexOf(label) >= 0) {",
        '    const inputValue = parseFloat(calcDisplayValue);',
        '    if (calcStoredValue !== null && calcOperator && !calcWaiting) {',
        '      calcStoredValue = calculateCalc(calcStoredValue, inputValue, calcOperator);',
        '      calcDisplayValue = formatCalcValue(calcStoredValue);',
        '    } else {',
        '      calcStoredValue = inputValue;',
        '    }',
        '    calcOperator = label;',
        '    calcWaiting = true;',
        '  }',
        '  showCalcValue();',
        '}',
    ]


def infer_app_info(app, is_calculator):
    package = app['manifest'].get('package', '')
    label = app['manifest'].get('label', '')
    activities = app['manifest'].get('activities', [])
    main_activity = next((item for item in activities if item.get('main')), None)
    if label and not label.startswith('@'):
        name = label
    elif main_activity and main_activity.get('label') and not main_activity['label'].startswith('@'):
        name = main_activity['label']
    elif package:
        name = package.rsplit('.', 1)[-1].replace('_', ' ').title()
    elif main_activity:
        name = main_activity.get('name', '').rsplit('.', 1)[-1]
    else:
        name = 'Приложение'
    app_id = re.sub(r'[^A-Za-z0-9_]', '_', package) if package else 'converted_app'
    if is_calculator:
        icon = 'calculate'
    elif 'music' in name.lower():
        icon = 'music_note'
    elif 'setting' in name.lower():
        icon = 'settings'
    else:
        icon = 'apps'
    return app_id, name, icon


def generate_app(app, handlers, logic_report):
    layout_name = logic_report.get('layout')
    root = app['layouts'][layout_name]
    refs = assign_refs(root)
    is_calculator = detect_calculator(app, root)
    display_ref = find_display_ref(root, refs) if is_calculator else ''
    app_id, app_name, icon_name = infer_app_info(app, is_calculator)

    used_classes = {'converted-screen'}
    unsupported = list(logic_report.get('unsupported', []))
    widget_counts = {}
    lines = []
    counter = [0]

    def emit(node, parent_expr, parent_tag, depth):
        counter[0] += 1
        var = f'node{counter[0]}'
        tag = node['tag']
        widget_counts[tag] = widget_counts.get(tag, 0) + 1
        html_tag, base_class = WIDGET_MAPPING.get(tag, ('div', 'converted-box'))
        if tag not in WIDGET_MAPPING and tag not in unsupported:
            unsupported.append(f'Виджет {tag} заменен на обычный блок')
        classes = base_class.split()
        used_classes.update(classes)
        ref = refs.get(id(node), '')
        text = resolved_text(node)
        indent = '  ' * depth
        style = style_for(node, parent_tag, app.get('drawables'))

        if tag == 'LinearLayout' and node['attrs'].get('orientation') == 'horizontal':
            html_tag, base_class = ('div', 'converted-layout-horizontal')
            classes = [base_class]
            used_classes.add(base_class)

        if tag in ('Switch', 'CheckBox', 'ToggleButton', 'RadioButton'):
            lines.append(f"{indent}const {var} = ui.el('label', 'converted-toggle-row', null, {parent_expr});")
            lines.append(f"{indent}ui.el('span', '', {js_string(text)}, {var});")
            checked = node['attrs'].get('checked') == 'true'
            lines.append(f"{indent}const {var}Input = ui.el('input', 'switch', null, {var});")
            lines.append(f"{indent}{var}Input.type = 'checkbox';")
            lines.append(f"{indent}{var}Input.checked = {str(checked).lower()};")
            if style:
                lines.append(f"{indent}{var}.style.cssText = {js_string(style)};")
            lines.append(f"{indent}views[{js_string(ref)}] = {var}Input;")
            lines.append(f"{indent}{var}.setAttribute('data-converted-id', {js_string(ref)});")
            return var

        if tag == 'EditText':
            lines.append(f"{indent}const {var} = ui.el('input', 'text-field converted-input', null, {parent_expr});")
            input_type = node['attrs'].get('inputType', '')
            js_type = 'password' if isinstance(input_type, str) and 'password' in input_type else 'text'
            lines.append(f"{indent}{var}.type = {js_string(js_type)};")
            hint_value = node['attrs'].get('hint')
            placeholder_text = hint_value if isinstance(hint_value, str) and not hint_value.startswith('@') else text
            lines.append(f"{indent}{var}.placeholder = {js_string(placeholder_text)};")
            if style:
                lines.append(f"{indent}{var}.style.cssText = {js_string(style)};")
            lines.append(f"{indent}views[{js_string(ref)}] = {var};")
            lines.append(f"{indent}{var}.setAttribute('data-converted-id', {js_string(ref)});")
            return var

        if tag == 'SeekBar':
            lines.append(f"{indent}const {var} = ui.el('input', 'slider converted-range', null, {parent_expr});")
            lines.append(f"{indent}{var}.type = 'range';")
            lines.append(f"{indent}{var}.min = {js_string(node['attrs'].get('min', '0'))};")
            lines.append(f"{indent}{var}.max = {js_string(node['attrs'].get('max', '100'))};")
            lines.append(f"{indent}{var}.value = {js_string(node['attrs'].get('progress', '0'))};")
            lines.append(f"{indent}views[{js_string(ref)}] = {var};")
            lines.append(f"{indent}{var}.setAttribute('data-converted-id', {js_string(ref)});")
            return var

        if tag == 'ProgressBar':
            lines.append(f"{indent}const {var} = ui.el('div', 'converted-progress', null, {parent_expr});")
            progress = node['attrs'].get('progress', '0')
            lines.append(f"{indent}const {var}Fill = ui.el('div', 'converted-progress-fill', null, {var});")
            lines.append(f"{indent}{var}Fill.style.width = {js_string(str(progress) + '%')};")
            used_classes.add('converted-progress-fill')
            lines.append(f"{indent}views[{js_string(ref)}] = {var};")
            lines.append(f"{indent}{var}.setAttribute('data-converted-id', {js_string(ref)});")
            return var

        if tag == 'ImageView':
            src_value = node['attrs'].get('src', '')
            drawable = (app.get('drawables') or {}).get(src_value.rsplit('/', 1)[-1]) if isinstance(src_value, str) and src_value.startswith('@drawable/') else None
            if drawable and drawable.get('kind') == 'image':
                used_classes.add('converted-image-img')
                lines.append(f"{indent}const {var} = ui.el('img', 'converted-image-img', null, {parent_expr});")
                lines.append(f"{indent}{var}.src = {js_string(drawable['src'])};")
                lines.append(f"{indent}{var}.alt = '';")
                if style:
                    lines.append(f"{indent}{var}.style.cssText = {js_string(style)};")
                lines.append(f"{indent}views[{js_string(ref)}] = {var};")
                lines.append(f"{indent}{var}.setAttribute('data-converted-id', {js_string(ref)});")
                return var

        element_text = text if tag in ('TextView', 'Button', 'ToggleButton', 'Spinner') else ''
        lines.append(f"{indent}const {var} = ui.el({js_string(html_tag)}, {js_string(base_class)}, {js_string(element_text) if element_text else 'null'}, {parent_expr});")
        if style:
            lines.append(f"{indent}{var}.style.cssText = {js_string(style)};")
        lines.append(f"{indent}views[{js_string(ref)}] = {var};")
        lines.append(f"{indent}{var}.setAttribute('data-converted-id', {js_string(ref)});")

        if tag in ('ImageView', 'ImageButton'):
            lines.append(f"{indent}ui.icon({js_string(icon_for_drawable(node['attrs'].get('src', '')))}, {var});")
            if 'src' not in node['attrs']:
                unsupported.append(f'Картинка без src в {ref}')

        if tag == 'WebView':
            lines.append(f"{indent}{var}.textContent = 'WebView пока не поддерживается';")

        for child in node['children']:
            emit(child, var, tag, depth)

        handler_lines = None
        if is_calculator and tag in ('Button', 'ImageButton') and text.strip() in CALC_LABELS:
            handler_lines = [f'pressCalcButton({js_string(text.strip())});']
        elif ref in handlers:
            handler_lines = handlers[ref]
        elif tag in ('Button', 'ImageButton') and re.search(r'Запустить|Открыть|Пуск', text):
            handler_lines = ['ui.open();']
        if handler_lines:
            lines.append(f"{indent}{var}.onclick = () => {{")
            for handler_line in handler_lines:
                lines.append(f"{indent}  {handler_line}")
            lines.append(f"{indent}}};")
        return var

    style_placeholder = []
    emit(root, 'screen', '', 2)
    css = build_css(app_id, used_classes, app.get('fonts'))

    output = []
    output.append('PuUI.app({')
    output.append(f"  id: {js_string(app_id)},")
    output.append(f"  name: {js_string(app_name)},")
    output.append(f"  icon: {js_string(icon_name)},")
    output.append('  render(ui) {')
    output.append('    const views = {};')
    output.append('    const fields = {};')
    output.append(f"    ui.el('style', '', {js_string(css)}, ui.root);")
    output.append(f"    const screen = ui.el('div', {js_string('converted-screen converted-' + app_id)}, null, ui.root);")
    for field_name, field_init in (logic_report.get('fields') or {}).items():
        output.append(f'    let {field_name} = {field_init};')
    if is_calculator:
        for helper_line in calculator_helpers(display_ref):
            output.append('    ' + helper_line)
    output.extend(lines)
    output.append('  },')
    output.append('});')
    output.append('')

    unresolved = 0
    for node_stack in [root]:
        stack = list(node_stack['children']) + [node_stack]
        while stack:
            current = stack.pop()
            for value in current['attrs'].values():
                if isinstance(value, str) and (value.startswith('@ref:') or value.startswith('@string/') or value.startswith('@drawable/')):
                    unresolved += 1
            stack.extend(current['children'])

    report = {
        'app_id': app_id,
        'name': app_name,
        'package': app['manifest'].get('package', ''),
        'layout': layout_name,
        'calculator': is_calculator,
        'nodes': counter[0],
        'widgets': widget_counts,
        'handlers': logic_report.get('handlers', 0),
        'logic_source': logic_report.get('logic_source', 'none'),
        'unsupported': unsupported,
        'native_libs': app.get('native_libs', []),
        'unresolved_refs': unresolved,
        'dex_strings': len(app.get('dex_strings', [])),
        'fonts': len(app.get('fonts', {})),
        'assets': len(app.get('assets', {})),
    }
    return '\n'.join(output), report
