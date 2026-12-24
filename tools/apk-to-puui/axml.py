"""Минимальный парсер бинарного Android XML (AXML) и dex строк."""

import struct


class XmlElement:
    def __init__(self, tag, attrs=None):
        self.tag = tag
        self.attrs = attrs or {}
        self.children = []

    def find(self, tag):
        if self.tag == tag:
            return self
        for child in self.children:
            found = child.find(tag)
            if found is not None:
                return found
        return None

    def find_all(self, tag):
        result = []
        if self.tag == tag:
            result.append(self)
        for child in self.children:
            result.extend(child.find_all(tag))
        return result

    def text_values(self):
        values = []
        for child in self.children:
            values.extend(child.text_values())
        text = self.attrs.get('android:text') or self.attrs.get('text')
        if isinstance(text, str) and text:
            values.append(text)
        return values


def _u16(data, offset):
    return struct.unpack_from('<H', data, offset)[0]


def _u32(data, offset):
    return struct.unpack_from('<I', data, offset)[0]


def _i32(data, offset):
    return struct.unpack_from('<i', data, offset)[0]


def _read_utf8_string(data, offset):
    def read_length(pos):
        first = data[pos]
        if first & 0x80:
            return ((first & 0x7F) << 8) | data[pos + 1], pos + 2
        return first, pos + 1

    _, pos = read_length(offset)
    byte_length, pos = read_length(pos)
    raw = data[pos:pos + byte_length]
    return raw.decode('utf-8', 'replace')


def _read_utf16_string(data, offset):
    first = _u16(data, offset)
    pos = offset + 2
    if first & 0x8000:
        length = ((first & 0x7FFF) << 16) | _u16(data, pos)
        pos += 2
    else:
        length = first
    raw = data[pos:pos + length * 2]
    return raw.decode('utf-16le', 'replace')


def parse_string_pool(data, chunk_offset):
    _, header_size, _ = struct.unpack_from('<HHI', data, chunk_offset)
    string_count = _u32(data, chunk_offset + 8)
    flags = _u32(data, chunk_offset + 16)
    strings_start = _u32(data, chunk_offset + 20)
    is_utf8 = bool(flags & 0x100)
    offsets_at = chunk_offset + header_size
    strings = []
    for index in range(string_count):
        string_offset = strings_start + _u32(data, offsets_at + index * 4)
        absolute = chunk_offset + string_offset
        try:
            if is_utf8:
                strings.append(_read_utf8_string(data, absolute))
            else:
                strings.append(_read_utf16_string(data, absolute))
        except Exception:
            strings.append('')
    return strings


def decode_dimension_value(raw):
    units = ['px', 'dp', 'sp', 'pt', 'in', 'mm']
    unit = units[raw & 0xF] if (raw & 0xF) < len(units) else 'dp'
    radix = (raw >> 4) & 0x3
    multiplier = [1, 1 / 128, 1 / 65536, 1 / 8388608][radix]
    mantissa = raw >> 8
    if mantissa & 0x800000:
        mantissa -= 0x1000000
    return mantissa * multiplier, unit


def _typed_value(data_type, value):
    if data_type == 0x03:
        return ('string_ref', value)
    if data_type == 0x01:
        return ('ref', value)
    if data_type == 0x02:
        return ('attr_ref', value)
    if data_type == 0x10:
        return ('int', value if value < 0x80000000 else value - 0x100000000)
    if data_type == 0x11:
        return ('hex', value)
    if data_type == 0x12:
        return ('bool', value != 0)
    if data_type in (0x1C, 0x1D, 0x1E, 0x1F):
        return ('color', value)
    if data_type == 0x04:
        return ('float', struct.unpack('<f', struct.pack('<I', value))[0])
    if data_type == 0x05:
        return ('dimension', decode_dimension_value(value))
    return ('raw', value)


def parse_axml(data):
    if len(data) < 8:
        raise ValueError('Файл слишком короткий для AXML')
    _, header_size, _ = struct.unpack_from('<HHI', data, 0)
    offset = header_size
    strings = []
    root = None
    stack = []
    while offset + 8 <= len(data):
        chunk_type, chunk_header, chunk_size = struct.unpack_from('<HHI', data, offset)
        if chunk_size <= 0:
            break
        if chunk_type == 0x0001:
            strings = parse_string_pool(data, offset)
        elif chunk_type == 0x0102:
            name_index = _u32(data, offset + 20)
            tag = strings[name_index] if 0 <= name_index < len(strings) else 'unknown'
            attr_start = _u16(data, offset + 24)
            attr_count = _u16(data, offset + 28)
            attrs = {}
            attr_offset = offset + 16 + attr_start
            for index in range(attr_count):
                base = attr_offset + index * 20
                if base + 20 > offset + chunk_size:
                    break
                name_idx = _u32(data, base + 4)
                raw_value = _i32(data, base + 8)
                data_type = data[base + 15]
                value_data = _u32(data, base + 16)
                attr_name = strings[name_idx] if 0 <= name_idx < len(strings) else f'attr{index}'
                if raw_value != -1 and 0 <= raw_value < len(strings):
                    value = strings[raw_value]
                else:
                    value = _typed_value(data_type, value_data)
                    if isinstance(value, tuple) and value[0] == 'string_ref':
                        idx = value[1]
                        value = strings[idx] if 0 <= idx < len(strings) else ''
                attrs[attr_name] = value
            element = XmlElement(tag, attrs)
            if stack:
                stack[-1].children.append(element)
            elif root is None:
                root = element
            stack.append(element)
        elif chunk_type == 0x0103:
            if stack:
                stack.pop()
        offset += chunk_size
    if root is None:
        raise ValueError('Не нашел корневой элемент в AXML')
    return root


def parse_resources_arsc(data):
    result = {}
    if len(data) < 8 or _u16(data, 0) not in (2, 3):
        return result
    global_strings = []
    offset = _u16(data, 2)
    while offset + 8 <= len(data):
        chunk_type, chunk_header, chunk_size = struct.unpack_from('<HHI', data, offset)
        if chunk_size <= 0:
            break
        if chunk_type == 0x0001:
            global_strings = parse_string_pool(data, offset)
        elif chunk_type == 0x0200:
            package_id = data[offset + 8]
            type_strings, key_strings = [], []
            try:
                type_strings = parse_string_pool(data, offset + _u32(data, offset + 268))
            except Exception:
                pass
            key_offset = _u32(data, offset + 284)
            if not key_offset or _u16(data, offset + key_offset) != 1:
                key_offset = _u32(data, offset + 276)
            try:
                key_strings = parse_string_pool(data, offset + key_offset)
            except Exception:
                pass
            inner = offset + chunk_header
            while inner + 8 <= offset + chunk_size:
                inner_type, inner_header, inner_size = struct.unpack_from('<HHI', data, inner)
                if inner_size <= 0:
                    break
                if inner_type == 0x0201:
                    type_id = data[inner + 8]
                    entry_count = _u32(data, inner + 12)
                    entries_start = _u32(data, inner + 16)
                    type_name = type_strings[type_id - 1] if 1 <= type_id <= len(type_strings) else f'type{type_id}'
                    for index in range(entry_count):
                        try:
                            entry_offset = _u32(data, inner + inner_header + index * 4)
                        except Exception:
                            break
                        if entry_offset == 0xFFFFFFFF:
                            continue
                        entry_at = inner + entries_start + entry_offset
                        try:
                            flags = _u16(data, entry_at + 2)
                            if flags & 0x0001:
                                continue
                            key_index = _u32(data, entry_at + 4)
                            entry_header = _u16(data, entry_at)
                            value_at = entry_at + entry_header
                            data_type = data[value_at + 3]
                            data_value = _u32(data, value_at + 4)
                        except Exception:
                            continue
                        if data_type == 0x03:
                            value = global_strings[data_value] if data_value < len(global_strings) else ''
                        elif data_type in (0x1C, 0x1D, 0x1E, 0x1F):
                            value = f'#{data_value:08x}'
                        elif data_type == 0x05:
                            number, unit = decode_dimension_value(data_value)
                            value = f'{int(number) if float(number).is_integer() else number}{unit}'
                        elif data_type == 0x01:
                            value = f'@ref:0x{data_value:08x}'
                        else:
                            value = str(data_value)
                        entry_name = key_strings[key_index] if key_index < len(key_strings) else f'entry{index}'
                        resource_id = (package_id << 24) | (type_id << 16) | index
                        result[resource_id] = {'type': type_name, 'name': entry_name, 'value': value}
                inner += inner_size
        offset += chunk_size
    return result


def parse_dex_strings(data):
    if len(data) < 0x40 or data[:3] != b'dex':
        return []
    string_count = _u32(data, 0x38)
    string_ids_offset = _u32(data, 0x3C)
    strings = []
    for index in range(string_count):
        try:
            data_offset = _u32(data, string_ids_offset + index * 4)
            pos = data_offset
            # длина строки в формате uleb128
            while data[pos] & 0x80:
                pos += 1
            pos += 1
            end = data.find(b'\x00', pos)
            if end < 0:
                continue
            strings.append(data[pos:end].decode('utf-8', 'replace'))
        except Exception:
            continue
    return strings
