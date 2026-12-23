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
