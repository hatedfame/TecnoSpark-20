const SPARK_RAYS = [
  [2, 25, 6], [38, 29, 5.5], [74, 22, 6], [103, 28, 5],
  [128, 21, 6.5], [157, 27, 5.5], [188, 24, 6], [214, 29, 5],
  [243, 22, 6], [269, 28, 5.5], [298, 23, 6], [331, 27, 5.5],
];

function sparkSvg(color) {
  const lines = SPARK_RAYS.map(([angle, length, width]) => {
    const radians = angle * Math.PI / 180;
    const startX = 32 + Math.cos(radians) * 4.5;
    const startY = 32 + Math.sin(radians) * 4.5;
    const endX = 32 + Math.cos(radians) * length;
    const endY = 32 + Math.sin(radians) * length;
    return '<line x1="' + startX.toFixed(1) + '" y1="' + startY.toFixed(1) + '" x2="' + endX.toFixed(1) + '" y2="' + endY.toFixed(1) +
      '" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round"/>';
  }).join('');
  return '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">' + lines + '</svg>';
}

const CLAUDE_ICON_SVG = sparkSvg('#faf9f5');
const CLAUDE_EMAIL = 'definedskill67@gmail.com';

function ghostSvg() {
  return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<path d="M12 3a7 7 0 0 0-7 7v9l2.3-1.8L9.6 19l2.4-1.8L14.4 19l2.3-1.8L19 19v-9a7 7 0 0 0-7-7Z"/>' +
    '<circle cx="9" cy="10.5" r="1.3" style="fill:var(--claude-bg)"/>' +
    '<circle cx="15" cy="10.5" r="1.3" style="fill:var(--claude-bg)"/>' +
    '</svg>';
}

function greetingText(name) {
  const hour = new Date().getHours();
  let part;
  if (hour >= 5 && hour < 12) part = 'Доброе утро';
  else if (hour < 18) part = 'Добрый день';
  else if (hour < 23) part = 'Добрый вечер';
  else part = 'Доброй ночи';
  return name ? part + ', ' + name : part;
}

PuUI.app({
  id: 'claude',
  name: 'Claude',
  icon: 'auto_awesome',
  iconSvg: CLAUDE_ICON_SVG,
  tileClass: 'app-tile--claude',
  statusTheme: 'claude',
  full: true,
  render(ui) {
    const root = ui.root;
    root.classList.add('claude-app');
    const state = ui.state;
    if (!state.view) state.view = 'main';
    if (!state.chats) state.chats = [{ id: '3d', title: '3D-модель Tecno Spark 20', preview: 'Интерактивная 3D-модель смартфона' }];
    if (!state.name) state.name = PuUI.load('name', '');
    if (state.incognito == null) state.incognito = false;

    const persist = () => {
      ui.keep('view', state.view);
      ui.keep('chats', state.chats);
      ui.keep('name', state.name);
      ui.keep('incognito', state.incognito);
    };

    function createView(extraClass = '') {
      root.innerHTML = '';
      const view = ui.el('div', 'claude-view ' + extraClass, null, root);
      PuUI.setStatusSurface(extraClass.includes('sidebar') ? 'claude-sidebar' : 'claude');
      return view;
    }

    function iconButton(iconName, parent, label, onClick, className = 'claude-icon-button') {
      const button = ui.el('button', className, null, parent);
      button.type = 'button';
      button.setAttribute('aria-label', label);
      if (iconName) ui.icon(iconName, button);
      button.onclick = onClick;
      return button;
    }

    function showMain() {
      const view = createView();

      const topBar = ui.el('div', 'claude-topbar', null, view);
      iconButton('menu', topBar, 'Меню', () => {
        state.view = 'sidebar';
        persist();
        showSidebar();
      });
      const modelButton = ui.el('button', 'claude-model-pill', null, topBar);
      modelButton.type = 'button';
      ui.el('span', '', 'Sonnet 4.5', modelButton);
      ui.icon('expand_more', modelButton);
      modelButton.onclick = () => ui.toast('Выбор модели (симуляция)');
      const ghostButton = iconButton(null, topBar, 'Инкогнито', () => {
        state.incognito = !state.incognito;
        persist();
        ghostButton.classList.toggle('active', state.incognito);
        ui.toast(state.incognito
          ? 'Инкогнито: чат не попадет в историю и память (симуляция)'
          : 'Инкогнито выключен');
      });
      ghostButton.innerHTML = ghostSvg();
      ghostButton.classList.toggle('active', state.incognito);

      const center = ui.el('div', 'claude-center', null, view);
      const spark = ui.el('div', 'claude-spark', null, center);
      spark.innerHTML = sparkSvg('#d97757');
      ui.el('div', 'claude-greeting', greetingText(state.name || PuUI.load('name', '')), center);

      const composerWrap = ui.el('div', 'claude-composer-wrap', null, view);
      const modelRow = ui.el('button', 'claude-model-row', null, composerWrap);
      modelRow.type = 'button';
      ui.el('span', '', 'Sonnet 4.5 · Средний', modelRow);
      ui.icon('expand_more', modelRow);
      modelRow.onclick = () => ui.toast('Выбор модели и усилия (симуляция)');

      const composer = ui.el('div', 'claude-composer', null, composerWrap);
      const plusButton = ui.el('button', 'claude-composer-plus', null, composer);
      plusButton.type = 'button';
      plusButton.setAttribute('aria-label', 'Добавить файлы и инструменты');
      ui.icon('add', plusButton);
      plusButton.onclick = () => ui.toast('Файлы, поиск и исследования (симуляция)');

      const input = ui.el('input', 'claude-composer-input', null, composer);
      input.type = 'text';
      input.placeholder = 'Напишите Claude';
      input.setAttribute('aria-label', 'Сообщение для Claude');

      const micButton = ui.el('button', 'claude-voice-button', null, composer);
      micButton.type = 'button';
      micButton.setAttribute('aria-label', 'Диктовать');
      ui.icon('mic', micButton);
      micButton.onclick = () => ui.toast('Диктовка (симуляция)');

      const voiceButton = ui.el('button', 'claude-voice-button', null, composer);
      voiceButton.type = 'button';
      voiceButton.setAttribute('aria-label', 'Голосовой режим');
      ui.icon('graphic_eq', voiceButton);
      voiceButton.onclick = () => ui.toast('Голосовой режим (симуляция)');

      const sendButton = ui.el('button', 'claude-send-button', null, composer);
      sendButton.type = 'button';
      sendButton.setAttribute('aria-label', 'Отправить');
      ui.icon('arrow_upward', sendButton);

      function updateComposerState() {
        const hasText = input.value.trim().length > 0;
        sendButton.classList.toggle('show', hasText);
        micButton.style.display = hasText ? 'none' : '';
        voiceButton.style.display = hasText ? 'none' : '';
        modelRow.classList.toggle('show', hasText);
      }

      function sendMessage() {
        const text = input.value.trim();
        if (!text) return;
        if (state.incognito) {
          ui.toast('Инкогнито: сообщение не сохранено (симуляция)');
        } else {
          state.chats.unshift({ id: String(Date.now()), title: text.slice(0, 48), preview: '' });
          persist();
          ui.toast('Чат сохранен в список (симуляция)');
        }
        input.value = '';
        updateComposerState();
      }

      input.oninput = updateComposerState;
      input.onkeydown = (event) => {
        if (event.key === 'Enter') sendMessage();
      };
      sendButton.onclick = sendMessage;

      ui.el('div', 'claude-disclaimer', 'Claude - ИИ и может ошибаться', composerWrap);
    }

    function showSidebar() {
      const view = createView('claude-view--sidebar');

      const topBar = ui.el('div', 'claude-topbar', null, view);
      iconButton('close', topBar, 'Закрыть', () => {
        state.view = 'main';
        persist();
        showMain();
      });
      const wordmark = ui.el('div', 'claude-word', null, topBar);
      wordmark.innerHTML = sparkSvg('#d97757') + '<span>Claude</span>';
      iconButton('edit_note', topBar, 'Новый чат', () => {
        state.view = 'main';
        persist();
        showMain();
      });

      const searchField = ui.el('div', 'search-field claude-search', null, view);
      ui.icon('search', searchField);
      const searchInput = ui.el('input', '', null, searchField);
      searchInput.type = 'text';
      searchInput.placeholder = 'Поиск чатов';
      searchInput.setAttribute('aria-label', 'Поиск чатов');
      const clearButton = ui.el('button', 'search-clear', '✕', searchField);
      clearButton.type = 'button';
      clearButton.setAttribute('aria-label', 'Очистить поиск');
      clearButton.onclick = () => {
        searchInput.value = '';
        clearButton.classList.remove('show');
        filterChats('');
        searchInput.focus();
      };

      [
        ['edit_note', 'Новый чат', () => {
          state.view = 'main';
          persist();
          showMain();
        }],
        ['folder_open', 'Проекты', () => ui.toast('Проекты (симуляция)')],
        ['web_asset', 'Артефакты', () => ui.toast('Артефакты (симуляция)')],
      ].forEach(([iconName, label, onClick]) => {
        const row = ui.el('button', 'claude-nav-row', null, view);
        row.type = 'button';
        ui.icon(iconName, row);
        ui.el('span', '', label, row);
        row.onclick = onClick;
      });

      ui.el('div', 'claude-section-label', 'Недавние', view);
      const chatRows = [];
      if (!state.chats.length) {
        ui.el('div', 'claude-empty', 'Чатов пока нет', view);
      }
      state.chats.forEach((chat) => {
        const row = ui.el('button', 'claude-chat-row', null, view);
        row.type = 'button';
        ui.el('span', 'claude-chat-title', chat.title, row);
        row.dataset.title = chat.title.toLowerCase();
        row.onclick = () => {
          state.view = 'main';
          persist();
          ui.toast('Чат: ' + chat.title);
          showMain();
        };
        chatRows.push(row);
      });

      function filterChats(query) {
        chatRows.forEach((row) => {
          row.style.display = row.dataset.title.includes(query.toLowerCase()) ? '' : 'none';
        });
      }
      searchInput.oninput = () => {
        clearButton.classList.toggle('show', searchInput.value.length > 0);
        filterChats(searchInput.value.trim());
      };

      const accountRow = ui.el('button', 'claude-account-row', null, view);
      accountRow.type = 'button';
      const displayName = state.name || PuUI.load('name', '') || 'Пользователь';
      ui.el('span', 'claude-avatar', displayName.trim().charAt(0).toUpperCase() || 'C', accountRow);
      const accountText = ui.el('span', 'claude-account-text', null, accountRow);
      ui.el('span', 'claude-account-name', displayName, accountText);
      ui.el('span', 'claude-account-plan', 'Free · ' + CLAUDE_EMAIL, accountText);
      ui.icon('settings', accountRow);
      accountRow.onclick = () => {
        state.view = 'settings';
        persist();
        showSettings();
      };
    }

    function subpageHead(view, title, onBack) {
      const head = ui.el('div', 'claude-subpage-head', null, view);
      iconButton('arrow_back', head, 'Назад', onBack);
      ui.el('div', 'claude-subpage-title', title, head);
      return head;
    }

    function showSettings() {
      const view = createView();
      subpageHead(view, 'Настройки', () => {
        state.view = 'main';
        persist();
        showMain();
      });

      const planCard = ui.el('div', 'claude-card claude-plan-card', null, view);
      ui.el('span', 'claude-plan-email', CLAUDE_EMAIL, planCard);
      ui.el('span', 'claude-plan-pill', 'Free', planCard);

      const upgradeCard = ui.el('div', 'claude-card', null, view);
      ui.el('div', 'claude-upgrade-title', 'Хотите больше от Claude?', upgradeCard);
      ui.el('div', 'claude-upgrade-text', 'Улучшите план, чтобы увеличить лимиты использования и получить больше возможностей.', upgradeCard);
      const upgradeButton = ui.el('button', 'claude-primary-button', 'Улучшить план', upgradeCard);
      upgradeButton.type = 'button';
      upgradeButton.onclick = () => ui.toast('Переход на Claude Pro (симуляция)');

      [
        ['person', 'Учетная запись', 'account'],
        ['credit_card', 'Платежи', 'payments'],
        ['palette', 'Внешний вид', 'appearance'],
        ['smart_toy', 'Ваш Claude', 'yourclaude'],
        ['extension', 'Возможности', 'features'],
        ['notifications', 'Уведомления', 'notifications'],
        ['lock', 'Конфиденциальность', 'privacy'],
      ].forEach(([iconName, label, pageId]) => {
        const row = ui.el('button', 'claude-setting-row', null, view);
        row.type = 'button';
        ui.icon(iconName, row);
        ui.el('span', 'claude-setting-label', label, row);
        ui.icon('chevron_right', row).classList.add('claude-chevron');
        row.onclick = () => showSubpage(pageId, label);
      });
    }

    function showSubpage(pageId, name) {
      const view = createView();
      subpageHead(view, name, showSettings);
      const card = ui.el('div', 'claude-subcard', null, view);

      if (pageId === 'account') {
        [['Email', CLAUDE_EMAIL], ['План', 'Free']].forEach(([label, value]) => {
          const field = ui.el('div', '', null, card);
          ui.el('div', 'claude-field-label', label, field);
          ui.el('div', 'claude-field-value', value, field);
        });
        const button = ui.el('button', 'claude-tonal-button', 'Выйти из аккаунта', card);
        button.type = 'button';
        button.onclick = () => ui.toast('Выход (симуляция)');
      } else if (pageId === 'payments') {
        ui.el('div', '', 'Текущий план: Free', card);
        ui.el('div', 'claude-field-label', 'Сохраненных способов оплаты нет', card);
        const button = ui.el('button', 'claude-primary-button', 'Улучшить до Pro', card);
        button.type = 'button';
        button.onclick = () => ui.toast('Оплата Claude Pro (симуляция)');
      } else if (pageId === 'appearance') {
        const savedTheme = PuUI.load('theme2', { h: -1, dark: true });
        const row = ui.el('label', '', null, card);
        ui.el('span', '', 'Темная тема', row);
        const checkbox = ui.el('input', 'switch', null, row);
        checkbox.type = 'checkbox';
        checkbox.checked = !!savedTheme.dark;
        checkbox.onchange = () => {
          PuUI.theme(savedTheme.h, checkbox.checked);
          ui.toast(checkbox.checked ? 'Темная тема включена' : 'Светлая тема включена');
        };
        ui.el('div', 'claude-field-label', 'Тема применяется ко всему телефону. У Claude при этом сохраняются собственные кремовые цвета.', card);
      } else if (pageId === 'yourclaude') {
        ui.el('div', 'claude-field-label', 'Как Claude обращается к вам', card);
        const input = ui.el('input', 'text-field claude-name-input', null, card);
        input.type = 'text';
        input.value = state.name;
        input.placeholder = 'Ваше имя';
        input.setAttribute('aria-label', 'Ваше имя');
        const button = ui.el('button', 'claude-primary-button', 'Сохранить', card);
        button.type = 'button';
        button.onclick = () => {
          state.name = input.value.trim() || PuUI.load('name', '');
          persist();
          PuUI.save('name', state.name);
          ui.toast('Теперь Claude приветствует: «' + greetingText(state.name) + '»');
        };
      } else if (pageId === 'features') {
        [
          ['Artifacts', 'Создание и редактирование файлов, кода и документов'],
          ['Projects', 'Группировка чатов по проектам'],
          ['Computer use', 'Управление компьютером (бета)'],
          ['Vision', 'Анализ изображений и скриншотов'],
          ['Analysis', 'Анализ данных и таблиц'],
        ].forEach(([title, text]) => {
          const row = ui.el('div', 'claude-feature-row', null, card);
          ui.el('div', 'claude-feature-title', title, row);
          ui.el('div', 'claude-feature-text', text, row);
        });
      } else if (pageId === 'notifications') {
        [
          ['Уведомления об ответах Claude', true],
          ['Email-дайджест', false],
          ['Маркетинговые сообщения', false],
        ].forEach(([label, value]) => {
          const row = ui.el('label', '', null, card);
          ui.el('span', '', label, row);
          const checkbox = ui.el('input', 'switch', null, row);
          checkbox.type = 'checkbox';
          checkbox.checked = value;
          checkbox.onchange = () => ui.toast(label + ': ' + (checkbox.checked ? 'включено' : 'выключено'));
        });
      } else if (pageId === 'privacy') {
        ui.el(
          'div',
          'claude-feature-text',
          'По умолчанию Claude не использует ваши чаты для обучения моделей (зависит от плана). Вы можете удалить историю в любой момент.',
          card,
        );
        const deleteButton = ui.el('button', 'claude-tonal-button', 'Удалить все чаты', card);
        deleteButton.type = 'button';
        deleteButton.onclick = () => {
          state.chats = [];
          persist();
          ui.toast('Все чаты удалены');
        };
        const exportButton = ui.el('button', 'claude-tonal-button', 'Экспортировать данные', card);
        exportButton.type = 'button';
        exportButton.onclick = () => ui.toast('Экспорт (симуляция)');
      }
    }

    if (state.view === 'settings') showSettings();
    else if (state.view === 'sidebar') showSidebar();
    else showMain();
  },
});

function unzipApkEntries(buffer) {
  const view = new DataView(buffer);
  let eocd = -1;
  const minPos = Math.max(0, buffer.byteLength - 65557);
  for (let i = buffer.byteLength - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Не нашел конец zip архива');
  const count = view.getUint16(eocd + 10, true);
  let cdOffset = view.getUint32(eocd + 16, true);
  const entries = new Map();
  const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (cdOffset + 46 > buffer.byteLength || view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localOffset = view.getUint32(cdOffset + 42, true);
    const name = decoder.decode(new Uint8Array(buffer, cdOffset + 46, nameLen));
    entries.set(name, { method, compSize, localOffset });
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function readApkEntry(buffer, entries, name) {
  const entry = entries.get(name);
  if (!entry) return null;
  const view = new DataView(buffer);
  const nameLen = view.getUint16(entry.localOffset + 26, true);
  const extraLen = view.getUint16(entry.localOffset + 28, true);
  const start = entry.localOffset + 30 + nameLen + extraLen;
  const comp = new Uint8Array(buffer, start, entry.compSize);
  if (entry.method === 0) return comp;
  if (entry.method === 8) {
    if (!window.DecompressionStream) throw new Error('Браузер не умеет распаковывать deflate, открой в Chrome');
    const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error('Неподдерживаемый метод сжатия zip: ' + entry.method);
}

function decodeConvertedDimension(raw) {
  const units = ['px', 'dp', 'sp', 'pt', 'in', 'mm'];
  const unit = units[raw & 0xf] || 'dp';
  const radix = (raw >> 4) & 0x3;
  const mult = [1, 1 / 128, 1 / 65536, 1 / 8388608][radix] || 1;
  let mantissa = raw >> 8;
  if (mantissa & 0x800000) mantissa -= 0x1000000;
  const factors = { px: 1, dp: 1, sp: 1, pt: 1.333, in: 96, mm: 3.7795 };
  const converted = mantissa * mult * (factors[unit] || 1);
  const suffix = unit === 'px' || unit === 'dp' || unit === 'sp' ? unit : 'px';
  const rounded = Math.round(converted * 100) / 100;
  return String(rounded) + suffix;
}

function parseStringPoolChunk(bytes, chunkOffset) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);
  const headerSize = u16(chunkOffset + 2);
  const stringCount = u32(chunkOffset + 8);
  const flags = u32(chunkOffset + 16);
  const stringsStart = u32(chunkOffset + 20);
  const isUtf8 = (flags & 0x100) !== 0;
  const strings = [];
  function readUtf8(offset) {
    function readLength(pos) {
      const first = bytes[pos];
      if (first & 0x80) return [((first & 0x7f) << 8) | bytes[pos + 1], pos + 2];
      return [first, pos + 1];
    }
    const [, afterChars] = readLength(offset);
    const [byteLength, dataStart] = readLength(afterChars);
    return new TextDecoder().decode(bytes.subarray(dataStart, dataStart + byteLength));
  }
  function readUtf16(offset) {
    const first = u16(offset);
    let pos = offset + 2;
    let length = first;
    if (first & 0x8000) {
      length = ((first & 0x7fff) << 16) | u16(pos);
      pos += 2;
    }
    return new TextDecoder('utf-16le').decode(bytes.subarray(pos, pos + length * 2));
  }
  for (let i = 0; i < stringCount; i++) {
    const stringOffset = stringsStart + u32(chunkOffset + headerSize + i * 4);
    try {
      strings.push(isUtf8 ? readUtf8(chunkOffset + stringOffset) : readUtf16(chunkOffset + stringOffset));
    } catch (error) {
      strings.push('');
    }
  }
  return strings;
}

function parseResourcesArsc(bytes) {
  const result = new Map();
  if (!bytes || bytes.length < 8) return result;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);
  if (u16(0) !== 2 && u16(0) !== 3) return result;
  let globalStrings = [];
  let offset = u16(2);
  while (offset + 8 <= bytes.length) {
    const chunkType = u16(offset);
    const chunkHeader = u16(offset + 2);
    const chunkSize = u32(offset + 4);
    if (chunkSize <= 0) break;
    if (chunkType === 0x0001) {
      globalStrings = parseStringPoolChunk(bytes, offset);
    } else if (chunkType === 0x0200) {
      const packageId = bytes[offset + 8];
      let typeStrings = [];
      let keyStrings = [];
      try { typeStrings = parseStringPoolChunk(bytes, offset + u32(offset + 268)); } catch (error) {}
      let keyOffset = u32(offset + 284);
      if (!keyOffset || u16(offset + keyOffset) !== 1) keyOffset = u32(offset + 276);
      try { keyStrings = parseStringPoolChunk(bytes, offset + keyOffset); } catch (error) {}
      let inner = offset + chunkHeader;
      while (inner + 8 <= offset + chunkSize) {
        const innerType = u16(inner);
        const innerHeader = u16(inner + 2);
        const innerSize = u32(inner + 4);
        if (innerSize <= 0) break;
        if (innerType === 0x0201) {
          const typeId = bytes[inner + 8];
          const entryCount = u32(inner + 12);
          const entriesStart = u32(inner + 16);
          const typeName = typeStrings[typeId - 1] || ('type' + typeId);
          for (let i = 0; i < entryCount; i++) {
            const entryOffset = u32(inner + innerHeader + i * 4);
            if (entryOffset === 0xffffffff) continue;
            const entryAt = inner + entriesStart + entryOffset;
            if (entryAt + 8 > bytes.length) continue;
            if (u16(entryAt + 2) & 0x0001) continue;
            const keyIndex = u32(entryAt + 4);
            const entryHeader = u16(entryAt);
            const valueAt = entryAt + entryHeader;
            if (valueAt + 8 > bytes.length) continue;
            const dataType = bytes[valueAt + 3];
            const dataValue = u32(valueAt + 4);
            let value;
            if (dataType === 0x03) value = globalStrings[dataValue] || '';
            else if (dataType >= 0x1c && dataType <= 0x1f) value = '#' + dataValue.toString(16).padStart(8, '0');
            else if (dataType === 0x05) value = decodeConvertedDimension(dataValue);
            else if (dataType === 0x01) value = '@ref:0x' + dataValue.toString(16);
            else value = String(dataValue);
            const resourceId = (((packageId & 0xff) << 24) | ((typeId & 0xff) << 16) | (i & 0xffff)) >>> 0;
            result.set(resourceId, { type: typeName, name: keyStrings[keyIndex] || ('entry' + i), value });
          }
        }
        inner += innerSize;
      }
    }
    offset += chunkSize;
  }
  return result;
}

function resolveConvertedRefs(node, resources) {
  if (!resources || !resources.size) return;
  convertedWalkNodes(node).forEach((item) => {
    Object.entries(item.attrs).forEach(([key, value]) => {
      if (typeof value !== 'string') return;
      const match = value.match(/^@ref:0x([0-9a-f]+)$/i);
      if (!match) return;
      const info = resources.get(parseInt(match[1], 16) >>> 0);
      if (!info) return;
      if (info.type === 'string') item.attrs[key] = info.value;
      else if (info.type === 'color') item.attrs[key] = info.value;
      else if (info.type === 'drawable') item.attrs[key] = '@drawable/' + info.name;
      else if (info.type === 'id') item.attrs[key] = '@id/' + info.name;
      else if (info.type === 'layout') item.attrs[key] = '@layout/' + info.name;
      else if (info.type === 'dimen') item.attrs[key] = info.value;
    });
  });
}

function parseAxmlBytes(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);
  if (bytes.length < 8) throw new Error('Файл слишком короткий для бинарного XML');
  let strings = [];
  let poolFlags = 0;
  let root = null;
  const stack = [];

  function readUtf8String(offset) {
    function readLength(pos) {
      const first = bytes[pos];
      if (first & 0x80) return [((first & 0x7f) << 8) | bytes[pos + 1], pos + 2];
      return [first, pos + 1];
    }
    const [, afterChars] = readLength(offset);
    const [byteLength, dataStart] = readLength(afterChars);
    return new TextDecoder().decode(bytes.subarray(dataStart, dataStart + byteLength));
  }

  function readUtf16String(offset) {
    const first = u16(offset);
    let pos = offset + 2;
    let length = first;
    if (first & 0x8000) {
      length = ((first & 0x7fff) << 16) | u16(pos);
      pos += 2;
    }
    return new TextDecoder('utf-16le').decode(bytes.subarray(pos, pos + length * 2));
  }

  let offset = u16(2);
  while (offset + 8 <= bytes.length) {
    const chunkType = u16(offset);
    const chunkHeader = u16(offset + 2);
    const chunkSize = u32(offset + 4);
    if (chunkSize <= 0) break;
    if (chunkType === 0x0001) {
      const stringCount = u32(offset + 8);
      poolFlags = u32(offset + 16);
      const stringsStart = u32(offset + 20);
      const isUtf8 = (poolFlags & 0x100) !== 0;
      strings = [];
      for (let i = 0; i < stringCount; i++) {
        const stringOffset = stringsStart + u32(offset + chunkHeader + i * 4);
        try {
          strings.push(isUtf8 ? readUtf8String(offset + stringOffset) : readUtf16String(offset + stringOffset));
        } catch (error) {
          strings.push('');
        }
      }
    } else if (chunkType === 0x0102) {
      const nameIndex = u32(offset + 20);
      const tag = (strings[nameIndex] || 'unknown').split('.').pop();
      const attrStart = u16(offset + 24);
      const attrCount = u16(offset + 28);
      const attrs = {};
      const attrOffset = offset + 16 + attrStart;
      for (let i = 0; i < attrCount; i++) {
        const base = attrOffset + i * 20;
        if (base + 20 > offset + chunkSize) break;
        const attrNameIndex = u32(base + 4);
        const rawValue = view.getInt32(base + 8, true);
        const dataType = view.getUint8(base + 15);
        const dataValue = u32(base + 16);
        let value;
        if (rawValue !== -1 && strings[rawValue] !== undefined) {
          value = strings[rawValue];
        } else if (dataType === 0x03) {
          value = strings[dataValue] || '';
        } else if (dataType === 0x01) {
          value = '@ref:0x' + dataValue.toString(16);
        } else if (dataType === 0x10) {
          value = String(view.getInt32(base + 16, true));
        } else if (dataType === 0x12) {
          value = dataValue !== 0 ? 'true' : 'false';
        } else if (dataType >= 0x1c && dataType <= 0x1f) {
          value = '#' + dataValue.toString(16).padStart(8, '0');
        } else if (dataType === 0x05) {
          value = decodeConvertedDimension(dataValue);
        } else if (dataType === 0x04) {
          value = String(view.getFloat32(base + 16, true));
        } else {
          value = String(dataValue);
        }
        attrs[strings[attrNameIndex] || ('attr' + i)] = value;
      }
      const element = { tag, attrs, children: [] };
      if (stack.length) stack[stack.length - 1].children.push(element);
      else if (!root) root = element;
      stack.push(element);
    } else if (chunkType === 0x0103) {
      stack.pop();
    }
    offset += chunkSize;
  }
  if (!root) throw new Error('Не нашел корневой элемент в бинарном XML');
  return root;
}

function parseDexStringsInBrowser(bytes) {
  if (bytes.length < 0x40) return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const stringCount = view.getUint32(0x38, true);
  const stringIdsOffset = view.getUint32(0x3c, true);
  const strings = [];
  const decoder = new TextDecoder();
  for (let i = 0; i < stringCount; i++) {
    try {
      let pos = view.getUint32(stringIdsOffset + i * 4, true);
      while (bytes[pos] & 0x80) pos++;
      pos++;
      let end = pos;
      while (end < bytes.length && bytes[end] !== 0) end++;
      strings.push(decoder.decode(bytes.subarray(pos, end)));
    } catch (error) {}
  }
  return strings;
}

function convertedWalkNodes(node, result = []) {
  result.push(node);
  node.children.forEach((child) => convertedWalkNodes(child, result));
  return result;
}

function convertedNodeTexts(node) {
  return convertedWalkNodes(node)
    .map((item) => item.attrs.text)
    .filter((text) => typeof text === 'string' && text && !text.startsWith('@'));
}

function convertedFindAll(node, tag, result = []) {
  if (node.tag === tag) result.push(node);
  node.children.forEach((child) => convertedFindAll(child, tag, result));
  return result;
}

function convertedBytesToBase64(bytes) {
  let binary = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function convertApkInBrowser(file, onProgress) {
  const buffer = await file.arrayBuffer();
  const entries = unzipApkEntries(buffer);
  let resources = new Map();
  const arscBytes = await readApkEntry(buffer, entries, 'resources.arsc');
  if (arscBytes) {
    try { resources = parseResourcesArsc(arscBytes); } catch (error) {}
  }
  onProgress(15, 'Читаю манифест...');
  const manifestBytes = await readApkEntry(buffer, entries, 'AndroidManifest.xml');
  if (!manifestBytes) throw new Error('В apk нет манифеста');
  const manifestRoot = parseAxmlBytes(manifestBytes);
  resolveConvertedRefs(manifestRoot, resources);
  const packageName = typeof manifestRoot.attrs.package === 'string' ? manifestRoot.attrs.package : '';
  const activities = convertedFindAll(manifestRoot, 'activity');
  const mainActivity = activities.find((activity) => {
    return convertedFindAll(manifestRoot, 'action').some((action) => action.attrs.name === 'android.intent.action.MAIN');
  }) || activities[0];
  const activityName = mainActivity && typeof mainActivity.attrs.name === 'string' ? mainActivity.attrs.name : '';

  const layoutNames = [...entries.keys()].filter((name) => /^res\/layout\/[^/]+\.xml$/.test(name));
  if (!layoutNames.length) throw new Error('В apk нет layout ресурсов');
  const layouts = {};
  let parsedCount = 0;
  for (const layoutEntryName of layoutNames) {
    try {
      const bytes = await readApkEntry(buffer, entries, layoutEntryName);
      const layoutTree = parseAxmlBytes(bytes);
      resolveConvertedRefs(layoutTree, resources);
      layouts[layoutEntryName.split('/').pop().replace(/\.xml$/, '')] = layoutTree;
    } catch (error) {}
    parsedCount++;
    onProgress(15 + Math.round(parsedCount / layoutNames.length * 50), 'Читаю экраны: ' + parsedCount + ' из ' + layoutNames.length);
  }

  const drawables = {};
  for (const drawableName of entries.keys()) {
    if (/^res\/drawable\/[^/]+\.xml$/.test(drawableName)) {
      try {
        const drawableBytes = await readApkEntry(buffer, entries, drawableName);
        const drawableTree = parseAxmlBytes(drawableBytes);
        resolveConvertedRefs(drawableTree, resources);
        const drawableInfo = convertedExtractDrawable(drawableTree);
        if (drawableInfo) drawables[drawableName.split('/').pop().replace(/\.xml$/, '')] = drawableInfo;
      } catch (error) {}
    }
  }

  const fonts = {};
  const assets = {};
  for (const entryName of entries.keys()) {
    const lowerName = entryName.toLowerCase();
    if (/^res\/font[^/]*\/.+\.(ttf|otf)$/.test(entryName)) {
      try {
        const fontBytes = await readApkEntry(buffer, entries, entryName);
        if (!fontBytes) continue;
        const stem = entryName.split('/').pop().replace(/\.(ttf|otf)$/i, '');
        const isOtf = lowerName.endsWith('.otf');
        const mime = isOtf ? 'font/otf' : 'font/ttf';
        fonts[stem] = { mime, format: isOtf ? 'opentype' : 'truetype', src: 'data:' + mime + ';base64,' + convertedBytesToBase64(fontBytes) };
      } catch (error) {}
    } else if (/^res\/drawable[^/]*\/.+\.(png|jpg|jpeg|webp|gif)$/.test(entryName)) {
      try {
        const imageBytes = await readApkEntry(buffer, entries, entryName);
        if (!imageBytes) continue;
        const stem = entryName.split('/').pop().replace(/\.[^.]+$/, '');
        const ext = lowerName.split('.').pop();
        const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/' + ext;
        drawables[stem] = { kind: 'image', src: 'data:' + mime + ';base64,' + convertedBytesToBase64(imageBytes) };
      } catch (error) {}
    } else if (entryName.startsWith('assets/') && !entryName.endsWith('/')) {
      try {
        const assetBytes = await readApkEntry(buffer, entries, entryName);
        if (!assetBytes) continue;
        const assetName = entryName.slice('assets/'.length);
        if (/\.(png|jpg|jpeg|webp|gif|svg)$/i.test(assetName) && assetBytes.length <= 2 * 1024 * 1024) {
          const ext = assetName.split('.').pop().toLowerCase();
          const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/' + ext;
          assets[assetName] = { kind: 'image', src: 'data:' + mime + ';base64,' + convertedBytesToBase64(assetBytes) };
        } else if (/\.(txt|json|md|html)$/i.test(assetName) && assetBytes.length <= 256 * 1024) {
          assets[assetName] = { kind: 'text', text: new TextDecoder().decode(assetBytes) };
        }
      } catch (error) {}
    }
  }

  onProgress(75, 'Ищу логику в dex...');
  let dexStrings = [];
  const dexBytesList = [];
  for (const name of entries.keys()) {
    if (/^classes\d*\.dex$/.test(name.split('/').pop())) {
      const bytes = await readApkEntry(buffer, entries, name);
      if (bytes) {
        dexBytesList.push(bytes);
        dexStrings = dexStrings.concat(parseDexStringsInBrowser(bytes));
      }
    }
  }

  let layoutName = null;
  let layoutMatchedActivity = false;
  if (activityName) {
    const snake = activityName.split('.').pop().replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
    for (const candidate of ['activity_' + snake, snake, 'main', 'activity_main']) {
      if (layouts[candidate]) {
        layoutName = candidate;
        layoutMatchedActivity = true;
        break;
      }
    }
  }
  if (!layoutName) {
    let bestScore = -1;
    for (const [name, tree] of Object.entries(layouts)) {
      if (/^(abc_|mtrl_|m3_|material_|design_|notification_|select_dialog|alert_dialog|custom_dialog|tooltip)/.test(name)) continue;
      const score = convertedWalkNodes(tree).length;
      if (score > bestScore) {
        bestScore = score;
        layoutName = name;
      }
    }
  }

  let finalTree = layouts[layoutName];
  const composeTree = buildComposeTreeV2(dexBytesList, resources) || buildComposeHeuristicTree(dexBytesList, resources);
  const layoutHasWebView = finalTree && convertedWalkNodes(finalTree).some((node) => node.tag === 'WebView');
  const layoutLooksLibrary = layoutName && /^(abc_|mtrl_|m3_|material_|design_|notification_|select_dialog|alert_dialog|custom_dialog|tooltip)/.test(layoutName);
  if (composeTree && (!finalTree || layoutHasWebView || layoutLooksLibrary || !layoutMatchedActivity)) finalTree = composeTree;
  const tree = finalTree;
  const dexHandlers = extractDexHandlers(dexBytesList, tree, resources);
  const texts = convertedNodeTexts(tree);
  const digitLabels = new Set(texts.filter((text) => /^[0-9]$/.test(text.trim())));
  const dexHasCalc = dexStrings.some((value) => value.startsWith('L') && value.toLowerCase().includes('calc'));
  const isCalculator = (packageName + activityName).toLowerCase().includes('calc') || dexHasCalc ||
    (digitLabels.size >= 4 && texts.includes('='));

  const application = convertedFindAll(manifestRoot, 'application')[0];
  let appName = '';
  if (application && typeof application.attrs.label === 'string' && !application.attrs.label.startsWith('@')) {
    appName = application.attrs.label;
  }
  if (!appName && packageName) {
    appName = packageName.split('.').pop().replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
  }
  if (!appName) appName = file.name.replace(/\.apk$/i, '');

  const appId = packageName ? packageName.replace(/[^A-Za-z0-9_]/g, '_') : 'converted_app';
  onProgress(95, 'Собираю приложение...');
  return {
    id: appId,
    name: appName,
    icon: isCalculator ? 'calculate' : 'apps',
    calculator: isCalculator,
    tree: finalTree,
    drawables,
    fonts,
    assets,
    handlers: dexHandlers,
    packageName,
    layout: layoutName,
  };
}

function convertedExtractDrawable(tree) {
  if (!tree) return null;
  if (tree.tag === 'ripple' || tree.tag === 'selector') {
    const items = tree.children.filter((child) => child.tag === 'item');
    const preferred = items.find((child) => child.attrs.state_pressed === 'false') || items[0];
    if (!preferred) return null;
    const shapeChild = preferred.children.find((child) => child.tag === 'shape');
    return shapeChild ? convertedExtractDrawable(shapeChild) : null;
  }
  if (tree.tag === 'layer-list') {
    const items = tree.children.filter((child) => child.tag === 'item');
    const last = items[items.length - 1];
    const shapeChild = last ? last.children.find((child) => child.tag === 'shape') : null;
    return shapeChild ? convertedExtractDrawable(shapeChild) : null;
  }
  if (tree.tag === 'inset') {
    const shapeChild = tree.children.find((child) => child.tag === 'shape');
    return shapeChild ? convertedExtractDrawable(shapeChild) : null;
  }
  if (tree.tag !== 'shape') return null;
  const byTag = {};
  tree.children.forEach((child) => {
    if (!byTag[child.tag]) byTag[child.tag] = child.attrs;
  });
  const radius = byTag.corners ? byTag.corners.radius : null;
  if (byTag.gradient) {
    return {
      kind: 'gradient',
      gradientType: byTag.gradient.type || 'linear',
      angle: byTag.gradient.angle || '0',
      start: byTag.gradient.startColor || '',
      end: byTag.gradient.endColor || '',
      radius,
    };
  }
  if (byTag.solid) {
    return {
      kind: 'solid',
      color: byTag.solid.color || '',
      radius,
      stroke: byTag.stroke ? byTag.stroke.color : null,
      strokeWidth: byTag.stroke ? byTag.stroke.width : null,
    };
  }
  return null;
}

function convertedDimensionCss(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed === '-1') return '100%';
  if (trimmed === '-2') return 'auto';
  if (/^0(dp|sp|px)?$/.test(trimmed)) return 'auto';
  if (trimmed === 'match_parent') return '100%';
  if (trimmed === 'wrap_content') return 'auto';
  const match = trimmed.match(/^(-?[\d.]+)(dp|sp)$/);
  if (match) return Math.round(parseFloat(match[1])) + 'px';
  if (/^-?[\d.]+$/.test(trimmed)) return Math.round(parseFloat(trimmed)) + 'px';
  return null;
}

function convertedColorCss(value) {
  if (typeof value !== 'string' || !value.startsWith('#')) return null;
  const digits = value.slice(1);
  if (digits.length === 8 && digits.slice(0, 2).toLowerCase() === 'ff') return '#' + digits.slice(2);
  if (digits.length === 8) {
    const alpha = (parseInt(digits.slice(0, 2), 16) / 255).toFixed(2);
    const red = parseInt(digits.slice(2, 4), 16);
    const green = parseInt(digits.slice(4, 6), 16);
    const blue = parseInt(digits.slice(6, 8), 16);
    return `rgb(${red} ${green} ${blue} / ${alpha})`;
  }
  return value;
}

function convertedColorAlpha(value) {
  if (typeof value !== 'string' || !value.startsWith('#')) return 1;
  const digits = value.slice(1);
  if (digits.length === 8) return parseInt(digits.slice(0, 2), 16) / 255;
  return 1;
}

function convertedStyle(node, parentTag, drawables) {
  const attrs = node.attrs;
  const styles = [];
  const width = convertedDimensionCss(attrs.layout_width);
  if (width) styles.push('width:' + width);
  const height = convertedDimensionCss(attrs.layout_height);
  if (height) styles.push('height:' + height);
  const padding = convertedDimensionCss(attrs.padding);
  if (padding) styles.push('padding:' + padding);
  ['Left', 'Top', 'Right', 'Bottom'].forEach((side) => {
    const sidePadding = convertedDimensionCss(attrs['padding' + side]);
    if (sidePadding) styles.push('padding-' + side.toLowerCase() + ':' + sidePadding);
    const sideMargin = convertedDimensionCss(attrs['margin' + side]);
    if (sideMargin) styles.push('margin-' + side.toLowerCase() + ':' + sideMargin);
  });
  const margin = convertedDimensionCss(attrs.margin);
  if (margin) styles.push('margin:' + margin);
  if (typeof attrs.textSize === 'string') {
    const sizeMatch = attrs.textSize.trim().match(/^([\d.]+)sp$/);
    if (sizeMatch) styles.push('font-size:' + Math.round(parseFloat(sizeMatch[1])) + 'px');
  }
  const textColor = convertedColorCss(attrs.textColor);
  if (textColor) styles.push('color:' + textColor);
  const backgroundRaw = attrs.background;
  let needsBlur = false;
  if (typeof backgroundRaw === 'string' && backgroundRaw.startsWith('@drawable/')) {
    const drawable = drawables ? drawables[backgroundRaw.split('/').pop()] : null;
    if (drawable) {
      if (drawable.kind === 'gradient') {
        const start = convertedColorCss(drawable.start);
        const end = convertedColorCss(drawable.end);
        if (start && end) {
          let gradientCss;
          if (drawable.gradientType === 'radial') {
            gradientCss = 'radial-gradient(circle,' + start + ',' + end + ')';
          } else if (drawable.gradientType === 'sweep') {
            gradientCss = 'conic-gradient(from ' + (parseFloat(drawable.angle || '0')) + 'deg,' + start + ',' + end + ',' + start + ')';
          } else {
            const cssAngle = (90 - parseFloat(drawable.angle || '0')) % 360;
            gradientCss = 'linear-gradient(' + cssAngle + 'deg,' + start + ',' + end + ')';
          }
          styles.push('background:' + gradientCss);
          if (convertedColorAlpha(drawable.start) < 0.85 || convertedColorAlpha(drawable.end) < 0.85) needsBlur = true;
        }
      } else if (drawable.kind === 'solid') {
        const solidColor = convertedColorCss(drawable.color);
        if (solidColor) styles.push('background:' + solidColor);
        if (convertedColorAlpha(drawable.color) < 0.85) needsBlur = true;
        const strokeColor = convertedColorCss(drawable.stroke);
        if (strokeColor) {
          styles.push('border:' + (convertedDimensionCss(drawable.strokeWidth) || '1px') + ' solid ' + strokeColor);
        }
      }
      const radius = convertedDimensionCss(drawable.radius);
      if (radius) styles.push('border-radius:' + radius);
    }
  } else {
    const background = convertedColorCss(backgroundRaw);
    if (background) styles.push('background:' + background);
    if (convertedColorAlpha(backgroundRaw) < 0.85) needsBlur = true;
  }
  if (needsBlur || attrs.blurRadius || attrs.backgroundBlur) {
    styles.push('backdrop-filter:blur(14px) saturate(1.4)', '-webkit-backdrop-filter:blur(14px) saturate(1.4)');
  }
  if (typeof attrs.fontFamily === 'string' && attrs.fontFamily.startsWith('@font/')) {
    const fontName = attrs.fontFamily.split('/').pop().replace(/[^A-Za-z0-9_-]/g, '_');
    styles.push(`font-family:'converted-font-${fontName}'`);
  }
  if (typeof attrs.textStyle === 'string') {
    if (attrs.textStyle.includes('bold')) styles.push('font-weight:700');
    if (attrs.textStyle.includes('italic')) styles.push('font-style:italic');
  }
  if (typeof attrs.gravity === 'string' && attrs.gravity.includes('center')) styles.push('text-align:center');
  if (parentTag === 'LinearLayout' && attrs.layout_weight != null) {
    const weight = parseFloat(attrs.layout_weight);
    if (!Number.isNaN(weight)) styles.push('flex:' + weight + ' 1 0px');
  }
  if (attrs.visibility === 'gone') styles.push('display:none');
  return styles.join(';');
}

function convertedAssignRefs(root) {
  const used = new Set();
  let counter = 0;
  function visit(node) {
    let ref = null;
    const rawId = node.attrs.id;
    if (typeof rawId === 'string' && rawId) {
      let pure = rawId.includes('/') ? rawId.split('/').pop() : rawId;
      if (pure.startsWith('@ref:')) pure = 'view_' + pure.split('0x').pop().replace(/^0+/, '');
      pure = pure.replace(/[^A-Za-z0-9_]/g, '_');
      if (pure) {
        ref = pure;
        let suffix = 2;
        while (used.has(ref)) {
          ref = pure + '_' + suffix;
          suffix++;
        }
      }
    }
    if (!ref) {
      counter++;
      ref = 'view_' + counter;
    }
    used.add(ref);
    node._ref = ref;
    node.children.forEach(visit);
  }
  visit(root);
}

function convertedFindDisplay(root) {
  const nodes = convertedWalkNodes(root);
  for (const node of nodes) {
    if ((node.tag === 'TextView' || node.tag === 'EditText') && /display|result|screen|output|value/i.test(node._ref || '')) {
      return node._ref;
    }
  }
  for (const node of nodes) {
    if (node.tag === 'TextView' && String(node.attrs.text || '').trim() === '0') return node._ref;
  }
  const firstText = nodes.find((node) => node.tag === 'TextView');
  return firstText ? firstText._ref : '';
}

const CONVERTED_WIDGETS = {
  LinearLayout: ['div', 'converted-layout-vertical'],
  FrameLayout: ['div', 'converted-layout'],
  ConstraintLayout: ['div', 'converted-layout'],
  RelativeLayout: ['div', 'converted-layout'],
  TableLayout: ['div', 'converted-layout'],
  GridLayout: ['div', 'converted-layout'],
  ScrollView: ['div', 'converted-scroll'],
  HorizontalScrollView: ['div', 'converted-scroll'],
  TextView: ['div', 'converted-text'],
  Button: ['button', 'btn converted-button'],
  EditText: ['input', 'text-field converted-input'],
  ImageView: ['div', 'converted-image'],
  ImageButton: ['button', 'converted-image-button'],
  Switch: ['label', 'converted-toggle-row'],
  CheckBox: ['label', 'converted-toggle-row'],
  ToggleButton: ['label', 'converted-toggle-row'],
  SeekBar: ['input', 'slider converted-range'],
  ProgressBar: ['div', 'converted-progress'],
  RecyclerView: ['div', 'converted-list'],
  ListView: ['div', 'converted-list'],
  Toolbar: ['div', 'converted-toolbar'],
  WebView: ['div', 'converted-webview'],
  Spinner: ['button', 'btn converted-button converted-spinner'],
  RadioGroup: ['div', 'converted-layout'],
  RadioButton: ['label', 'converted-toggle-row'],
};

const CONVERTED_CSS = [
  '.converted-screen{display:flex;flex-direction:column;gap:12px;height:100%}',
  '.converted-layout-vertical{display:flex;flex-direction:column;gap:8px}',
  '.converted-layout-horizontal{display:flex;flex-direction:row;gap:8px;align-items:center}',
  '.converted-layout{display:flex;flex-direction:column;gap:8px}',
  '.converted-text{min-width:0}',
  '.converted-button{min-height:44px}',
  '.converted-input{width:100%}',
  '.converted-image{display:grid;place-items:center;width:56px;height:56px;border-radius:16px;background:var(--con2);color:var(--pri)}',
  '.converted-image-button{width:44px;height:44px;display:grid;place-items:center;padding:0}',
  '.converted-list{display:flex;flex-direction:column;gap:8px;overflow-y:auto}',
  '.converted-scroll{overflow-y:auto}',
  '.converted-toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 4px}',
  '.converted-range{width:100%;accent-color:var(--pri)}',
  '.converted-progress{height:8px;border-radius:999px;background:color-mix(in srgb, var(--on) 18%, transparent);overflow:hidden}',
  '.converted-progress-fill{height:100%;border-radius:inherit;background:var(--pri)}',
  '.converted-toolbar{display:flex;align-items:center;gap:10px;min-height:48px;font-weight:700}',
  '.converted-webview{display:grid;place-items:center;min-height:160px;border-radius:20px;background:var(--con2);opacity:0.8}',
  '.converted-box{display:flex;flex-direction:column;gap:8px}',
  '.converted-image-img{width:100%;height:auto;object-fit:cover;border-radius:16px;display:block}',
].join('\n');

const CONVERTED_CALC_LABELS = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', ',', '+', '-', '\u2212', '*', '\u00d7', '/', '\u00f7', '=', 'AC', 'C', '%', '\u232b', '\u2190', '+/-', '\u00b1']);

function parseDexStructure(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);
  const strings = parseDexStringsInBrowser(bytes);
  const types = [];
  const typeCount = u32(64);
  const typeOffset = u32(68);
  for (let i = 0; i < typeCount; i++) types.push(strings[u32(typeOffset + i * 4)] || '');
  const fields = [];
  const fieldCount = u32(80);
  const fieldOffset = u32(84);
  for (let i = 0; i < fieldCount; i++) {
    const base = fieldOffset + i * 8;
    fields.push({ className: types[u16(base)] || '', type: types[u16(base + 2)] || '', name: strings[u32(base + 4)] || '' });
  }
  const protos = [];
  const protoCount = u32(72);
  const protoOffset = u32(76);
  for (let i = 0; i < protoCount; i++) {
    const base = protoOffset + i * 12;
    const paramsOffset = u32(base + 8);
    const params = [];
    if (paramsOffset) {
      const paramCount = u32(paramsOffset);
      for (let k = 0; k < paramCount; k++) {
        const typeIdx = u16(paramsOffset + 4 + k * 2);
        params.push(types[typeIdx] || '');
      }
    }
    protos.push(params);
  }
  const methods = [];
  const methodCount = u32(88);
  const methodOffset = u32(92);
  for (let i = 0; i < methodCount; i++) {
    const base = methodOffset + i * 8;
    methods.push({ className: types[u16(base)] || '', name: strings[u32(base + 4)] || '', params: protos[u16(base + 2)] || [] });
  }
  const classes = [];
  const classCount = u32(96);
  const classOffset = u32(100);
  for (let ci = 0; ci < classCount; ci++) {
    const base = classOffset + ci * 32;
    const classIdx = u32(base);
    const interfacesOffset = u32(base + 12);
    const classDataOffset = u32(base + 24);
    const interfaces = [];
    if (interfacesOffset) {
      const interfaceCount = u32(interfacesOffset);
      for (let k = 0; k < interfaceCount; k++) interfaces.push(types[u16(interfacesOffset + 4 + k * 2)] || '');
    }
    const classMethods = [];
    const classFields = [];
    if (classDataOffset) {
      let pos = classDataOffset;
      function readUleb() {
        let result = 0;
        let shift = 0;
        while (true) {
          const byte = bytes[pos];
          pos++;
          result |= (byte & 0x7f) << shift;
          if (!(byte & 0x80)) break;
          shift += 7;
        }
        return result;
      }
      const staticFields = readUleb();
      const instanceFields = readUleb();
      const directMethods = readUleb();
      const virtualMethods = readUleb();
      let staticFieldIdx = 0;
      for (let f = 0; f < staticFields; f++) {
        staticFieldIdx += readUleb();
        readUleb();
      }
      let fieldIdx = 0;
      for (let f = 0; f < instanceFields; f++) {
        fieldIdx += readUleb();
        readUleb();
        classFields.push(fields[fieldIdx] ? { name: fields[fieldIdx].name, type: fields[fieldIdx].type } : { name: '', type: '' });
      }
      let methodIdx = 0;
      for (let m = 0; m < directMethods; m++) {
        methodIdx += readUleb();
        readUleb();
        const codeOff = readUleb();
        const info = methods[methodIdx];
        classMethods.push({ name: info ? info.name : '', className: info ? info.className : '', codeOff, params: info ? (info.params || []) : [] });
      }
      methodIdx = 0;
      for (let m = 0; m < virtualMethods; m++) {
        methodIdx += readUleb();
        readUleb();
        const codeOff = readUleb();
        const info = methods[methodIdx];
        classMethods.push({ name: info ? info.name : '', className: info ? info.className : '', codeOff, params: info ? (info.params || []) : [] });
      }
    }
    classes.push({ type: types[classIdx] || '', interfaces, methods: classMethods, fields: classFields });
  }
  return { strings, types, fields, methods, classes };
}

function findDexMethod(dex, className, methodName) {
  for (const cls of dex.classes) {
    if (cls.type !== className) continue;
    const found = cls.methods.find((method) => method.name === methodName && method.codeOff);
    if (found) return found;
  }
  return null;
}

function analyzeDexMethod(bytes, dex, codeOff, resIdToRef, captures, initialArgs = null, depth = 0) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, true);
  const u32 = (offset) => view.getUint32(offset, true);
  const regsSize = u16(codeOff);
  const insnsSize = u32(codeOff + 12);
  const insnsAt = codeOff + 16;
  let regs = new Array(regsSize).fill(null);
  if (initialArgs && initialArgs.length) {
    const paramsStart = Math.max(0, regsSize - initialArgs.length);
    initialArgs.forEach((arg, index) => {
      regs[paramsStart + index] = arg ? { ...arg, parts: arg.parts ? [...arg.parts] : undefined, captureArgs: arg.captureArgs ? [...arg.captureArgs] : undefined } : arg;
    });
  }
  const statements = [];
  const listeners = [];
  const usedFields = new Set();
  const usedArrays = new Set();
  let pending = null;
  let returnAbstract = null;
  let unsupported = false;

  function exprJs(abs) {
    if (!abs) return "''";
    if (abs.t === 'string') return JSON.stringify(abs.v);
    if (abs.t === 'int') return String(abs.v);
    if (abs.t === 'field') {
      usedFields.add(abs.name);
      return `fields[${JSON.stringify(abs.name)}]`;
    }
    if (abs.t === 'fieldPlus') {
      usedFields.add(abs.name);
      return `(fields[${JSON.stringify(abs.name)}] + ${abs.delta})`;
    }
    if (abs.t === 'arrayElem') {
      usedArrays.add(abs.name);
      return `fields[${JSON.stringify(abs.name)}][${abs.index}]`;
    }
    if (abs.t === 'textOf') {
      const ref = resIdToRef(abs.resId);
      if (!ref) return "''";
      const viewExpr = `views[${JSON.stringify(ref)}]`;
      return `(${viewExpr}.value ?? ${viewExpr}.textContent ?? '')`;
    }
    if (abs.t === 'builder') {
      if (!abs.parts.length) return "''";
      return abs.parts.map(exprJs).join(' + ');
    }
    if (abs.t === 'expr') return abs.js;
    return "''";
  }

  function combine(a, b, symbol) {
    if (a && b && a.t === 'int' && b.t === 'int') {
      if (symbol === '+') return { t: 'int', v: a.v + b.v };
      if (symbol === '-') return { t: 'int', v: a.v - b.v };
      if (symbol === '*') return { t: 'int', v: a.v * b.v };
      if (symbol === '/') return { t: 'int', v: b.v === 0 ? 0 : Math.trunc(a.v / b.v) };
      if (symbol === '%') return { t: 'int', v: b.v === 0 ? 0 : a.v % b.v };
      if (symbol === '&') return { t: 'int', v: a.v & b.v };
      if (symbol === '|') return { t: 'int', v: a.v | b.v };
      if (symbol === '^') return { t: 'int', v: a.v ^ b.v };
    }
    if (symbol === '+' && a && b) {
      if (a.t === 'field' && b.t === 'int') return { t: 'fieldPlus', name: a.name, delta: b.v };
      if (b.t === 'field' && a.t === 'int') return { t: 'fieldPlus', name: b.name, delta: a.v };
    }
    return { t: 'expr', js: `(${exprJs(a)} ${symbol} ${exprJs(b)})` };
  }

  function handleInvoke(method, args) {
    const methodName = method ? method.name : '';
    const className = method ? method.className : '';
    if (methodName === 'findViewById' && args[1] && args[1].t === 'int') {
      pending = { t: 'view', resId: args[1].v };
      return;
    }
    if (methodName === '<init>' && className.includes('StringBuilder')) {
      const target = args[0];
      if (target && target.t === 'object') {
        target.t = 'builder';
        target.parts = target.parts || [];
        if (args[1]) target.parts.push(args[1]);
        pending = target;
      }
      return;
    }
    if (methodName === 'append' && args[0] && args[0].t === 'builder') {
      args[0].parts.push(args[1]);
      pending = args[0];
      return;
    }
    if (methodName === 'toString' && args[0] && args[0].t === 'builder') {
      pending = { t: 'expr', js: exprJs(args[0]) };
      return;
    }
    if (methodName === 'setText' && args[0] && args[0].t === 'view') {
      const ref = resIdToRef(args[0].resId);
      if (ref) statements.push(`views[${JSON.stringify(ref)}].textContent = ${exprJs(args[1])};`);
      else unsupported = true;
      pending = null;
      return;
    }
    if (methodName === 'makeText' && className.includes('Toast')) {
      statements.push(`ui.toast(${exprJs(args[1])});`);
      pending = { t: 'object', type: 'android/widget/Toast' };
      return;
    }
    if (methodName === 'show') {
      pending = null;
      return;
    }
    if (methodName === 'getText' && args[0] && args[0].t === 'view') {
      pending = { t: 'textOf', resId: args[0].resId };
      return;
    }
    if (methodName === 'equals') {
      pending = { t: 'expr', js: `(${exprJs(args[0])} === ${exprJs(args[1])})` };
      return;
    }
    if (methodName === 'startActivity') {
      const intent = args[1];
      let targetName = 'другое окно';
      const classArg = intent && intent.captureArgs ? intent.captureArgs[1] : null;
      if (classArg && classArg.type) {
        targetName = classArg.type.split('/').pop().replace(/;$/, '');
      }
      statements.push(`ui.toast('Переход: ' + ${JSON.stringify(targetName)});`);
      pending = null;
      return;
    }
    if (methodName === '<init>' && args[0] && args[0].t === 'object') {
      args[0].captureArgs = args.slice(1);
      pending = args[0];
      return;
    }
    if (methodName === 'setOnClickListener') {
      const receiver = args[0];
      const listener = args[1];
      if (receiver && receiver.t === 'view' && listener && listener.t === 'object') {
        listeners.push({ resId: receiver.resId, type: listener.type, captureArgs: listener.captureArgs || [] });
      }
      pending = null;
      return;
    }
    if (methodName === 'toString') {
      pending = { t: 'expr', js: `String(${exprJs(args[0])})` };
      return;
    }
    if (methodName === 'valueOf') {
      pending = { t: 'expr', js: `String(${exprJs(args[0])})` };
      return;
    }
    if (depth < 2 && methodName !== 'onCreate' && methodName !== 'onCreateView' && methodName !== 'onViewCreated') {
      const targetMethod = findDexMethod(dex, className, methodName);
      if (targetMethod && targetMethod.codeOff) {
        const analyzedTarget = analyzeDexMethod(bytes, dex, targetMethod.codeOff, resIdToRef, captures, args, depth + 1);
        if (!analyzedTarget.unsupported) {
          analyzedTarget.statements.forEach((line) => statements.push(line));
          analyzedTarget.usedFields.forEach((name) => usedFields.add(name));
          analyzedTarget.usedArrays.forEach((name) => usedArrays.add(name));
          let returned = analyzedTarget.returnAbstract;
          if (returned && returned.t === 'fieldPlus') returned = { t: 'field', name: returned.name };
          pending = returned || { t: 'unknown' };
          return;
        }
      }
    }
    pending = { t: 'unknown' };
  }

  function cloneRegs(source) {
    return source.map((reg) => {
      if (!reg) return reg;
      const copy = { ...reg };
      if (reg.parts) copy.parts = [...reg.parts];
      if (reg.captureArgs) copy.captureArgs = [...reg.captureArgs];
      return copy;
    });
  }

  function instructionLengthAt(atPc) {
    const codeUnit = u16(insnsAt + atPc * 2);
    const opcode = codeUnit & 0xff;
    if ((opcode >= 0x6e && opcode <= 0x72) || (opcode >= 0x74 && opcode <= 0x78) || opcode === 0xba || opcode === 0xfa || opcode === 0xfc) return 3;
    if (opcode === 0x14 || opcode === 0x17 || opcode === 0x18 || opcode === 0x24 || opcode === 0x25 || opcode === 0x2a) return 3;
    if (opcode === 0x13 || opcode === 0x15 || opcode === 0x16 || opcode === 0x1a || opcode === 0x1b || opcode === 0x1c ||
        opcode === 0x1f || opcode === 0x22 || opcode === 0x23 || opcode === 0x29 ||
        (opcode >= 0x32 && opcode <= 0x3d) || (opcode >= 0x44 && opcode <= 0x51) ||
        (opcode >= 0x52 && opcode <= 0x5f) || (opcode >= 0x60 && opcode <= 0x6a) ||
        (opcode >= 0xd8 && opcode <= 0xdf) || opcode === 0x02 || opcode === 0x03) return 2;
    return 1;
  }

  function branchConditionJs(branchOp, aAbs, bAbs) {
    const aJs = exprJs(aAbs);
    if (branchOp === 0x32) return `${aJs} !== ${exprJs(bAbs)}`;
    if (branchOp === 0x33) return `${aJs} === ${exprJs(bAbs)}`;
    if (branchOp === 0x34) return `${aJs} >= ${exprJs(bAbs)}`;
    if (branchOp === 0x35) return `${aJs} < ${exprJs(bAbs)}`;
    if (branchOp === 0x36) return `${aJs} <= ${exprJs(bAbs)}`;
    if (branchOp === 0x37) return `${aJs} > ${exprJs(bAbs)}`;
    if (branchOp === 0x38) return aAbs && aAbs.t === 'expr' ? `(${aAbs.js})` : `${aJs} !== 0`;
    if (branchOp === 0x39) return aAbs && aAbs.t === 'expr' ? `!(${aAbs.js})` : `${aJs} === 0`;
    if (branchOp === 0x3a) return `${aJs} >= 0`;
    if (branchOp === 0x3b) return `${aJs} < 0`;
    if (branchOp === 0x3c) return `${aJs} <= 0`;
    if (branchOp === 0x3d) return `${aJs} > 0`;
    return 'false';
  }

  const blockStack = [];
  let pc = 0;
  while (pc < insnsSize && !unsupported) {
    const unit = u16(insnsAt + pc * 2);
    const op = unit & 0xff;
    const aa = (unit >> 8) & 0xff;
    while (blockStack.length && pc === blockStack[blockStack.length - 1].endTarget) {
      const finishedBlock = blockStack.pop();
      statements.push('}');
      if (finishedBlock.phase === 'thenNoElse') regs = cloneRegs(finishedBlock.snapshot);
    }
    if (op >= 0x32 && op <= 0x3d) {
      const isZeroBranch = op >= 0x38;
      const targetOffset = view.getInt16(insnsAt + (pc + 1) * 2, true);
      const targetPc = pc + targetOffset;
      if (targetPc <= pc) {
        unsupported = true;
        break;
      }
      const condJs = branchConditionJs(op, regs[aa], isZeroBranch ? null : regs[(unit >> 12) & 0xf]);
      let gotoInfo = null;
      let scanPc = pc + 2;
      while (scanPc < targetPc) {
        const scanUnit = u16(insnsAt + scanPc * 2);
        const scanOp = scanUnit & 0xff;
        const scanLen = instructionLengthAt(scanPc);
        if (scanLen <= 0) break;
        if (scanOp === 0x28 || scanOp === 0x29 || scanOp === 0x2a) {
          let gotoOffset = 0;
          if (scanOp === 0x28) {
            gotoOffset = (scanUnit >> 8) & 0xff;
            if (gotoOffset & 0x80) gotoOffset -= 256;
          } else if (scanOp === 0x29) {
            gotoOffset = view.getInt16(insnsAt + (scanPc + 1) * 2, true);
          } else {
            gotoOffset = view.getInt32(insnsAt + (scanPc + 1) * 2, true);
          }
          const gotoTarget = scanPc + gotoOffset;
          if (gotoTarget >= targetPc) {
            gotoInfo = { gotoPc: scanPc, gotoTarget };
            break;
          }
        }
        scanPc += scanLen;
      }
      if (gotoInfo) {
        statements.push(`if (${condJs}) {`);
        blockStack.push({ phase: 'then', endTarget: gotoInfo.gotoTarget, gotoPc: gotoInfo.gotoPc, elseTarget: targetPc, snapshot: cloneRegs(regs), condPc: pc, stmtIndex: statements.length - 1 });
      } else {
        statements.push(`if (${condJs}) {`);
        blockStack.push({ phase: 'thenNoElse', endTarget: targetPc, snapshot: cloneRegs(regs), condPc: pc, stmtIndex: statements.length - 1 });
      }
      pc += 2;
      continue;
    }
    if (op === 0x28 || op === 0x29 || op === 0x2a) {
      let gotoOffset = 0;
      if (op === 0x28) {
        gotoOffset = aa;
        if (gotoOffset & 0x80) gotoOffset -= 256;
      } else if (op === 0x29) {
        gotoOffset = view.getInt16(insnsAt + (pc + 1) * 2, true);
      } else {
        gotoOffset = view.getInt32(insnsAt + (pc + 1) * 2, true);
      }
      const gotoTarget = pc + gotoOffset;
      const topBlock = blockStack[blockStack.length - 1];
      if (topBlock && topBlock.phase === 'thenNoElse' && topBlock.condPc === gotoTarget) {
        statements[topBlock.stmtIndex] = statements[topBlock.stmtIndex].replace('if (', 'while (');
        blockStack.pop();
        pc = topBlock.endTarget;
        continue;
      }
      if (topBlock && topBlock.phase === 'then' && pc === topBlock.gotoPc) {
        statements.push('} else {');
        regs = cloneRegs(topBlock.snapshot);
        topBlock.phase = 'else';
        pc = topBlock.elseTarget;
        continue;
      }
      if (gotoTarget > pc) {
        pc = gotoTarget;
        continue;
      }
      unsupported = true;
      break;
    }
    if (op === 0x00) {
      pc += 1;
    } else if (op === 0x12) {
      let lit = (unit >> 12) & 0xf;
      if (lit & 8) lit -= 16;
      regs[(unit >> 8) & 0xf] = { t: 'int', v: lit };
      pc += 1;
    } else if (op === 0x13) {
      regs[aa] = { t: 'int', v: view.getInt16(insnsAt + (pc + 1) * 2, true) };
      pc += 2;
    } else if (op === 0x14) {
      regs[aa] = { t: 'int', v: view.getInt32(insnsAt + (pc + 1) * 2, true) };
      pc += 3;
    } else if (op === 0x15) {
      regs[aa] = { t: 'int', v: u16(insnsAt + (pc + 1) * 2) << 16 };
      pc += 2;
    } else if (op === 0x1a) {
      regs[aa] = { t: 'string', v: dex.strings[u16(insnsAt + (pc + 1) * 2)] || '' };
      pc += 2;
    } else if (op === 0x1c || op === 0x1f) {
      if (op === 0x1c) {
        const classTypeIdx = u16(insnsAt + (pc + 1) * 2);
        regs[aa] = { t: 'object', type: dex.types[classTypeIdx] || '' };
      }
      pc += 2;
    } else if (op === 0x22) {
      regs[aa] = { t: 'object', type: dex.types[u16(insnsAt + (pc + 1) * 2)] || '' };
      pc += 2;
    } else if (op === 0x01 || op === 0x04 || op === 0x07) {
      regs[(unit >> 8) & 0xf] = regs[(unit >> 12) & 0xf];
      pc += 1;
    } else if (op === 0x02 || op === 0x05 || op === 0x08) {
      regs[aa] = regs[u16(insnsAt + (pc + 1) * 2) & 0xff];
      pc += 2;
    } else if (op === 0x03 || op === 0x06 || op === 0x09) {
      regs[aa] = regs[u16(insnsAt + (pc + 1) * 2)];
      pc += 2;
    } else if (op === 0x0a || op === 0x0b || op === 0x0c) {
      regs[aa] = pending;
      pc += 1;
    } else if (op === 0x0e) {
      break;
    } else if (op === 0x0f || op === 0x11) {
      returnAbstract = regs[aa];
      break;
    } else if (op === 0x10) {
      returnAbstract = { t: 'unknown' };
      break;
    } else if (op >= 0x52 && op <= 0x58) {
      const dest = (unit >> 8) & 0xf;
      const field = dex.fields[u16(insnsAt + (pc + 1) * 2)];
      if (field && captures && captures[field.name] != null) {
        regs[dest] = { t: 'view', resId: captures[field.name] };
      } else if (op === 0x54 && field && field.type.startsWith('[')) {
        regs[dest] = { t: 'array', name: field.name };
      } else {
        regs[dest] = field ? { t: 'field', name: field.name } : { t: 'unknown' };
      }
      pc += 2;
    } else if (op >= 0x59 && op <= 0x5f) {
      const valueReg = (unit >> 8) & 0xf;
      const field = dex.fields[u16(insnsAt + (pc + 1) * 2)];
      if (field) {
        usedFields.add(field.name);
        statements.push(`fields[${JSON.stringify(field.name)}] = ${exprJs(regs[valueReg])};`);
      }
      pc += 2;
    } else if (op >= 0x44 && op <= 0x4a) {
      const dest = (unit >> 8) & 0xf;
      const arrayReg = (unit >> 12) & 0xf;
      const indexReg = u16(insnsAt + (pc + 1) * 2) & 0xf;
      const arrayAbs = regs[arrayReg];
      const indexAbs = regs[indexReg];
      regs[dest] = arrayAbs && arrayAbs.t === 'array'
        ? { t: 'arrayElem', name: arrayAbs.name, index: indexAbs && indexAbs.t === 'int' ? indexAbs.v : 0 }
        : { t: 'unknown' };
      pc += 2;
    } else if (op >= 0x4b && op <= 0x51) {
      const valueReg = (unit >> 8) & 0xf;
      const arrayReg = (unit >> 12) & 0xf;
      const indexReg = u16(insnsAt + (pc + 1) * 2) & 0xf;
      const arrayAbs = regs[arrayReg];
      const indexAbs = regs[indexReg];
      if (arrayAbs && arrayAbs.t === 'array') {
        usedArrays.add(arrayAbs.name);
        const index = indexAbs && indexAbs.t === 'int' ? indexAbs.v : 0;
        statements.push(`fields[${JSON.stringify(arrayAbs.name)}][${index}] = ${exprJs(regs[valueReg])};`);
      }
      pc += 2;
    } else if ((op >= 0x60 && op <= 0x6a) || (op >= 0xb0 && op <= 0xba)) {
      const symbols = { 0x60: '+', 0x61: '-', 0x62: '*', 0x63: '/', 0x64: '%', 0x65: '&', 0x66: '|', 0x67: '^', 0xb0: '+', 0xb1: '-', 0xb2: '*', 0xb3: '/', 0xb4: '%' };
      const symbol = symbols[op];
      if (!symbol) {
        unsupported = true;
        break;
      }
      if (op >= 0xb0) {
        const dest = (unit >> 8) & 0xf;
        const srcB = (unit >> 12) & 0xf;
        regs[dest] = combine(regs[dest], regs[srcB], symbol);
        pc += 1;
      } else {
        const dest = (unit >> 8) & 0xf;
        const src1 = (unit >> 12) & 0xf;
        const src2 = u16(insnsAt + (pc + 1) * 2) & 0xf;
        regs[dest] = combine(regs[src1], regs[src2], symbol);
        pc += 2;
      }
    } else if (op >= 0xd8 && op <= 0xdf) {
      const litSymbols = { 0xd8: '+', 0xda: '*', 0xdb: '/', 0xdc: '%', 0xdd: '&', 0xde: '|', 0xdf: '^' };
      const srcReg = (unit >> 12) & 0xf;
      let lit = (u16(insnsAt + (pc + 1) * 2) >> 8) & 0xff;
      if (lit & 0x80) lit -= 256;
      if (op === 0xd9) {
        regs[aa] = combine({ t: 'int', v: lit }, regs[srcReg], '-');
      } else {
        regs[aa] = combine(regs[srcReg], { t: 'int', v: lit }, litSymbols[op]);
      }
      pc += 2;
    } else if (op === 0x21) {
      regs[(unit >> 8) & 0xf] = { t: 'unknown' };
      pc += 1;
    } else if (op >= 0x6e && op <= 0x72) {
      const wordCount = (aa >> 4) & 0xf;
      const fifthReg = aa & 0xf;
      const methodIdx = u16(insnsAt + (pc + 1) * 2);
      const unit2 = u16(insnsAt + (pc + 2) * 2);
      const regNibbles = [unit2 & 0xf, (unit2 >> 4) & 0xf, (unit2 >> 8) & 0xf, (unit2 >> 12) & 0xf, fifthReg];
      handleInvoke(dex.methods[methodIdx], regNibbles.slice(0, wordCount).map((reg) => regs[reg]));
      pc += 3;
    } else if (op >= 0x74 && op <= 0x78) {
      const wordCount = aa & 0xff;
      const methodIdx = u16(insnsAt + (pc + 1) * 2);
      const firstReg = u16(insnsAt + (pc + 2) * 2);
      const args = [];
      for (let k = 0; k < wordCount; k++) args.push(regs[firstReg + k]);
      handleInvoke(dex.methods[methodIdx], args);
      pc += 3;
    } else {
      unsupported = true;
    }
  }
  while (blockStack.length) {
    blockStack.pop();
    statements.push('}');
  }
  return { statements, listeners, usedFields, usedArrays, unsupported, returnAbstract };
}

function extractDexHandlers(dexBytesList, tree, resources) {
  const handlers = {};
  if (!tree || !dexBytesList.length) return handlers;
  convertedAssignRefs(tree);
  const refByIdName = {};
  convertedWalkNodes(tree).forEach((node) => {
    const rawId = node.attrs.id;
    if (typeof rawId === 'string' && rawId.startsWith('@id/')) {
      refByIdName[rawId.split('/').pop()] = node._ref;
    }
  });
  function resIdToRef(resId) {
    const info = resources ? resources.get(resId >>> 0) : null;
    if (!info || info.type !== 'id') return null;
    return refByIdName[info.name] || null;
  }
  dexBytesList.forEach((dexBytes) => {
    let dex;
    try {
      dex = parseDexStructure(dexBytes);
    } catch (error) {
      return;
    }
    const registrations = [];
    dex.classes.forEach((cls) => {
      cls.methods.forEach((method) => {
        if (!method.codeOff) return;
        if (!['onCreate', 'onCreateView', 'onViewCreated', '<init>'].includes(method.name)) return;
        try {
          const analyzed = analyzeDexMethod(dexBytes, dex, method.codeOff, resIdToRef, null);
          analyzed.listeners.forEach((listener) => registrations.push(listener));
        } catch (error) {}
      });
    });
    const capturesByType = new Map();
    registrations.forEach((registration) => {
      const listenerClass = dex.classes.find((cls) => cls.type === registration.type);
      if (!listenerClass) return;
      const outerType = registration.type.split('$')[0];
      const allFields = listenerClass.fields || [];
      const captureFields = allFields.filter((field) => {
        if (field.name === 'this$0') return false;
        if (field.name === 'f$0' && field.type && field.type.includes(outerType)) return false;
        return true;
      });
      const hasOuter = captureFields.length !== allFields.length;
      const captures = {};
      captureFields.forEach((field, index) => {
        const arg = (registration.captureArgs || [])[index + (hasOuter ? 1 : 0)];
        if (arg && arg.t === 'view') captures[field.name] = arg.resId;
      });
      capturesByType.set(registration.type, captures);
    });
    dex.classes.forEach((cls) => {
      const isListener = cls.interfaces.some((item) => item.includes('View$OnClickListener')) || cls.type.includes('$');
      if (!isListener) return;
      const onClick = cls.methods.find((method) => method.name === 'onClick' && method.codeOff);
      if (!onClick) return;
      let analyzed;
      try {
        analyzed = analyzeDexMethod(dexBytes, dex, onClick.codeOff, resIdToRef, capturesByType.get(cls.type) || null);
      } catch (error) {
        return;
      }
      if (analyzed.unsupported || !analyzed.statements.length) return;
      registrations.forEach((registration) => {
        if (registration.type !== cls.type) return;
        const ref = resIdToRef(registration.resId);
        if (!ref) return;
        const lines = [];
        analyzed.usedFields.forEach((name) => {
          lines.push(`if (fields[${JSON.stringify(name)}] === undefined) fields[${JSON.stringify(name)}] = 0;`);
        });
        analyzed.usedArrays.forEach((name) => {
          lines.push(`if (!fields[${JSON.stringify(name)}]) fields[${JSON.stringify(name)}] = [];`);
        });
        handlers[ref] = lines.concat(analyzed.statements);
      });
    });
  });
  return handlers;
}

function buildComposeTreeV2(dexBytesList, resources) {
  let bestTree = null;
  let bestScore = -1;
  for (const dexBytes of dexBytesList) {
    let dex;
    try {
      dex = parseDexStructure(dexBytes);
    } catch (error) {
      continue;
    }
    const isCompose = dex.strings.some((value) => value.includes('androidx/compose/')) ||
      dex.classes.some((cls) => cls.type.includes('$$ExternalSyntheticLambda'));
    if (!isCompose) continue;
    const view = new DataView(dexBytes.buffer, dexBytes.byteOffset, dexBytes.byteLength);
    const u16 = (offset) => view.getUint16(offset, true);
    const u32 = (offset) => view.getUint32(offset, true);

    function instructionLengthAt(atPc, baseAt) {
      const codeUnit = u16(baseAt + atPc * 2);
      const opcode = codeUnit & 0xff;
      if ((opcode >= 0x6e && opcode <= 0x72) || (opcode >= 0x74 && opcode <= 0x78) || opcode === 0xba || opcode === 0xfa || opcode === 0xfc) return 3;
      if (opcode === 0x14 || opcode === 0x17 || opcode === 0x18 || opcode === 0x24 || opcode === 0x25 || opcode === 0x2a) return 3;
      if (opcode === 0x13 || opcode === 0x15 || opcode === 0x16 || opcode === 0x1a || opcode === 0x1b || opcode === 0x1c ||
          opcode === 0x1f || opcode === 0x22 || opcode === 0x23 || opcode === 0x29 ||
          (opcode >= 0x32 && opcode <= 0x3d) || (opcode >= 0x44 && opcode <= 0x51) ||
          (opcode >= 0x52 && opcode <= 0x5f) || (opcode >= 0x60 && opcode <= 0x6a) ||
          (opcode >= 0xd8 && opcode <= 0xdf) || opcode === 0x02 || opcode === 0x03) return 2;
      return 1;
    }

    function findInvokeMethod(lambdaAbs) {
      if (!lambdaAbs || lambdaAbs.t !== 'object') return null;
      const cls = dex.classes.find((item) => item.type === lambdaAbs.type);
      if (!cls) return null;
      const invokes = cls.methods.filter((method) => method.name === 'invoke' && method.codeOff);
      const withComposer = invokes.find((method) => (method.params || []).includes('Landroidx/compose/runtime/Composer;'));
      if (withComposer) return withComposer;
      return invokes[invokes.length - 1] || cls.methods.find((method) => method.codeOff);
    }

    function scanComposeMethod(method, depth, seenMethods) {
      if (!method || !method.codeOff || depth > 6 || seenMethods.has(method)) return [];
      seenMethods.add(method);
      const nodes = [];
      const insnsAt = method.codeOff + 16;
      const insnsSize = u32(method.codeOff + 12);
      const regs = new Array(u16(method.codeOff)).fill(null);
      let pending = null;
      let pc = 0;
      while (pc < insnsSize) {
        const unit = u16(insnsAt + pc * 2);
        const op = unit & 0xff;
        const aa = (unit >> 8) & 0xff;
        if (op === 0x12) {
          let lit = (unit >> 12) & 0xf;
          if (lit & 8) lit -= 16;
          regs[(unit >> 8) & 0xf] = { t: 'int', v: lit };
          pc += 1;
        } else if (op === 0x13) {
          regs[aa] = { t: 'int', v: view.getInt16(insnsAt + (pc + 1) * 2, true) };
          pc += 2;
        } else if (op === 0x14) {
          regs[aa] = { t: 'int', v: view.getInt32(insnsAt + (pc + 1) * 2, true) };
          pc += 3;
        } else if (op === 0x1a) {
          regs[aa] = { t: 'string', v: dex.strings[u16(insnsAt + (pc + 1) * 2)] || '' };
          pc += 2;
        } else if (op === 0x22) {
          regs[aa] = { t: 'object', type: dex.types[u16(insnsAt + (pc + 1) * 2)] || '' };
          pc += 2;
        } else if (op === 0x01 || op === 0x04 || op === 0x07) {
          regs[(unit >> 8) & 0xf] = regs[(unit >> 12) & 0xf];
          pc += 1;
        } else if (op === 0x02 || op === 0x05 || op === 0x08) {
          const srcIndex = u16(insnsAt + (pc + 1) * 2) & 0xff;
          regs[aa] = srcIndex < regs.length ? regs[srcIndex] : null;
          pc += 2;
        } else if (op === 0x03 || op === 0x06 || op === 0x09) {
          const srcIndex = u16(insnsAt + (pc + 1) * 2);
          regs[aa] = srcIndex < regs.length ? regs[srcIndex] : null;
          pc += 2;
        } else if (op === 0x0a || op === 0x0b || op === 0x0c) {
          regs[aa] = pending;
          pc += 1;
        } else if (op >= 0x6e && op <= 0x72) {
          const wordCount = (aa >> 4) & 0xf;
          const fifthReg = aa & 0xf;
          const methodIdx = u16(insnsAt + (pc + 1) * 2);
          const unit2 = u16(insnsAt + (pc + 2) * 2);
          const regNibbles = [unit2 & 0xf, (unit2 >> 4) & 0xf, (unit2 >> 8) & 0xf, (unit2 >> 12) & 0xf, fifthReg];
          const args = regNibbles.slice(0, wordCount).map((reg) => regs[reg] || null);
          const methodRef = dex.methods[methodIdx];
          handleComposeInvoke(methodRef, args, nodes, depth, seenMethods);
          pc += 3;
        } else if (op >= 0x74 && op <= 0x78) {
          const wordCount = aa & 0xff;
          const methodIdx = u16(insnsAt + (pc + 1) * 2);
          const firstReg = u16(insnsAt + (pc + 2) * 2);
          const args = [];
          for (let k = 0; k < wordCount; k++) args.push(regs[firstReg + k] || null);
          handleComposeInvoke(dex.methods[methodIdx], args, nodes, depth, seenMethods);
          pc += 3;
        } else if (op === 0x0e || op === 0x0f || op === 0x11) {
          pc += 1;
        } else {
          pc += instructionLengthAt(pc, insnsAt);
        }
      }
      return nodes;

      function handleComposeInvoke(methodRef, args, outNodes, currentDepth, currentSeen) {
        if (!methodRef) {
          pending = { t: 'unknown' };
          return;
        }
        const methodName = methodRef.name;
        const className = methodRef.className;
        if (className.includes('ComposableLambdaKt')) {
          pending = args.find((arg) => arg && arg.t === 'object') || { t: 'unknown' };
          return;
        }
        if (methodName === 'painterResource' && args[0] && args[0].t === 'int') {
          pending = { t: 'painter', resId: args[0].v };
          return;
        }
        if (className.includes('TextKt') && methodName.startsWith('Text')) {
          const textArg = args.find((arg) => arg && arg.t === 'string');
          if (textArg) {
            outNodes.push({
              tag: 'TextView',
              attrs: { text: textArg.v, layout_width: 'match_parent', layout_height: 'wrap_content' },
              children: [],
            });
          }
          pending = null;
          return;
        }
        if (className.includes('ButtonKt') && methodName.includes('Button')) {
          let label = 'Кнопка';
          const extraNodes = [];
          let lambdaMethod = null;
          for (let argIndex = args.length - 1; argIndex >= 0; argIndex--) {
            const candidate = findInvokeMethod(args[argIndex]);
            if (candidate) {
              lambdaMethod = candidate;
              break;
            }
          }
          if (lambdaMethod) {
            const childNodes = scanComposeMethod(lambdaMethod, currentDepth + 1, new Set(currentSeen));
            const firstText = childNodes.find((node) => node.tag === 'TextView');
            if (firstText) label = firstText.attrs.text;
            childNodes.forEach((node) => {
              if (node !== firstText) extraNodes.push(node);
            });
          }
          outNodes.push({
            tag: 'Button',
            attrs: { text: label, layout_width: 'match_parent', layout_height: 'wrap_content' },
            children: [],
          });
          extraNodes.forEach((node) => outNodes.push(node));
          pending = null;
          return;
        }
        if (className.includes('ImageKt') && methodName === 'Image') {
          const painterArg = args.find((arg) => arg && arg.t === 'painter');
          if (painterArg) {
            const info = resources ? resources.get(painterArg.resId >>> 0) : null;
            if (info && info.type === 'drawable') {
              outNodes.push({
                tag: 'ImageView',
                attrs: { src: '@drawable/' + info.name, layout_width: 'wrap_content', layout_height: 'wrap_content' },
                children: [],
              });
            }
          }
          pending = null;
          return;
        }
        if (className.includes('LayoutKt') && (methodName === 'Column' || methodName === 'Row' || methodName === 'Box')) {
          let childNodes = [];
          let lambdaMethod = null;
          for (let argIndex = args.length - 1; argIndex >= 0; argIndex--) {
            const candidate = findInvokeMethod(args[argIndex]);
            if (candidate) {
              lambdaMethod = candidate;
              break;
            }
          }
          if (lambdaMethod) {
            childNodes = scanComposeMethod(lambdaMethod, currentDepth + 1, new Set(currentSeen));
          }
          outNodes.push({
            tag: 'LinearLayout',
            attrs: {
              orientation: methodName === 'Row' ? 'horizontal' : 'vertical',
              layout_width: 'match_parent',
              layout_height: 'wrap_content',
            },
            children: childNodes,
          });
          pending = null;
          return;
        }
        if (methodName === 'invoke' && args[0] && args[0].t === 'object') {
          const delegated = findInvokeMethod(args[0]);
          if (delegated) {
            const childNodes = scanComposeMethod(delegated, currentDepth + 1, new Set(currentSeen));
            childNodes.forEach((node) => outNodes.push(node));
            pending = null;
            return;
          }
        }
        if (methodName.startsWith('getLambda-') && className.includes('ComposableSingletons')) {
          const lambdaMatch = methodName.match(/^getLambda-(\d+)/);
          if (lambdaMatch) {
            const candidate = { t: 'object', type: className.replace(/;$/, '') + '$lambda-' + lambdaMatch[1] + '$1;' };
            if (findInvokeMethod(candidate)) {
              pending = candidate;
              return;
            }
          }
        }
        if (/^[A-Z]/.test(methodName) && !className.startsWith('Landroidx/') && !className.startsWith('Lkotlin/')) {
          const targetMethod = findDexMethod(dex, className, methodName);
          if (targetMethod && targetMethod.codeOff) {
            const childNodes = scanComposeMethod(targetMethod, currentDepth + 1, new Set(currentSeen));
            childNodes.forEach((node) => outNodes.push(node));
            pending = null;
            return;
          }
        }
        pending = { t: 'unknown' };
      }
    }

    const mainClass = dex.classes.find((cls) => /MainActivity;$/.test(cls.type));
    let entryMethod = mainClass ? mainClass.methods.find((method) => method.name === 'SplashScreen' && method.codeOff) : null;
    if (!entryMethod) {
      for (const cls of dex.classes) {
        entryMethod = cls.methods.find((method) => method.name === 'SplashScreen' && method.codeOff);
        if (entryMethod) break;
      }
    }
    if (!entryMethod) continue;
    const childNodes = scanComposeMethod(entryMethod, 0, new Set());
    if (!childNodes.length) continue;
    const usedTexts = new Set();
    const collectUsedTexts = (nodes) => {
      nodes.forEach((node) => {
        if (node.tag === 'TextView') usedTexts.add(node.attrs.text);
        collectUsedTexts(node.children || []);
      });
    };
    collectUsedTexts(childNodes);
    const labelCandidates = [];
    dex.classes.forEach((cls) => {
      cls.methods.forEach((method) => {
        if (!method.codeOff || !method.name.startsWith('SplashScreen$lambda')) return;
        const lambdaNodes = scanComposeMethod(method, 1, new Set());
        const collectTexts = (nodes) => {
          nodes.forEach((node) => {
            if (node.tag === 'TextView' && node.attrs.text && !usedTexts.has(node.attrs.text) && !labelCandidates.includes(node.attrs.text)) {
              labelCandidates.push(node.attrs.text);
            }
            collectTexts(node.children || []);
          });
        };
        collectTexts(lambdaNodes);
      });
    });
    let candidateIndex = 0;
    const assignFallbackLabels = (nodes) => {
      nodes.forEach((node) => {
        if (node.tag === 'Button' && node.attrs.text === 'Кнопка' && candidateIndex < labelCandidates.length) {
          node.attrs.text = labelCandidates[candidateIndex];
          candidateIndex++;
        }
        assignFallbackLabels(node.children || []);
      });
    };
    assignFallbackLabels(childNodes);
    const score = childNodes.filter((node) => node.tag === 'Button').length * 3 +
      childNodes.filter((node) => node.tag === 'TextView').length;
    if (score > bestScore) {
      bestScore = score;
      bestTree = {
        tag: 'LinearLayout',
        attrs: { orientation: 'vertical', layout_width: 'match_parent', layout_height: 'match_parent', padding: '20dp' },
        children: childNodes.slice(0, 40),
      };
    }
  }
  return bestTree;
}

function buildComposeHeuristicTree(dexBytesList, resources) {
  let bestTree = null;
  let bestScore = -1;
  for (const dexBytes of dexBytesList) {
    let dex;
    try {
      dex = parseDexStructure(dexBytes);
    } catch (error) {
      continue;
    }
    const isCompose = dex.strings.some((value) => value.includes('androidx/compose/')) ||
      dex.classes.some((cls) => cls.type.includes('$$ExternalSyntheticLambda'));
    if (!isCompose) continue;

    const view = new DataView(dexBytes.buffer, dexBytes.byteOffset, dexBytes.byteLength);
    const u16 = (offset) => view.getUint16(offset, true);

    function instructionLengthAt(atPc, baseAt) {
      const codeUnit = u16(baseAt + atPc * 2);
      const opcode = codeUnit & 0xff;
      if ((opcode >= 0x6e && opcode <= 0x72) || (opcode >= 0x74 && opcode <= 0x78) || opcode === 0xba || opcode === 0xfa || opcode === 0xfc) return 3;
      if (opcode === 0x14 || opcode === 0x17 || opcode === 0x18 || opcode === 0x24 || opcode === 0x25 || opcode === 0x2a) return 3;
      if (opcode === 0x13 || opcode === 0x15 || opcode === 0x16 || opcode === 0x1a || opcode === 0x1b || opcode === 0x1c ||
          opcode === 0x1f || opcode === 0x22 || opcode === 0x23 || opcode === 0x29 ||
          (opcode >= 0x32 && opcode <= 0x3d) || (opcode >= 0x44 && opcode <= 0x51) ||
          (opcode >= 0x52 && opcode <= 0x5f) || (opcode >= 0x60 && opcode <= 0x6a) ||
          (opcode >= 0xd8 && opcode <= 0xdf) || opcode === 0x02 || opcode === 0x03) return 2;
      return 1;
    }

    function scanMethodEvents(method) {
      const events = [];
      if (!method.codeOff) return events;
      const regsSize = u16(method.codeOff);
      const insnsSize = view.getUint32(method.codeOff + 12, true);
      const insnsAt = method.codeOff + 16;
      const regs = new Array(regsSize).fill(null);
      let pending = null;
      let pc = 0;
      while (pc < insnsSize) {
        const unit = u16(insnsAt + pc * 2);
        const op = unit & 0xff;
        const aa = (unit >> 8) & 0xff;
        if (op === 0x12) {
          let lit = (unit >> 12) & 0xf;
          if (lit & 8) lit -= 16;
          regs[(unit >> 8) & 0xf] = { t: 'int', v: lit };
          pc += 1;
        } else if (op === 0x13) {
          regs[aa] = { t: 'int', v: view.getInt16(insnsAt + (pc + 1) * 2, true) };
          pc += 2;
        } else if (op === 0x14) {
          regs[aa] = { t: 'int', v: view.getInt32(insnsAt + (pc + 1) * 2, true) };
          pc += 3;
        } else if (op === 0x1a) {
          regs[aa] = { t: 'string', v: dex.strings[u16(insnsAt + (pc + 1) * 2)] || '' };
          pc += 2;
        } else if (op === 0x01 || op === 0x04 || op === 0x07) {
          regs[(unit >> 8) & 0xf] = regs[(unit >> 12) & 0xf];
          pc += 1;
        } else if (op === 0x02 || op === 0x05 || op === 0x08) {
          regs[aa] = regs[u16(insnsAt + (pc + 1) * 2) & 0xff];
          pc += 2;
        } else if (op === 0x03 || op === 0x06 || op === 0x09) {
          regs[aa] = regs[u16(insnsAt + (pc + 1) * 2)];
          pc += 2;
        } else if (op === 0x0a || op === 0x0b || op === 0x0c) {
          regs[aa] = pending;
          pc += 1;
        } else if (op >= 0x6e && op <= 0x72) {
          const wordCount = (aa >> 4) & 0xf;
          const fifthReg = aa & 0xf;
          const methodIdx = u16(insnsAt + (pc + 1) * 2);
          const unit2 = u16(insnsAt + (pc + 2) * 2);
          const regNibbles = [unit2 & 0xf, (unit2 >> 4) & 0xf, (unit2 >> 8) & 0xf, (unit2 >> 12) & 0xf, fifthReg];
          const args = regNibbles.slice(0, wordCount).map((reg) => regs[reg]);
          const methodRef = dex.methods[methodIdx];
          if (methodRef) {
            if (methodRef.className.includes('ComposableLambdaKt')) {
              pending = args.find((arg) => arg && arg.t === 'object') || { t: 'unknown' };
            } else if (methodRef.name === 'painterResource' && args[0] && args[0].t === 'int') {
              pending = { t: 'painter', resId: args[0].v };
            } else if (methodRef.className.includes('TextKt') && methodRef.name.startsWith('Text')) {
              const textArg = args.find((arg) => arg && arg.t === 'string');
              if (textArg) events.push({ kind: 'text', value: textArg.v });
              pending = null;
            } else if (methodRef.className.includes('ButtonKt') && methodRef.name.includes('Button')) {
              events.push({ kind: 'button' });
              pending = null;
            } else if (methodRef.className.includes('ImageKt') && methodRef.name === 'Image') {
              const painterArg = args.find((arg) => arg && arg.t === 'painter');
              if (painterArg) events.push({ kind: 'image', resId: painterArg.resId });
              pending = null;
            } else {
              pending = { t: 'unknown' };
            }
          }
          pc += 3;
        } else if (op >= 0x74 && op <= 0x78) {
          const wordCount = aa & 0xff;
          const methodIdx = u16(insnsAt + (pc + 1) * 2);
          const firstReg = u16(insnsAt + (pc + 2) * 2);
          const methodRef = dex.methods[methodIdx];
          const args = [];
          for (let k = 0; k < wordCount; k++) args.push(regs[firstReg + k]);
          if (methodRef && methodRef.className.includes('TextKt') && methodRef.name.startsWith('Text')) {
            const textArg = args.find((arg) => arg && arg.t === 'string');
            if (textArg) events.push({ kind: 'text', value: textArg.v });
          } else if (methodRef && methodRef.className.includes('ButtonKt') && methodRef.name.includes('Button')) {
            events.push({ kind: 'button' });
          } else if (methodRef && methodRef.className.includes('ImageKt') && methodRef.name === 'Image') {
            const painterArg = args.find((arg) => arg && arg.t === 'painter');
            if (painterArg) events.push({ kind: 'image', resId: painterArg.resId });
          }
          pc += 3;
        } else if (op === 0x0e || op === 0x0f || op === 0x11) {
          pc += 1;
        } else {
          pc += instructionLengthAt(pc, insnsAt);
        }
      }
      return events;
    }

    const appClasses = dex.classes.filter((cls) => !cls.type.startsWith('Landroidx/') && !cls.type.startsWith('Lkotlin/'));
    const screenMethods = [];
    const otherMethods = [];
    appClasses.forEach((cls) => {
      cls.methods.forEach((method) => {
        if (!method.codeOff) return;
        if (/Screen/.test(method.name)) screenMethods.push(method);
        else otherMethods.push(method);
      });
    });
    const events = [];
    screenMethods.forEach((method) => events.push(...scanMethodEvents(method)));
    otherMethods.forEach((method) => events.push(...scanMethodEvents(method)));
    if (!events.length) continue;

    const children = [];
    const seenTexts = new Set();
    let pendingButton = null;
    function flushButton(label) {
      children.push({
        tag: 'Button',
        attrs: { text: label || 'Кнопка', layout_width: 'match_parent', layout_height: 'wrap_content' },
        children: [],
      });
    }
    events.forEach((event) => {
      if (event.kind === 'button') {
        if (pendingButton) flushButton('');
        pendingButton = true;
        return;
      }
      if (event.kind === 'image') {
        const info = resources ? resources.get(event.resId >>> 0) : null;
        if (info && info.type === 'drawable') {
          if (pendingButton) {
            flushButton('');
            pendingButton = false;
          }
          children.push({
            tag: 'ImageView',
            attrs: { src: '@drawable/' + info.name, layout_width: 'wrap_content', layout_height: 'wrap_content' },
            children: [],
          });
        }
        return;
      }
      if (event.kind !== 'text') return;
      const value = event.value.trim();
      if (value.length < 2 || value.includes('/') || value.includes(';') || value.startsWith('L')) return;
      if (pendingButton) {
        flushButton(value);
        pendingButton = false;
        seenTexts.add(value);
        return;
      }
      if (seenTexts.has(value)) return;
      seenTexts.add(value);
      children.push({
        tag: 'TextView',
        attrs: { text: value, layout_width: 'match_parent', layout_height: 'wrap_content' },
        children: [],
      });
    });
    if (pendingButton) flushButton('');
    if (!children.length) continue;
    const score = children.filter((child) => child.tag === 'Button').length * 3 +
      children.filter((child) => child.tag === 'TextView').length;
    if (score > bestScore) {
      bestScore = score;
      bestTree = {
        tag: 'LinearLayout',
        attrs: { orientation: 'vertical', layout_width: 'match_parent', layout_height: 'match_parent', padding: '20dp' },
        children: children.slice(0, 40),
      };
    }
  }
  return bestTree;
}

function buildConvertedAppDef(data) {
  return {
    id: data.id,
    name: data.name,
    icon: data.icon,
    converted: true,
    render(ui) {
      convertedAssignRefs(data.tree);
      const views = {};
      const fields = {};
      const scopeClass = 'converted-' + data.id;
      const scopedCss = CONVERTED_CSS.split('\n').map((line) => {
        const dotIndex = line.indexOf('{');
        const selector = line.slice(0, dotIndex);
        const rest = line.slice(dotIndex);
        const prefixed = selector.startsWith('.converted-screen')
          ? '.' + scopeClass + selector
          : '.' + scopeClass + ' ' + selector;
        return prefixed + rest;
      }).join('\n');
      const fontFaces = Object.entries(data.fonts || {}).map(([fontName, font]) =>
        `@font-face{font-family:'converted-font-${fontName}';src:url(${font.src}) format('${font.format || 'truetype'}');font-style:normal;font-weight:normal}`,
      ).join('\n');
      ui.el('style', '', fontFaces ? fontFaces + '\n' + scopedCss : scopedCss, ui.root);

      const screen = ui.el('div', 'converted-screen ' + scopeClass, null, ui.root);
      const calcDisplayId = data.calculator ? convertedFindDisplay(data.tree) : '';
      let calcDisplayValue = '0';
      let calcStoredValue = null;
      let calcOperator = null;
      let calcWaiting = false;

      function formatCalcValue(value) {
        if (!isFinite(value)) return 'Ошибка';
        return String(parseFloat(value.toPrecision(12)));
      }
      function showCalcValue() {
        const display = views[calcDisplayId];
        if (display) display.textContent = calcDisplayValue;
      }
      function calculateCalc(left, right, operator) {
        if (operator === '+') return left + right;
        if (operator === '-') return left - right;
        if (operator === '*') return left * right;
        if (operator === '/') return right === 0 ? NaN : left / right;
        return right;
      }
      function pressCalcButton(rawLabel) {
        const label = rawLabel.replace('\u2212', '-').replace('\u00d7', '*').replace('\u00f7', '/').replace(',', '.').trim();
        if (label === 'AC') {
          calcDisplayValue = '0';
          calcStoredValue = null;
          calcOperator = null;
          calcWaiting = false;
        } else if (label === 'C' || label === '\u232b' || label === '\u2190') {
          if (!calcWaiting) calcDisplayValue = calcDisplayValue.length > 1 ? calcDisplayValue.slice(0, -1) : '0';
        } else if (label === '+/-' || label === '\u00b1') {
          calcDisplayValue = calcDisplayValue.startsWith('-') ? calcDisplayValue.slice(1) : '-' + calcDisplayValue;
        } else if (label === '%') {
          calcDisplayValue = formatCalcValue(parseFloat(calcDisplayValue) / 100);
        } else if (/^[0-9.]$/.test(label)) {
          if (calcWaiting) {
            calcDisplayValue = label === '.' ? '0.' : label;
            calcWaiting = false;
          } else if (label === '.') {
            if (!calcDisplayValue.includes('.')) calcDisplayValue += '.';
          } else if (calcDisplayValue === '0') {
            calcDisplayValue = label;
          } else if (calcDisplayValue.replace('-', '').replace('.', '').length < 12) {
            calcDisplayValue += label;
          }
        } else if (label === '=') {
          if (calcStoredValue !== null && calcOperator) {
            calcDisplayValue = formatCalcValue(calculateCalc(calcStoredValue, parseFloat(calcDisplayValue), calcOperator));
            calcStoredValue = null;
            calcOperator = null;
            calcWaiting = true;
          }
        } else if (['+', '-', '*', '/'].indexOf(label) >= 0) {
          const inputValue = parseFloat(calcDisplayValue);
          if (calcStoredValue !== null && calcOperator && !calcWaiting) {
            calcStoredValue = calculateCalc(calcStoredValue, inputValue, calcOperator);
            calcDisplayValue = formatCalcValue(calcStoredValue);
          } else {
            calcStoredValue = inputValue;
          }
          calcOperator = label;
          calcWaiting = true;
        }
        showCalcValue();
      }

      function buildNode(node, parentEl, parentTag) {
        const tag = node.tag;
        const ref = node._ref;
        const text = typeof node.attrs.text === 'string' && !node.attrs.text.startsWith('@') ? node.attrs.text : '';
        const style = convertedStyle(node, parentTag, data.drawables);
        let element;

        if (tag === 'Switch' || tag === 'CheckBox' || tag === 'ToggleButton' || tag === 'RadioButton') {
          element = ui.el('label', 'converted-toggle-row', null, parentEl);
          ui.el('span', '', text, element);
          const input = ui.el('input', 'switch', null, element);
          input.type = 'checkbox';
          input.checked = node.attrs.checked === 'true';
          views[ref] = input;
          element.setAttribute('data-converted-id', ref);
          if (style) element.style.cssText = style;
          return element;
        }

        if (tag === 'EditText') {
          element = ui.el('input', 'text-field converted-input', null, parentEl);
          const inputType = typeof node.attrs.inputType === 'string' ? node.attrs.inputType : '';
          element.type = inputType.includes('password') ? 'password' : 'text';
          element.placeholder = typeof node.attrs.hint === 'string' && !node.attrs.hint.startsWith('@') ? node.attrs.hint : text;
          views[ref] = element;
          element.setAttribute('data-converted-id', ref);
          if (style) element.style.cssText = style;
          return element;
        }

        if (tag === 'SeekBar') {
          element = ui.el('input', 'slider converted-range', null, parentEl);
          element.type = 'range';
          element.min = node.attrs.min || '0';
          element.max = node.attrs.max || '100';
          element.value = node.attrs.progress || '0';
          views[ref] = element;
          element.setAttribute('data-converted-id', ref);
          return element;
        }

        if (tag === 'ProgressBar') {
          element = ui.el('div', 'converted-progress', null, parentEl);
          const fill = ui.el('div', 'converted-progress-fill', null, element);
          fill.style.width = (node.attrs.progress || '0') + '%';
          views[ref] = element;
          element.setAttribute('data-converted-id', ref);
          if (style) element.style.cssText = style;
          return element;
        }

        let htmlTag = 'div';
        let className = 'converted-box';
        const mapping = CONVERTED_WIDGETS[tag];
        if (mapping) {
          htmlTag = mapping[0];
          className = mapping[1];
        }
        if (tag === 'LinearLayout' && node.attrs.orientation === 'horizontal') {
          htmlTag = 'div';
          className = 'converted-layout-horizontal';
        }
        const elementText = tag === 'TextView' || tag === 'Button' || tag === 'Spinner' ? text : null;
        element = ui.el(htmlTag, className, elementText, parentEl);
        views[ref] = element;
        element.setAttribute('data-converted-id', ref);
        if (style) element.style.cssText = style;

        if (tag === 'ImageView' || tag === 'ImageButton') {
          const src = typeof node.attrs.src === 'string' ? node.attrs.src : '';
          const drawableInfo = src.startsWith('@drawable/') && data.drawables
            ? data.drawables[src.split('/').pop()]
            : null;
          if (tag === 'ImageView' && drawableInfo && drawableInfo.kind === 'image') {
            const img = ui.el('img', 'converted-image-img', null, element);
            img.src = drawableInfo.src;
            img.alt = '';
          } else {
            let iconName = 'image';
            if (src.includes('calc')) iconName = 'calculate';
            else if (src.includes('music')) iconName = 'music_note';
            else if (src.includes('setting')) iconName = 'settings';
            else if (src.includes('search')) iconName = 'search';
            else if (src.includes('home')) iconName = 'home';
            else if (src.includes('star')) iconName = 'star';
            ui.icon(iconName, element);
          }
        }
        if (tag === 'WebView') element.textContent = 'WebView пока не поддерживается';

        node.children.forEach((child) => buildNode(child, element, tag));

        if ((tag === 'Button' || tag === 'ImageButton') && data.calculator && CONVERTED_CALC_LABELS.has(text.trim())) {
          element.onclick = () => pressCalcButton(text.trim());
        } else if ((tag === 'Button' || tag === 'ImageButton') && data.handlers && data.handlers[ref]) {
          const handlerLines = data.handlers[ref];
          element.onclick = () => new Function('views', 'fields', 'ui', handlerLines.join('\n'))(views, fields, ui);
        } else if ((tag === 'Button' || tag === 'ImageButton') && /Запустить|Открыть|Пуск/i.test(text)) {
          element.onclick = () => ui.open();
        } else if (tag === 'Button' || tag === 'ImageButton') {
          element.onclick = () => ui.toast('Кнопка пока без логики');
        }
        return element;
      }

      buildNode(data.tree, screen, '');
    },
  };
}

function registerConvertedApp(data) {
  PuUI.app(buildConvertedAppDef(data));
}

function saveConvertedApp(data) {
  try {
    const key = 'puui.convertedApps.v1';
    const all = JSON.parse(localStorage.getItem(key) || '{}');
    all[data.id] = data;
    localStorage.setItem(key, JSON.stringify(all));
  } catch (error) {}
}

PuUI.app({
  id: 'apk-converter',
  name: 'Конвертер APK',
  icon: 'upload',
  render(ui) {
    const wrap = ui.el('div', 'apk-converter', null, ui.root);
    ui.title('Конвертер APK');
    ui.text('Загрузите .apk файл. Конвертер соберет приложение PuUI и вынесет его на рабочий стол. Калькуляторы получат рабочую логику кнопок сразу.');

    const dropzone = ui.el('div', 'apk-dropzone', null, wrap);
    ui.icon('upload', dropzone);
    ui.el('div', '', 'Перетащите .apk сюда или нажмите, чтобы выбрать файл', dropzone);

    const fileInput = ui.el('input', '', null, dropzone);
    fileInput.type = 'file';
    fileInput.accept = '.apk,application/vnd.android.package-archive';
    fileInput.style.display = 'none';
    fileInput.setAttribute('aria-label', 'Файл APK');

    const progressBar = ui.el('div', 'widget-bar', null, wrap);
    progressBar.style.display = 'none';
    const progressFill = ui.el('div', 'widget-bar-fill', null, progressBar);
    const status = ui.el('div', 'apk-status', 'Жду файл приложения', wrap);

    async function handleFile(file) {
      if (!file) return;
      progressBar.style.display = '';
      progressFill.style.width = '0%';
      status.textContent = 'Читаю apk...';
      try {
        const data = await convertApkInBrowser(file, (percent, text) => {
          progressFill.style.width = percent + '%';
          status.textContent = text;
        });
        registerConvertedApp(data);
        saveConvertedApp(data);
        status.textContent = 'Готово: ' + data.name + ' уже на рабочем столе';
        ui.toast('Сконвертировано: ' + data.name);
        setTimeout(() => ui.open(), 700);
      } catch (error) {
        progressBar.style.display = 'none';
        status.textContent = 'Ошибка: ' + error.message;
      }
    }

    dropzone.onclick = (event) => {
      if (event.target !== fileInput) fileInput.click();
    };
    fileInput.onchange = () => {
      handleFile(fileInput.files[0]);
      fileInput.value = '';
    };
    dropzone.ondragover = (event) => {
      event.preventDefault();
      dropzone.classList.add('dragging');
    };
    dropzone.ondragleave = () => dropzone.classList.remove('dragging');
    dropzone.ondrop = (event) => {
      event.preventDefault();
      dropzone.classList.remove('dragging');
      handleFile(event.dataTransfer.files[0]);
    };
  },
});

try {
  const savedConverted = JSON.parse(localStorage.getItem('puui.convertedApps.v1') || '{}');
  Object.values(savedConverted).forEach((data) => registerConvertedApp(data));
} catch (error) {}

PuUI.app({
  id: 'settings',
  name: 'Настройки',
  icon: 'settings',
  render(ui) {
    const box = ui.el('div', 'set', null, ui.root);
    ui.el('div', 'set-title', 'Настройки', box);

    const searchField = ui.el('div', 'search-field settings-search', null, box);
    ui.icon('search', searchField);
    const searchInput = ui.el('input', '', null, searchField);
    searchInput.type = 'text';
    searchInput.placeholder = 'Поиск настроек';
    searchInput.setAttribute('aria-label', 'Поиск настроек');
    const clearButton = ui.el('button', 'search-clear', '✕', searchField);
    clearButton.type = 'button';
    clearButton.setAttribute('aria-label', 'Очистить поиск');
    clearButton.onclick = () => {
      searchInput.value = '';
      applySearch('');
      searchInput.focus();
    };

    const list = ui.el('div', 'settings-list', null, box);
    const rows = [];
    const dividers = [];

    function divider() {
      dividers.push(ui.el('div', 'row-divider', null, list));
    }

    function row(iconName, name, value, onClick, sub = '', className = '') {
      const button = ui.el('button', 'setting-row ' + className, null, list);
      button.type = 'button';
      const isProfile = className.split(' ').includes('me');
      const iconBox = ui.el('span', 'row-icon' + (isProfile ? ' row-icon--avatar' : ''), null, button);
      const rowIcon = ui.icon(iconName, iconBox);
      if (isProfile) rowIcon.classList.add('ph-fill');
      const textBox = ui.el('span', 'row-text', null, button);
      ui.el('span', 'row-name', name, textBox);
      if (sub) ui.el('span', 'row-sub', sub, textBox);
      ui.el('span', 'row-value', value || '', button);
      ui.icon('chevron_right', button).classList.add('row-chevron');
      button.onclick = onClick;
      rows.push([button, name.toLowerCase()]);
      return button;
    }

    function toggleRow(iconName, name, key) {
      row(iconName, name, ui.state[key] ? 'Вкл.' : 'Выкл.', () => ui.set(key, !ui.state[key]));
    }

    row(
      'person',
      PuUI.load('name', '') || 'Пользователь',
      '',
      () => {
        PuUI.save('setup', 0);
        ui.toast('Удерживайте кнопку питания, чтобы начать с нуля');
      },
      'Профиль PuUI',
      'me',
    );
    row('smartphone', 'Мой телефон', 'Tecno Spark 20', () => ui.open('about'));
    divider();
    toggleRow('swap_vert', 'Мобильная сеть и SIM', 'net');
    toggleRow('wifi', 'Wi-Fi', 'wifi');
    toggleRow('bluetooth', 'Bluetooth', 'bt');
    toggleRow('wifi_tethering', 'Точка доступа и модем', 'ap');
    divider();
    row('checkroom', 'Персонализация', '', () => ui.open('themes'));
    const themesState = PuUI.load('themes', {});
    row(
      'light_mode',
      'Яркость дисплея',
      (100 - (themesState.dim || 0)) + '%',
      () => ui.open('themes'),
    );

    function applySearch(value) {
      const query = value.trim().toLowerCase();
      rows.forEach(([button, name]) => {
        button.style.display = name.includes(query) ? '' : 'none';
      });
      dividers.forEach((element) => {
        element.style.display = query ? 'none' : '';
      });
      clearButton.classList.toggle('show', value.length > 0);
    }
    searchInput.oninput = () => applySearch(searchInput.value);
  },
});

PuUI.app({
  id: 'about',
  name: 'Мой телефон',
  icon: 'smartphone',
  hidden: true,
  parent: 'settings',
  render(ui) {
    [
      ['Модель', [['Устройство', 'Tecno Spark 20'], ['Система', 'PuUI (на заводе: Android 13, HiOS 13)']]],
      ['Процессор и графика', [['Процессор', 'MediaTek Helio G85, 12 нм'], ['Ядра', '2× Cortex-A75 2,0 ГГц и 6× A55 1,8 ГГц'], ['Видеоускоритель', 'Mali-G52 MC2']]],
      ['Память', [['Оперативная', '4 или 8 ГБ'], ['Накопитель', '128 или 256 ГБ, есть microSD']]],
      ['Экран', [['Тип', 'IPS LCD, 90 Гц'], ['Размер и разрешение', '6,6″, 720×1612']]],
      ['Камеры и питание', [['Основная', '50 Мп + вспомогательная'], ['Фронтальная', '32 Мп'], ['Аккумулятор', '5000 мА·ч, 18 Вт']]],
    ].forEach(([title, entries]) => {
      ui.card((card) => {
        const heading = card.text(title);
        heading.className = 'cap';
        entries.forEach(([label, value]) => {
          const item = card.text('');
          item.className = 'kv';
          card.el('small', '', label, item);
          card.el('span', '', value, item);
        });
      });
    });
  },
});

PuUI.app({
  id: 'web',
  name: 'Браузер',
  icon: 'public',
  full: true,
  render(ui) {
    const root = ui.el('div', 'browser', null, ui.root);
    const state = ui.state;
    state.tabs = state.tabs || [''];
    state.currentTab = state.currentTab || 0;
    state.history = state.history || [];
    state.bookmarks = state.bookmarks || [];
    let view = 'page';

    function makeButton(iconName, label, parent, onClick, className = '') {
      const button = ui.el('button', className, null, parent);
      button.type = 'button';
      if (iconName) ui.icon(iconName, button);
      if (label) ui.el('span', '', label, button);
      else button.setAttribute('aria-label', iconName);
      button.onclick = onClick;
      return button;
    }

    function searchField(placeholder, parent, value = '', className = '') {
      const field = ui.el('input', className, null, parent);
      field.type = 'text';
      field.placeholder = placeholder;
      field.value = value;
      field.setAttribute('aria-label', placeholder);
      return field;
    }

    function drawPage() {
      ['tabs', 'currentTab', 'history', 'bookmarks'].forEach((key) => ui.keep(key, state[key]));
      root.replaceChildren();

      if (view === 'tabs') {
        const top = ui.el('div', 'browser-top', null, root);
        makeButton('add', '', top, newTab, 'browser-plus');
        const counter = ui.el('span', '', state.tabs.length + ' вкл.', top);
        counter.style.flex = '1';
        counter.style.textAlign = 'center';
        counter.style.fontWeight = '700';
        makeButton('arrow_back', '', top, () => {
          view = 'page';
          drawPage();
        });

        const searchBar = ui.el('div', 'search-bar', null, root);
        ui.icon('search', searchBar);
        const tabSearch = searchField('Поиск вкладок', searchBar);

        const grid = ui.el('div', 'tabs-grid', null, root);
        state.tabs.forEach((query, index) => {
          const card = ui.el('div', 'tab-card' + (index === state.currentTab ? ' tab-card--active' : ''), null, grid);
          const head = ui.el('div', 'tab-head', null, card);
          ui.el('span', '', query || 'Новая вкладка', head);
          makeButton('close', '', head, () => {
            state.tabs.splice(index, 1);
            if (!state.tabs.length) state.tabs = [''];
            state.currentTab = Math.min(state.currentTab, state.tabs.length - 1);
            drawPage();
          });
          const preview = ui.el('button', 'tab-preview', query ? 'Поиск: ' + query : 'PuUI', card);
          preview.type = 'button';
          preview.onclick = () => {
            state.currentTab = index;
            view = 'page';
            drawPage();
          };
        });

        tabSearch.oninput = () => {
          [...grid.children].forEach((card, index) => {
            const title = (state.tabs[index] || 'Новая вкладка').toLowerCase();
            card.style.display = title.includes(tabSearch.value.toLowerCase()) ? '' : 'none';
          });
        };
        return;
      }

      const top = ui.el('div', 'browser-top', null, root);
      makeButton('home', '', top, () => go(''));
      ui.el('span', 'browser-grow', '', top);
      const tabCount = makeButton('', '', top, () => {
        view = 'tabs';
        drawPage();
      }, 'tab-count');
      tabCount.textContent = state.tabs.length;
      tabCount.setAttribute('aria-label', 'Вкладки');
      makeButton('more_vert', '', top, showMenu);

      const query = state.tabs[state.currentTab];
      const searchBar = ui.el('div', 'search-bar', null, root);
      ui.icon('search', searchBar);
      const field = searchField('Поиск в Google', searchBar, query);
      field.enterKeyHint = 'search';
      field.onkeydown = (event) => {
        if (event.key === 'Enter' && field.value.trim()) go(field.value.trim());
      };

      if (query) {
        const results = ui.el('div', 'shortcuts shortcuts--results', null, root);
        ui.el('b', '', query, results);
        ui.el('small', '', 'Google не открывается внутри этой страницы. Кнопка ниже откроет его в вашем браузере.', results);
        const link = ui.el('a', 'btn', 'Открыть результаты Google', results);
        link.href = 'https://www.google.com/search?q=' + encodeURIComponent(query);
        link.target = '_blank';
        link.rel = 'noopener';
      } else {
        const shortcuts = ui.el('div', 'shortcuts', null, root);
        [['smartphone', 'Tecno Spark 20'], ['memory', 'Helio G85'], ['palette', 'Material 3'], ['pets', 'Коты']].forEach(([iconName, label]) => {
          const button = ui.el('button', '', null, shortcuts);
          button.type = 'button';
          const iconBox = ui.el('span', 'shortcut-icon', null, button);
          ui.icon(iconName, iconBox);
          ui.el('span', '', label, button);
          button.onclick = () => go(label);
        });
      }
    }

    function go(query) {
      state.tabs[state.currentTab] = query;
      if (query) state.history.unshift(query);
      view = 'page';
      drawPage();
    }

    function newTab() {
      state.tabs.push('');
      state.currentTab = state.tabs.length - 1;
      view = 'page';
      drawPage();
    }

    function showMenu() {
      const backdrop = ui.el('div', 'browser-menu-backdrop', null, root);
      const menu = ui.el('div', 'browser-menu', null, backdrop);
      backdrop.onclick = (event) => {
        if (event.target === backdrop) backdrop.remove();
      };

      const actions = ui.el('div', 'menu-actions', null, menu);
      makeButton('arrow_back', '', actions, () => go(''));
      makeButton('star', '', actions, () => {
        if (state.tabs[state.currentTab]) state.bookmarks.push(state.tabs[state.currentTab]);
        drawPage();
        ui.toast('Добавлено в закладки');
      });
      makeButton('refresh', '', actions, drawPage);

      function showList(title, list) {
        backdrop.remove();
        const listBackdrop = ui.el('div', 'browser-menu-backdrop', null, root);
        const listMenu = ui.el('div', 'browser-menu', null, listBackdrop);
        listBackdrop.onclick = (event) => {
          if (event.target === listBackdrop) listBackdrop.remove();
        };
        ui.el('b', 'browser-menu-title', title, listMenu);
        if (!list.length) ui.el('div', 'browser-menu-empty', 'Пока ничего нет', listMenu);
        list.slice(0, 12).forEach((query) => {
          makeButton('search', query, listMenu, () => go(query));
        });
        listMenu.animate([
          { opacity: 0, transform: 'scale(0.4)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 450, easing: 'cubic-bezier(.05,.7,.1,1)' });
      }

      makeButton('add_box', 'Новая вкладка', menu, newTab);
      ui.el('hr', '', null, menu);
      makeButton('history', 'История', menu, () => showList('История', state.history));
      makeButton('delete', 'Удалить данные', menu, () => {
        state.history = [];
        state.bookmarks = [];
        state.tabs = [''];
        state.currentTab = 0;
        drawPage();
      });
      ui.el('hr', '', null, menu);
      makeButton('star', 'Закладки', menu, () => showList('Закладки', state.bookmarks));
      makeButton('settings', 'Настройки', menu, () => ui.open('settings'));

      menu.animate([
        { opacity: 0, transform: 'scale(0.4)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 450, easing: 'cubic-bezier(.05,.7,.1,1)' });
    }

    drawPage();
  },
});

PuUI.app({
  id: 'todo',
  name: 'Дела',
  icon: 'checklist',
  render(ui) {
    const list = ui.state.list || [];
    ui.input('Новое дело и Enter', (value) => ui.set('list', [...list, value]));
    list.forEach((text, index) => {
      ui.card((card) => {
        card.row((row) => {
          row.text(text);
          row.button('Готово', () => ui.set('list', list.filter((_, itemIndex) => itemIndex !== index)), true);
        });
      });
    });
  },
});

PuUI.app({
  id: 'notes',
  name: 'Заметки',
  icon: 'edit_note',
  render(ui) {
    const field = ui.input('Напишите и нажмите Enter', (value) => ui.set('note', value));
    field.value = ui.state.note || '';
    ui.card((card) => card.text(ui.state.note || 'Пока пусто'));
  },
});

PuUI.app({
  id: 'themes',
  name: 'Тема',
  icon: 'palette',
  parent: 'settings',
  render(ui) {
    const savedTheme = PuUI.load('theme2', { h: -1, dark: true });
    ui.card((card) => {
      card.text('Яркость');
      card.slider(100 - (ui.state.dim || 0), 30, 100, (value) => {
        ui.keep('dim', 100 - value);
        document.getElementById('scr2').style.filter = 'brightness(' + value + '%)';
      });
      card.text('Цвет акцента');
      const presetRow = card.row((row) => {
        [['Из обоев', -1], ['Мята', 160], ['Океан', 210], ['Песок', 38], ['Олива', 85]].forEach(([label, hue]) => {
          row.button(label, () => {
            PuUI.theme(hue, savedTheme.dark);
            PuUI.draw();
          }, hue !== savedTheme.h);
        });
      });
      presetRow.classList.add('preset-row');
      card.toggle('Темная тема', savedTheme.dark, (dark) => {
        savedTheme.dark = dark;
        PuUI.theme(savedTheme.h, dark);
      });
    });
  },
});

const SAMPLE_APP_CODE = [
  'PuUI.app({',
  "  id: 'water', name: 'Вода', icon: 'water_drop',",
  '  render(ui) {',
  '    const n = ui.state.n || 0;',
  "    ui.big(n + ' / 8');",
  "    ui.button('Выпил стакан', () => ui.set('n', n + 1));",
  "    ui.button('Сброс', () => ui.set('n', 0), true);",
  '  }',
  '});',
].join('\n');

function installAppCode(code) {
  const script = document.createElement('script');
  let errorMessage = null;
  const catchError = (event) => {
    errorMessage = event.message;
  };
  window.addEventListener('error', catchError);
  script.textContent = '{\n' + code + '\n}';
  document.body.appendChild(script);
  script.remove();
  window.removeEventListener('error', catchError);
  return errorMessage;
}

PuUI.app({
  id: 'studio',
  name: 'Студия',
  icon: 'code',
  render(ui) {
    const box = ui.card(() => {});
    const editor = ui.el('textarea', 'code-input', null, box);
    editor.spellcheck = false;
    editor.setAttribute('aria-label', 'Код приложения');
    editor.value = ui.state.code || SAMPLE_APP_CODE;
    editor.oninput = () => ui.keep('code', editor.value);

    ui.button('Установить', () => {
      const error = installAppCode(editor.value);
      if (error) return PuUI.toast(error);
      ui.keep('installed', editor.value);
      PuUI.open();
      PuUI.toast('Установлено');
    });

    ui.card((card) => {
      card.title('API');
      [
        'PuUI.app({id, name, icon, render})',
        'ui.title / text / big / icon',
        'ui.button(текст, fn, тихая)',
        'ui.input(подсказка, fn)',
        'ui.toggle(текст, знач, fn)',
        'ui.slider(знач, мин, макс, fn)',
        'ui.card(c => …)  ui.row(r => …)',
        'ui.state  ui.set(ключ, знач)',
        'ui.toast(текст)  ui.open(id)',
      ].forEach((line) => card.text(line));
    });
  },
});

const installedAppCode = PuUI.load('studio', {}).installed;
if (installedAppCode) installAppCode(installedAppCode);
