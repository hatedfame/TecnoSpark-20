window.PuUI = (() => {
  const byId = (id) => document.getElementById(id);
  const osEl = byId('os');
  const screenEl = byId('scr2');
  const mainEl = byId('pm');
  const statusBarEl = byId('statusbar');
  const statusTimeEl = byId('status-time');
  const statusSignalIconEl = byId('status-signal-icon');
  const statusWifiIconEl = byId('status-wifi-icon');
  const statusBatteryTextEl = byId('status-battery-text');
  const toastEl = byId('toast');

  const apps = {};
  const widgets = {};
  let builtinAppIds = null;
  let currentAppId = null;
  let screenState = 'off';
  let drawerOpen = false;
  let shadeOpen = false;
  let customStatusSurface = null;
  let bootTimer = 0;
  let toastTimer = 0;
  let pinValue = '';
  let memory = {};

  let drawerEl = null;
  let drawerGridEl = null;
  let drawerSearchInputEl = null;
  let drawerClearButtonEl = null;
  let drawerCountEl = null;
  let drawerEmptyEl = null;
  let drawerAppButtons = [];

  let shadeEl = null;
  let shadeTileButtons = new Map();
  let brightnessSliderEl = null;
  let volumeSliderEl = null;
  let notificationsListEl = null;

  let homeCanvasEl = null;
  let homeEditMode = false;
  let dockEl = null;
  let wallpaperPickerEl = null;
  let wallpaperGridEl = null;
  let wallpaperUploadButtonEl = null;
  let widgetPickerEl = null;
  let currentWallpaperChoice = { kind: 'default' };
  let screenTextureOn = false;
  let suppressNextCanvasClick = false;
  const batteryState = { level: 0.76, charging: false };

  function load(key, fallback) {
    return key in memory ? JSON.parse(memory[key]) : fallback;
  }

  function save(key, value) {
    memory[key] = JSON.stringify(value);
  }

  function el(tag, className, text, parent) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    if (parent) parent.appendChild(element);
    return element;
  }

  const ICON_MAP = {
    add: 'plus',
    add_box: 'plus-square',
    arrow_back: 'arrow-left',
    arrow_upward: 'arrow-up',
    apps: 'squares-four',
    auto_awesome: 'sparkle',
    battery_5_bar: 'battery-full',
    bluetooth: 'bluetooth',
    chat: 'chat-circle',
    check: 'check',
    checklist: 'list-checks',
    checkroom: 't-shirt',
    chevron_right: 'caret-right',
    close: 'x',
    code: 'code',
    credit_card: 'credit-card',
    delete: 'trash',
    edit_note: 'note-pencil',
    expand_more: 'caret-down',
    extension: 'puzzle-piece',
    flash_on: 'flashlight',
    flight: 'airplane',
    folder_open: 'folder-open',
    graphic_eq: 'waveform',
    history: 'clock-counter-clockwise',
    home: 'house',
    light_mode: 'sun',
    lock: 'lock',
    memory: 'memory',
    menu: 'list',
    mic: 'microphone',
    more_vert: 'dots-three-vertical',
    notifications: 'bell',
    open_in_full: 'arrows-out-simple',
    palette: 'palette',
    person: 'user',
    photo_library: 'image',
    power_settings_new: 'power',
    public: 'globe',
    refresh: 'arrow-clockwise',
    search: 'magnifying-glass',
    search_off: 'magnifying-glass-minus',
    settings: 'gear',
    signal_cellular_alt: 'cell-signal-full',
    signal_cellular_off: 'cell-signal-slash',
    smartphone: 'device-mobile',
    smart_toy: 'robot',
    star: 'star',
    swap_vert: 'arrows-down-up',
    volume_up: 'speaker-high',
    wallpaper: 'image',
    waving_hand: 'hand-waving',
    web_asset: 'browser',
    widgets: 'squares-four',
    music_note: 'music-note',
    play_arrow: 'play',
    pause: 'pause',
    skip_next: 'skip-forward',
    skip_previous: 'skip-back',
    wifi: 'wifi-high',
    wifi_off: 'wifi-slash',
    wifi_tethering: 'broadcast',
    calculate: 'calculator',
    image: 'image',
    upload: 'upload',
  };

  function icon(name, parent) {
    return el('span', 'ph ph-' + (ICON_MAP[name] || 'square'), null, parent);
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char]));
  }

  function plural(count, forms) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
    return forms[2];
  }

  function currentTimeString() {
    return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  function currentDateString() {
    return new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function updateClocks() {
    const time = currentTimeString();
    if (statusTimeEl.textContent !== time) statusTimeEl.textContent = time;
    document.querySelectorAll('.widget-clock-time, .lock-time').forEach((element) => {
      element.textContent = time;
    });
    document.querySelectorAll('.widget-clock-date, .lock-date').forEach((element) => {
      element.textContent = currentDateString();
    });
    updateMusicWidgets();
  }

  function toast(message) {
    toastEl.textContent = message;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.style.display = 'none';
    }, 2500);
  }

  function animateRise(elements, step = 70) {
    [...elements].forEach((element, index) => {
      element.animate([
        { opacity: 0, transform: 'translateY(48px) scale(0.85)' },
        { opacity: 1, transform: 'none' },
      ], {
        duration: 450,
        delay: index * step,
        easing: 'cubic-bezier(.05,.7,.1,1)',
        fill: 'backwards',
      });
    });
  }

  function createKit(root, appId, redraw) {
    const state = load(appId, {});
    return {
      root,
      el,
      icon,
      state,
      set(key, value) {
        state[key] = value;
        save(appId, state);
        redraw();
      },
      keep(key, value) {
        state[key] = value;
        save(appId, state);
      },
      title(text) {
        return el('div', 'screen-title', text, root);
      },
      text(text) {
        return el('div', '', text, root);
      },
      big(text) {
        return el('div', 'big-text', text, root);
      },
      button(text, onClick, tonal = false) {
        const button = el('button', 'btn' + (tonal ? ' btn--tonal' : ''), text, root);
        button.type = 'button';
        button.onclick = (event) => {
          event.stopPropagation();
          onClick();
        };
        return button;
      },
      input(placeholder, onEnter) {
        const field = el('input', 'text-field', null, root);
        field.type = 'text';
        field.placeholder = placeholder;
        field.setAttribute('aria-label', placeholder);
        field.onkeydown = (event) => {
          if (event.key === 'Enter' && field.value.trim()) onEnter(field.value.trim());
        };
        return field;
      },
      toggle(label, value, onChange) {
        const row = el('label', 'row', null, root);
        el('span', '', label, row);
        const field = el('input', 'switch', null, row);
        field.type = 'checkbox';
        field.checked = !!value;
        field.onchange = () => onChange(field.checked);
        return field;
      },
      slider(value, min, max, onInput) {
        const field = el('input', 'slider', null, root);
        field.type = 'range';
        field.min = min;
        field.max = max;
        field.value = value;
        field.oninput = () => onInput(+field.value);
        return field;
      },
      card(build) {
        const card = el('div', 'card', null, root);
        build(createKit(card, appId, redraw));
        return card;
      },
      row(build) {
        const row = el('div', 'row', null, root);
        build(createKit(row, appId, redraw));
        return row;
      },
      toast,
      open: openApp,
    };
  }

  function appButton(app, parent) {
    const button = el('button', 'app-button', null, parent);
    button.type = 'button';
    const tile = el('span', 'app-tile' + (app.tileClass ? ' ' + app.tileClass : ''), null, button);
    if (app.iconSvg) {
      tile.innerHTML = app.iconSvg;
    } else {
      icon(app.icon || 'apps', tile).classList.add('ph-fill');
    }
    el('span', 'app-label', app.name, button);
    button.onclick = () => openApp(app.id);
    return button;
  }

  function syncStatusBar() {
    const app = currentAppId ? apps[currentAppId] : null;
    screenEl.classList.toggle('claude-open', !!(app && app.statusTheme));

    let surface = 'home';
    if (screenState === 'on' && app) {
      surface = customStatusSurface || app.statusTheme || 'app';
    } else if (screenState !== 'on' && screenState !== 'off') {
      surface = 'app';
    }
    if (drawerOpen) surface = 'drawer';
    if ((wallpaperPickerEl && wallpaperPickerEl.classList.contains('open')) ||
        (widgetPickerEl && widgetPickerEl.classList.contains('open'))) surface = 'app';
    if (shadeOpen) surface = 'shade';
    statusBarEl.dataset.surface = surface;
  }

  function setStatusSurface(surface) {
    customStatusSurface = surface;
    if (surface) statusBarEl.dataset.surface = surface;
  }

  function filterDrawerApps() {
    const query = drawerSearchInputEl.value.trim().toLowerCase();
    let visibleCount = 0;
    drawerAppButtons.forEach((button) => {
      const visible = !query || button.dataset.appName.includes(query);
      button.style.display = visible ? '' : 'none';
      if (visible) visibleCount++;
    });
    drawerEmptyEl.classList.toggle('show', visibleCount === 0);
    drawerCountEl.textContent = visibleCount + ' ' + plural(visibleCount, ['приложение', 'приложения', 'приложений']);
    drawerClearButtonEl.classList.toggle('show', query.length > 0);
  }

  function rebuildDrawerApps() {
    if (!drawerGridEl) return;
    drawerGridEl.replaceChildren();
    drawerAppButtons = [];
    Object.values(apps)
      .filter((app) => !app.hidden)
      .forEach((app) => {
        const button = appButton(app, drawerGridEl);
        button.dataset.appName = app.name.toLowerCase();
        drawerAppButtons.push(button);
      });
    if (drawerSearchInputEl) filterDrawerApps();
  }

  function buildAppDrawer() {
    drawerEl = el('div', '', null, screenEl);
    drawerEl.id = 'app-drawer';
    drawerEl.setAttribute('aria-label', 'Список приложений');

    const handle = el('button', 'drawer-handle', null, drawerEl);
    handle.type = 'button';
    handle.setAttribute('aria-label', 'Закрыть список приложений');
    let dragStartY = null;
    let dragDistance = 0;
    handle.addEventListener('pointerdown', (event) => {
      dragStartY = event.clientY;
      dragDistance = 0;
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (dragStartY == null) return;
      dragDistance = Math.max(0, event.clientY - dragStartY);
      drawerEl.style.transition = 'none';
      drawerEl.style.transform = 'translateY(' + dragDistance + 'px)';
    });
    handle.addEventListener('pointerup', () => {
      drawerEl.style.transition = '';
      drawerEl.style.transform = '';
      if (dragDistance > 80) closeAppDrawer();
      dragStartY = null;
    });
    handle.addEventListener('pointercancel', () => {
      drawerEl.style.transition = '';
      drawerEl.style.transform = '';
      dragStartY = null;
    });
    handle.onclick = () => {
      if (dragDistance <= 10) closeAppDrawer();
      dragDistance = 0;
    };

    const head = el('div', 'drawer-head', null, drawerEl);
    el('div', 'drawer-title', 'Приложения', head);
    drawerCountEl = el('div', 'drawer-count', '', head);

    const searchField = el('div', 'search-field drawer-search', null, drawerEl);
    icon('search', searchField);
    drawerSearchInputEl = el('input', '', null, searchField);
    drawerSearchInputEl.type = 'text';
    drawerSearchInputEl.placeholder = 'Поиск приложений';
    drawerSearchInputEl.setAttribute('aria-label', 'Поиск приложений');
    drawerClearButtonEl = el('button', 'search-clear', '✕', searchField);
    drawerClearButtonEl.type = 'button';
    drawerClearButtonEl.setAttribute('aria-label', 'Очистить поиск');
    drawerClearButtonEl.onclick = () => {
      drawerSearchInputEl.value = '';
      filterDrawerApps();
      drawerSearchInputEl.focus();
    };
    drawerSearchInputEl.oninput = filterDrawerApps;

    drawerGridEl = el('div', 'apps-grid', null, drawerEl);
    drawerEmptyEl = el('div', 'apps-empty', null, drawerEl);
    icon('search_off', drawerEmptyEl);
    el('div', '', 'Ничего не найдено', drawerEmptyEl);

    rebuildDrawerApps();
  }

  function openAppDrawer() {
    if (screenState !== 'on' || currentAppId || drawerOpen || homeEditMode) return;
    drawerOpen = true;
    drawerSearchInputEl.value = '';
    filterDrawerApps();
    drawerEl.classList.add('open');
    syncStatusBar();
  }

  function closeAppDrawer() {
    if (!drawerOpen) return;
    drawerOpen = false;
    drawerEl.classList.remove('open');
    drawerEl.style.transform = '';
    drawerEl.style.transition = '';
    syncStatusBar();
  }

  function getSetting(key) {
    return load('settings', {})[key];
  }

  function setSetting(key, value) {
    const settingsState = load('settings', {});
    settingsState[key] = value;
    save('settings', settingsState);
    renderShadeTiles();
    if (currentAppId === 'settings') renderCurrent();
  }

  function brightnessValue() {
    return 100 - (load('themes', {}).dim || 0);
  }

  function setBrightness(value) {
    const themesState = load('themes', {});
    themesState.dim = 100 - value;
    save('themes', themesState);
    screenEl.style.filter = 'brightness(' + value + '%)';
  }

  const shadeTiles = [
    { key: 'wifi', label: 'Wi-Fi', iconName: 'wifi', settingKey: 'wifi' },
    { key: 'bluetooth', label: 'Bluetooth', iconName: 'bluetooth', settingKey: 'bt' },
    { key: 'mobile', label: 'Моб. сеть', iconName: 'signal_cellular_alt', settingKey: 'net' },
    { key: 'hotspot', label: 'Точка доступа', iconName: 'wifi_tethering', settingKey: 'ap' },
    { key: 'airplane', label: 'Самолет', iconName: 'flight' },
    { key: 'flashlight', label: 'Фонарик', iconName: 'flash_on' },
  ];

  function shadeState() {
    return load('quicksettings', { volume: 65 });
  }

  function isShadeTileOn(tile) {
    const state = shadeState();
    if (tile.key === 'airplane') return !!state.airplane;
    if (tile.key === 'flashlight') return !!state.flashlight;
    if (state.airplane) return false;
    return !!getSetting(tile.settingKey);
  }

  function toggleShadeTile(tile) {
    const state = shadeState();
    if (tile.settingKey) {
      if (state.airplane) {
        toast('Выключите режим самолета');
        return;
      }
      setSetting(tile.settingKey, !getSetting(tile.settingKey));
      return;
    }
    if (tile.key === 'airplane') {
      state.airplane = !state.airplane;
      save('quicksettings', state);
      renderShadeTiles();
      return;
    }
    if (tile.key === 'flashlight') {
      state.flashlight = !state.flashlight;
      save('quicksettings', state);
      renderShadeTiles();
      toast(state.flashlight ? 'Фонарик включен (симуляция)' : 'Фонарик выключен');
    }
  }

  function setStatusIcon(element, materialName) {
    element.className = 'ph ph-' + (ICON_MAP[materialName] || 'square') + ' ph-fill';
  }

  function syncStatusIcons() {
    const state = shadeState();
    if (state.airplane) {
      setStatusIcon(statusSignalIconEl, 'flight');
      statusSignalIconEl.style.display = '';
      setStatusIcon(statusWifiIconEl, 'wifi_off');
    } else if (getSetting('net')) {
      setStatusIcon(statusSignalIconEl, 'signal_cellular_alt');
      statusSignalIconEl.style.display = '';
      setStatusIcon(statusWifiIconEl, getSetting('wifi') ? 'wifi' : 'wifi_off');
    } else {
      statusSignalIconEl.style.display = 'none';
      setStatusIcon(statusWifiIconEl, getSetting('wifi') ? 'wifi' : 'wifi_off');
    }
    statusBatteryTextEl.textContent = String(Math.round(batteryState.level * 100));
  }

  function renderShadeTiles() {
    if (!shadeEl) return;
    shadeTiles.forEach((tile) => {
      const button = shadeTileButtons.get(tile.key);
      if (!button) return;
      const on = isShadeTileOn(tile);
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', String(on));
      const tileIcon = button.querySelector('.ph');
      if (tileIcon) tileIcon.classList.toggle('ph-fill', on);
    });
    if (brightnessSliderEl) brightnessSliderEl.value = brightnessValue();
    if (volumeSliderEl) volumeSliderEl.value = shadeState().volume ?? 65;
    syncStatusIcons();
  }

  function notificationCard(parent, appName, body, time, iconName, iconSvg, claudeIcon) {
    const card = el('div', 'notification-card', null, parent);
    const iconBox = el('span', 'notification-icon' + (claudeIcon ? ' notification-icon--claude' : ''), null, card);
    if (iconSvg) {
      iconBox.innerHTML = iconSvg;
    } else {
      icon(iconName, iconBox).classList.add('ph-fill');
    }
    const textBox = el('div', 'notification-text', null, card);
    const head = el('div', 'notification-head', null, textBox);
    el('span', 'notification-app', appName, head);
    el('span', 'notification-time', time, head);
    el('div', 'notification-body', body, textBox);
  }

  function buildQuickSettings() {
    shadeEl = el('section', '', null, screenEl);
    shadeEl.id = 'quick-settings';
    shadeEl.setAttribute('aria-label', 'Быстрые настройки');

    const handle = el('button', 'shade-handle', null, shadeEl);
    handle.type = 'button';
    handle.setAttribute('aria-label', 'Закрыть быстрые настройки');
    handle.onclick = () => closeShade();

    const tiles = el('div', 'shade-tiles', null, shadeEl);
    shadeTiles.forEach((tile) => {
      const button = el('button', 'quick-tile', null, tiles);
      button.type = 'button';
      const iconBox = el('span', 'quick-tile-icon', null, button);
      icon(tile.iconName, iconBox);
      el('span', 'quick-tile-label', tile.label, button);
      button.onclick = () => toggleShadeTile(tile);
      shadeTileButtons.set(tile.key, button);
    });

    const brightnessRow = el('div', 'shade-slider-row', null, shadeEl);
    icon('light_mode', brightnessRow);
    brightnessSliderEl = el('input', 'slider', null, brightnessRow);
    brightnessSliderEl.type = 'range';
    brightnessSliderEl.min = 30;
    brightnessSliderEl.max = 100;
    brightnessSliderEl.setAttribute('aria-label', 'Яркость экрана');
    brightnessSliderEl.oninput = () => setBrightness(+brightnessSliderEl.value);

    const volumeRow = el('div', 'shade-slider-row', null, shadeEl);
    icon('volume_up', volumeRow);
    volumeSliderEl = el('input', 'slider', null, volumeRow);
    volumeSliderEl.type = 'range';
    volumeSliderEl.min = 0;
    volumeSliderEl.max = 100;
    volumeSliderEl.setAttribute('aria-label', 'Громкость');
    volumeSliderEl.oninput = () => {
      const state = shadeState();
      state.volume = +volumeSliderEl.value;
      save('quicksettings', state);
    };
    volumeSliderEl.onchange = () => toast('Громкость: ' + volumeSliderEl.value + '%');

    const sectionHead = el('div', 'shade-section-head', null, shadeEl);
    el('span', 'shade-section-title', 'Уведомления', sectionHead);
    const clearButton = el('button', 'shade-clear', 'Очистить', sectionHead);
    clearButton.type = 'button';
    clearButton.onclick = () => {
      const state = shadeState();
      state.cleared = true;
      save('quicksettings', state);
      notificationsListEl.replaceChildren();
      el('div', 'notification-card', 'Нет новых уведомлений', notificationsListEl);
      toast('Уведомления очищены');
    };

    notificationsListEl = el('div', '', null, shadeEl);
    notificationsListEl.style.display = 'flex';
    notificationsListEl.style.flexDirection = 'column';
    notificationsListEl.style.gap = '10px';
    const claudeApp = apps.claude;
    notificationCard(
      notificationsListEl,
      'Claude',
      'Готово: проверьте последние ответы.',
      'сейчас',
      'chat',
      claudeApp && claudeApp.iconSvg ? claudeApp.iconSvg : '',
      true,
    );
    notificationCard(
      notificationsListEl,
      'PuUI',
      'Смахните вниз от верхней строки, чтобы снова открыть шторку.',
      '1 мин назад',
      'smartphone',
      '',
      false,
    );
    if (shadeState().cleared) {
      notificationsListEl.replaceChildren();
      el('div', 'notification-card', 'Нет новых уведомлений', notificationsListEl);
    }

    const hint = el('div', 'shade-hint', 'Свайп вверх - закрыть · Wi-Fi и Bluetooth связаны с настройками', shadeEl);
    hint.style.flex = 'none';

    renderShadeTiles();
  }

  function setShadeOpen(open) {
    shadeOpen = open;
    shadeEl.classList.toggle('open', open);
    shadeEl.style.transform = '';
    shadeEl.style.transition = '';
    syncStatusBar();
  }

  function openShade() {
    if (screenState !== 'on') return;
    renderShadeTiles();
    setShadeOpen(true);
  }

  function closeShade() {
    if (!shadeOpen) return;
    setShadeOpen(false);
  }

  let wallHue = 30;
  const themeState = { hue: 30, darkMix: 1 };
  let themeAnimationFrame = 0;

  function lerp(from, to, amount) {
    return from + (to - from) * amount;
  }

  function hslPart(part, lightPart, lightAmount) {
    return {
      saturation: lerp(part.saturation, lightPart.saturation, lightAmount),
      lightness: lerp(part.lightness, lightPart.lightness, lightAmount),
    };
  }

  function applyThemeValues(hue, darkMix) {
    const lightAmount = 1 - darkMix;
    const darkPalette = {
      primary: { saturation: 60, lightness: 74 },
      onPrimary: { saturation: 70, lightness: 12 },
      container: { saturation: 45, lightness: 24 },
      container2: { saturation: 25, lightness: 19 },
      surface: { saturation: 20, lightness: 8 },
      on: { saturation: 20, lightness: 93 },
      glass: { saturation: 18, lightness: 13, alpha: 0.6 },
    };
    const lightPalette = {
      primary: { saturation: 65, lightness: 26 },
      onPrimary: { saturation: 0, lightness: 100 },
      container: { saturation: 60, lightness: 82 },
      container2: { saturation: 40, lightness: 90 },
      surface: { saturation: 40, lightness: 96 },
      on: { saturation: 30, lightness: 10 },
      glass: { saturation: 40, lightness: 96, alpha: 0.8 },
    };
    const names = {
      primary: '--pri',
      onPrimary: '--onpri',
      container: '--con',
      container2: '--con2',
      surface: '--sur',
      on: '--on',
    };

    for (const key in names) {
      const part = hslPart(darkPalette[key], lightPalette[key], lightAmount);
      osEl.style.setProperty(names[key], 'hsl(' + hue + ' ' + part.saturation + '% ' + part.lightness + '%)');
    }

    const glass = hslPart(darkPalette.glass, lightPalette.glass, lightAmount);
    const glassAlpha = lerp(darkPalette.glass.alpha, lightPalette.glass.alpha, lightAmount);
    osEl.style.setProperty('--glass', 'hsl(' + hue + ' ' + glass.saturation + '% ' + glass.lightness + '% / ' + glassAlpha + ')');
    osEl.style.setProperty(
      '--line',
      'rgb(' + Math.round(lerp(255, 20, lightAmount)) + ' ' + Math.round(lerp(255, 20, lightAmount)) + ' ' + Math.round(lerp(255, 20, lightAmount)) + ' / ' + lerp(0.12, 0.14, lightAmount) + ')',
    );
    osEl.style.setProperty('--h', String(hue));
    osEl.style.setProperty('--dark-mix', String(darkMix));
  }

  function theme(requestedHue, dark, instant = false) {
    const desiredHue = requestedHue < 0 ? wallHue : requestedHue;
    const targetDarkMix = dark ? 1 : 0;
    save('theme2', { h: requestedHue, dark });

    const startHue = themeState.hue;
    const startDarkMix = themeState.darkMix;
    const delta = ((desiredHue - startHue + 540) % 360) - 180;
    const targetHue = startHue + delta;

    cancelAnimationFrame(themeAnimationFrame);
    if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      themeState.hue = targetHue;
      themeState.darkMix = targetDarkMix;
      applyThemeValues(targetHue, targetDarkMix);
      return;
    }

    const startedAt = performance.now();
    const duration = 650;
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      themeState.hue = lerp(startHue, targetHue, eased);
      themeState.darkMix = lerp(startDarkMix, targetDarkMix, eased);
      applyThemeValues(themeState.hue, themeState.darkMix);
      if (progress < 1) {
        themeAnimationFrame = requestAnimationFrame(step);
      } else {
        themeState.hue = targetHue;
        themeState.darkMix = targetDarkMix;
        applyThemeValues(targetHue, targetDarkMix);
      }
    };
    themeAnimationFrame = requestAnimationFrame(step);
  }

  function detectWallpaperHue(src) {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 40;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, 40, 40);
      const data = context.getImageData(0, 0, 40, 40).data;
      const bins = Array(36).fill(0);
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const max = Math.max(r, g, b);
        const spread = max - Math.min(r, g, b);
        if (spread < 0.12) continue;
        let hue;
        if (max === r) hue = ((g - b) / spread + 6) % 6;
        else if (max === g) hue = (b - r) / spread + 2;
        else hue = (r - g) / spread + 4;
        bins[Math.floor(hue * 6) % 36] += spread * max;
      }
      wallHue = bins.indexOf(Math.max(...bins)) * 10 + 5;
      const saved = load('theme2', { h: -1, dark: true });
      theme(saved.h, saved.dark);
    };
    image.src = src;
  }

  function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  const WALLPAPER_PRESETS = [
    { id: 'sunset', name: 'Закат', hue: 18, css: 'linear-gradient(165deg, #3b1d5e 0%, #b83a5e 45%, #f2994a 80%, #f7c873 100%)' },
    { id: 'ocean', name: 'Океан', hue: 205, css: 'linear-gradient(170deg, #062a4d 0%, #0e6ba8 55%, #36c5c0 100%)' },
    { id: 'mint', name: 'Мята', hue: 158, css: 'linear-gradient(160deg, #074f3c 0%, #12a37a 60%, #a8e6a3 100%)' },
    { id: 'graphite', name: 'Графит', hue: 222, css: 'linear-gradient(165deg, #111318 0%, #2b3038 55%, #4b5563 100%)' },
    { id: 'clay', name: 'Глина', hue: 16, css: 'linear-gradient(160deg, #5c2e1f 0%, #d97757 60%, #f2c14e 100%)' },
    { id: 'night', name: 'Ночь', hue: 228, css: 'radial-gradient(circle at 70% 20%, #33415e 0%, #141a28 45%, #07090f 100%)' },
  ];

  function wallpaperImageSrc(choice) {
    if (choice.kind === 'photo') return choice.src;
    if (choice.kind === 'default') return window.WALLPAPER || '';
    return '';
  }

  function applyWallpaperChoice(choice) {
    currentWallpaperChoice = choice;
    save('wallpaperChoice', choice);
    if (choice.kind === 'gradient') {
      screenEl.style.background = choice.css;
    } else {
      const src = wallpaperImageSrc(choice);
      if (src) {
        screenEl.style.background =
          'linear-gradient(rgb(0 0 0 / 33%), rgb(0 0 0 / 33%)), url("' + src + '") center / cover';
        if (screenTextureOn && window.Phone3D) window.Phone3D.setScreenOn(true, src);
      }
    }
    updateWallpaperPickerSelection();

    const savedTheme = load('theme2', { h: -1, dark: true });
    if (savedTheme.h < 0) {
      if (choice.kind === 'gradient') {
        if (choice.hue != null) wallHue = choice.hue;
        theme(-1, savedTheme.dark);
      } else {
        const src = wallpaperImageSrc(choice);
        if (src) detectWallpaperHue(src);
      }
    }
  }

  function updateWallpaperPickerSelection() {
    if (!wallpaperGridEl) return;
    wallpaperGridEl.querySelectorAll('.wallpaper-option[data-choice-id]').forEach((button) => {
      const preset = WALLPAPER_PRESETS.find((item) => item.id === button.dataset.choiceId);
      const selected = currentWallpaperChoice.kind === 'gradient' && preset && preset.css === currentWallpaperChoice.css;
      button.classList.toggle('selected', selected);
    });
    const defaultButton = wallpaperGridEl.querySelector('[data-choice-id="default"]');
    if (defaultButton) defaultButton.classList.toggle('selected', currentWallpaperChoice.kind === 'default');
    if (wallpaperUploadButtonEl) {
      const isPhoto = currentWallpaperChoice.kind === 'photo';
      wallpaperUploadButtonEl.classList.toggle('selected', isPhoto);
      wallpaperUploadButtonEl.classList.toggle('has-photo', isPhoto);
      const preview = wallpaperUploadButtonEl.querySelector('.wallpaper-preview');
      if (preview) preview.style.backgroundImage = isPhoto ? 'url("' + currentWallpaperChoice.src + '")' : '';
    }
  }

  function closeWallpaperPicker() {
    if (!wallpaperPickerEl) return;
    wallpaperPickerEl.classList.remove('open');
    syncStatusBar();
  }

  function openWallpaperPicker() {
    if (!wallpaperPickerEl) return;
    updateWallpaperPickerSelection();
    wallpaperPickerEl.classList.add('open');
    syncStatusBar();
  }

  function handleWallpaperFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      toast('Выберите файл изображения');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const maxSize = 1080;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      const src = canvas.toDataURL('image/jpeg', 0.85);
      applyWallpaperChoice({ kind: 'photo', src, name: file.name });
      closeWallpaperPicker();
      toast('Обои обновлены');
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      toast('Не удалось открыть фото');
    };
    image.src = objectUrl;
  }

  function buildWallpaperPicker() {
    wallpaperPickerEl = el('section', 'sheet-screen', null, screenEl);
    wallpaperPickerEl.id = 'wallpaper-picker';
    wallpaperPickerEl.setAttribute('aria-label', 'Выбор обоев');

    const head = el('div', 'sheet-head', null, wallpaperPickerEl);
    const backButton = el('button', 'sheet-icon-button', null, head);
    backButton.type = 'button';
    backButton.setAttribute('aria-label', 'Назад');
    icon('arrow_back', backButton);
    backButton.onclick = closeWallpaperPicker;
    el('div', 'sheet-title', 'Обои', head);

    const fileInput = el('input', '', null, wallpaperPickerEl);
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    fileInput.setAttribute('aria-label', 'Загрузить фото с устройства');
    fileInput.onchange = () => {
      handleWallpaperFile(fileInput.files[0]);
      fileInput.value = '';
    };

    wallpaperGridEl = el('div', 'wallpaper-grid', null, wallpaperPickerEl);

    wallpaperUploadButtonEl = el('button', 'wallpaper-option wallpaper-upload', null, wallpaperGridEl);
    wallpaperUploadButtonEl.type = 'button';
    const uploadPreview = el('span', 'wallpaper-preview', null, wallpaperUploadButtonEl);
    uploadPreview.style.display = 'none';
    icon('photo_library', wallpaperUploadButtonEl);
    el('span', '', 'Загрузить фото', wallpaperUploadButtonEl);
    wallpaperUploadButtonEl.onclick = () => fileInput.click();

    const defaultOption = el('button', 'wallpaper-option', null, wallpaperGridEl);
    defaultOption.type = 'button';
    defaultOption.dataset.choiceId = 'default';
    const defaultPreview = el('span', 'wallpaper-preview', null, defaultOption);
    if (window.WALLPAPER) defaultPreview.style.backgroundImage = 'url("' + window.WALLPAPER + '")';
    el('span', 'wallpaper-label', 'Стандартные', defaultOption);
    const defaultCheck = el('span', 'wallpaper-check', null, defaultOption);
    icon('check', defaultCheck);
    defaultOption.onclick = () => {
      applyWallpaperChoice({ kind: 'default' });
      closeWallpaperPicker();
      toast('Обои: Стандартные');
    };

    WALLPAPER_PRESETS.forEach((preset) => {
      const option = el('button', 'wallpaper-option', null, wallpaperGridEl);
      option.type = 'button';
      option.dataset.choiceId = preset.id;
      const preview = el('span', 'wallpaper-preview', null, option);
      preview.style.backgroundImage = preset.css;
      el('span', 'wallpaper-label', preset.name, option);
      const check = el('span', 'wallpaper-check', null, option);
      icon('check', check);
      option.onclick = () => {
        applyWallpaperChoice({ kind: 'gradient', id: preset.id, hue: preset.hue, css: preset.css });
        closeWallpaperPicker();
        toast('Обои: ' + preset.name);
      };
    });

    updateWallpaperPickerSelection();
  }

  const WIDGET_TYPES = [
    { type: 'clock', name: 'Часы', description: 'Время, дата и приветствие', sizeLabel: '4 x 2', colSpan: 4, rowSpan: 2 },
    { type: 'battery', name: 'Батарея', description: 'Процент заряда, состояние и кольцо прогресса', sizeLabel: '4 x 2', colSpan: 4, rowSpan: 2 },
    { type: 'memory', name: 'Память', description: 'Оперативная память и хранилище устройства', sizeLabel: '4 x 2', colSpan: 4, rowSpan: 2 },
    { type: 'calendar', name: 'Календарь', description: 'Сегодня, неделя или месяц целиком', sizeLabel: '4 x 3', colSpan: 4, rowSpan: 3 },
    { type: 'music', name: 'Музыка', description: 'Плеер с треками и обложкой', sizeLabel: '4 x 2', colSpan: 4, rowSpan: 2 },
  ];

  function defaultHomeWidgets() {
    return [{ instanceId: 'clock-default', type: 'clock', col: 0, row: 0, colSpan: 4, rowSpan: 2 }];
  }

  function normalizeWidget(item) {
    if (item.colSpan != null) {
      return {
        instanceId: item.instanceId,
        type: item.type,
        col: clampNumber(Math.round(item.col || 0), 0, 3),
        row: Math.max(0, Math.round(item.row || 0)),
        colSpan: clampNumber(Math.round(item.colSpan || 4), 1, 4),
        rowSpan: clampNumber(Math.round(item.rowSpan || 2), 1, 6),
      };
    }
    return {
      instanceId: item.instanceId,
      type: item.type,
      col: clampNumber(Math.round((item.x || 0) * 4), 0, 3),
      row: Math.max(0, Math.round((item.y || 0) * 6)),
      colSpan: clampNumber(Math.round((item.w || 1) * 4), 1, 4),
      rowSpan: clampNumber(Math.round((item.h || 0.3) * 6), 1, 6),
    };
  }

  function loadHomeWidgets() {
    const saved = load('homeWidgets', null);
    return Array.isArray(saved) ? saved.map(normalizeWidget) : defaultHomeWidgets();
  }

  let homeWidgets = loadHomeWidgets();

  function saveHomeWidgets() {
    save('homeWidgets', homeWidgets);
  }

  function gridMetrics() {
    const cell = homeCanvasEl && homeCanvasEl.clientWidth ? homeCanvasEl.clientWidth / 4 : 90;
    const rows = homeCanvasEl && homeCanvasEl.clientHeight
      ? Math.max(1, Math.floor(homeCanvasEl.clientHeight / cell))
      : 6;
    return { cell, rows };
  }

  function applyWidgetBox(widgetEl, instance, cell) {
    const gap = 4;
    widgetEl.style.left = (instance.col * cell + gap) + 'px';
    widgetEl.style.top = (instance.row * cell + gap) + 'px';
    widgetEl.style.width = Math.max(40, instance.colSpan * cell - gap * 2) + 'px';
    widgetEl.style.height = Math.max(40, instance.rowSpan * cell - gap * 2) + 'px';
  }

  function widgetSizeClassForHeight(heightPx) {
    if (heightPx < 110) return 'widget-size-s';
    if (heightPx < 170) return 'widget-size-m';
    return 'widget-size-l';
  }

  function updateWidgetSizeClass(widgetEl, instance) {
    widgetEl.classList.remove('widget-size-s', 'widget-size-m', 'widget-size-l');
    let sizeClass;
    if (instance && instance.rowSpan != null) {
      sizeClass = instance.rowSpan <= 1 ? 'widget-size-s' : instance.rowSpan === 2 ? 'widget-size-m' : 'widget-size-l';
    } else {
      sizeClass = widgetSizeClassForHeight(widgetEl.clientHeight || 100);
    }
    widgetEl.classList.add(sizeClass);
    const width = widgetEl.clientWidth || 999;
    widgetEl.classList.toggle('widget-narrow', width < 190);
    widgetEl.classList.toggle('widget-tiny', width < 120);
  }

  function buildClockWidgetContent(parent) {
    el('span', 'widget-clock-time', currentTimeString(), parent);
    el('span', 'widget-clock-date', currentDateString(), parent);
    const name = load('name', '');
    el('span', 'widget-clock-greeting', name ? 'Привет, ' + name : 'Хорошего дня', parent);
  }

  function buildBatteryWidgetContent(parent) {
    const row = el('div', 'widget-battery-row', null, parent);
    const ring = el('div', 'widget-ring', null, row);
    const percent = Math.round(batteryState.level * 100);
    const offset = (163.36 * (1 - batteryState.level)).toFixed(1);
    ring.innerHTML =
      '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<circle cx="32" cy="32" r="26" fill="none" stroke-width="6" style="stroke:color-mix(in srgb, var(--on) 16%, transparent)"/>' +
      '<circle class="battery-ring-fill" cx="32" cy="32" r="26" fill="none" stroke-width="6" stroke-linecap="round" ' +
      'stroke-dasharray="163.36" stroke-dashoffset="' + offset + '" style="stroke:var(--pri)"/>' +
      '</svg>';
    const main = el('div', 'widget-battery-main', null, row);
    el('div', 'widget-battery-percent battery-widget-percent', String(percent) + '%', main);
    const bar = el('div', 'widget-bar', null, main);
    const fill = el('div', 'widget-bar-fill battery-widget-bar-fill', null, bar);
    fill.style.width = percent + '%';
    el('div', 'widget-detail battery-widget-state', batteryState.charging ? 'Заряжается' : 'Разряжается', main);
    el('div', 'widget-detail widget-battery-mah battery-widget-mah', '', main);
  }

  function buildMemoryWidgetContent(parent) {
    const title = el('div', 'widget-memory-title', null, parent);
    icon('memory', title);
    el('span', '', 'Память', title);

    const ramLine = el('div', 'widget-memory-line widget-memory-ram-row', null, parent);
    el('span', '', 'Оперативная', ramLine);
    el('span', 'memory-ram-text', '…', ramLine);
    const ramBar = el('div', 'widget-bar widget-memory-ram-bar', null, parent);
    const ramFill = el('div', 'widget-bar-fill', null, ramBar);
    ramFill.style.width = '58%';

    const storageLine = el('div', 'widget-memory-line', null, parent);
    el('span', '', 'Накопитель', storageLine);
    el('span', 'memory-storage-text', '…', storageLine);
    const storageBar = el('div', 'widget-bar', null, parent);
    el('div', 'widget-bar-fill memory-storage-bar-fill', null, storageBar);

    const freeLine = el('div', 'widget-detail widget-memory-free memory-free-text', '', parent);
    freeLine.style.marginTop = '8px';
  }

  function buildCalendarWidgetContent(parent) {
    const today = new Date();
    const head = el('div', 'widget-calendar-head', null, parent);
    el('span', 'widget-calendar-title', today.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }), head);
    el('span', 'widget-calendar-today-text', 'сегодня', head);

    const dayWrap = el('div', 'widget-calendar-day-wrap', null, parent);
    el('span', 'widget-calendar-day-num', String(today.getDate()), dayWrap);
    el('span', 'widget-calendar-date-text', currentDateString(), dayWrap);

    const week = el('div', 'widget-calendar-week', null, parent);
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const weekdayLetters = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    for (let i = 0; i < 7; i++) {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      const cell = el('div', '', null, week);
      const letter = el('div', 'weekday-letter', weekdayLetters[i], cell);
      letter.style.opacity = '0.55';
      letter.style.fontSize = '11px';
      const isToday = day.toDateString() === today.toDateString();
      const number = el('div', 'day-cell', String(day.getDate()), cell);
      number.style.padding = '6px 0';
      number.style.borderRadius = '50%';
      if (isToday) {
        number.style.background = 'var(--pri)';
        number.style.color = 'var(--onpri)';
        number.style.fontWeight = '700';
      }
    }

    const monthGrid = el('div', 'widget-calendar-month-grid', null, parent);
    const grid = el('div', 'widget-calendar-grid', null, monthGrid);
    weekdayLetters.forEach((letter) => el('span', 'weekday-letter', letter, grid));
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    for (let i = 0; i < offset; i++) el('span', 'day-cell', '', grid);
    for (let day = 1; day <= daysInMonth; day++) {
      el('span', 'day-cell' + (day === today.getDate() ? ' today' : ''), String(day), grid);
    }
  }

  const MUSIC_TRACKS = [
    { title: 'Неоновый город', artist: 'Vector Seven', duration: 214, gradient: 'linear-gradient(135deg, #7c3aed, #2563eb)' },
    { title: 'Утро в городе', artist: 'Dawn Collective', duration: 187, gradient: 'linear-gradient(135deg, #f59e0b, #ec4899)' },
    { title: 'Пластик и стекло', artist: 'Monokle', duration: 243, gradient: 'linear-gradient(135deg, #0ea5e9, #10b981)' },
  ];

  function formatTrackTime(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds || 0));
    return Math.floor(safe / 60) + ':' + String(safe % 60).padStart(2, '0');
  }

  function musicStateFor(instanceId) {
    const states = load('musicPlayer', {});
    if (!states[instanceId]) {
      states[instanceId] = { track: 0, playing: false, progress: 0 };
      save('musicPlayer', states);
    }
    return states[instanceId];
  }

  function saveMusicState(instanceId, state) {
    const states = load('musicPlayer', {});
    states[instanceId] = state;
    save('musicPlayer', states);
  }

  function refreshMusicWidget(widgetEl) {
    [...widgetEl.children].forEach((child) => {
      if (!child.classList.contains('widget-delete') && !child.classList.contains('widget-resize')) child.remove();
    });
    renderWidgetContent('music', widgetEl);
  }

  function updateMusicWidgets() {
    const states = load('musicPlayer', {});
    let changed = false;
    Object.entries(states).forEach(([, state]) => {
      if (!state.playing) return;
      state.progress = (state.progress || 0) + 2;
      const track = MUSIC_TRACKS[state.track] || MUSIC_TRACKS[0];
      if (state.progress >= track.duration) {
        state.track = (state.track + 1) % MUSIC_TRACKS.length;
        state.progress = 0;
      }
      changed = true;
    });
    if (!changed) return;
    save('musicPlayer', states);
    document.querySelectorAll('.home-widget.is-music').forEach((widgetEl) => refreshMusicWidget(widgetEl));
  }

  function buildMusicWidgetContent(parent) {
    const instanceId = parent.dataset.instanceId || 'preview';
    const state = musicStateFor(instanceId);
    const track = MUSIC_TRACKS[state.track] || MUSIC_TRACKS[0];
    parent.classList.toggle('playing', !!state.playing);

    const main = el('div', 'music-widget-main', null, parent);
    const cover = el('div', 'music-cover', null, main);
    cover.style.background = track.gradient;
    icon('music_note', cover);
    const side = el('div', 'music-side', null, main);
    const meta = el('div', 'music-meta', null, side);
    el('div', 'music-title', track.title, meta);
    el('div', 'music-artist', track.artist, meta);
    const visualizer = el('div', 'music-visualizer', null, meta);
    for (let i = 0; i < 5; i++) el('span', '', null, visualizer);
    visualizer.setAttribute('aria-hidden', 'true');

    const togglePlay = () => {
      state.playing = !state.playing;
      saveMusicState(instanceId, state);
      refreshMusicWidget(parent);
    };
    const skip = (direction) => {
      state.track = (state.track + direction + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
      state.progress = 0;
      saveMusicState(instanceId, state);
      refreshMusicWidget(parent);
    };

    const inlinePlay = el('button', 'music-play-btn music-play-btn--inline', null, main);
    inlinePlay.type = 'button';
    inlinePlay.setAttribute('aria-label', state.playing ? 'Пауза' : 'Играть');
    icon(state.playing ? 'pause' : 'play_arrow', inlinePlay).classList.add('ph-fill');
    inlinePlay.onclick = (event) => {
      event.stopPropagation();
      togglePlay();
    };

    const progressWrap = el('div', 'music-progress-wrap', null, side);
    const bar = el('div', 'widget-bar', null, progressWrap);
    const fill = el('div', 'widget-bar-fill', null, bar);
    fill.style.width = Math.min(100, (state.progress / track.duration) * 100) + '%';
    el('span', 'music-progress-knob', null, fill);
    const times = el('div', 'music-times', null, progressWrap);
    el('span', '', formatTrackTime(state.progress), times);
    el('span', '', formatTrackTime(track.duration), times);

    const controls = el('div', 'music-controls', null, side);
    const prevButton = el('button', 'music-control-btn', null, controls);
    prevButton.type = 'button';
    prevButton.setAttribute('aria-label', 'Предыдущий трек');
    icon('skip_previous', prevButton);
    prevButton.onclick = (event) => {
      event.stopPropagation();
      skip(-1);
    };
    const playButton = el('button', 'music-play-btn', null, controls);
    playButton.type = 'button';
    playButton.setAttribute('aria-label', state.playing ? 'Пауза' : 'Играть');
    icon(state.playing ? 'pause' : 'play_arrow', playButton).classList.add('ph-fill');
    playButton.onclick = (event) => {
      event.stopPropagation();
      togglePlay();
    };
    const nextButton = el('button', 'music-control-btn', null, controls);
    nextButton.type = 'button';
    nextButton.setAttribute('aria-label', 'Следующий трек');
    icon('skip_next', nextButton);
    nextButton.onclick = (event) => {
      event.stopPropagation();
      skip(1);
    };
  }

  function renderWidgetContent(type, widgetEl) {
    if (type === 'clock') buildClockWidgetContent(widgetEl);
    else if (type === 'battery') buildBatteryWidgetContent(widgetEl);
    else if (type === 'memory') buildMemoryWidgetContent(widgetEl);
    else if (type === 'calendar') buildCalendarWidgetContent(widgetEl);
    else if (type === 'music') buildMusicWidgetContent(widgetEl);
  }

  function updateBatteryWidgets() {
    const percent = Math.round(batteryState.level * 100);
    document.querySelectorAll('.battery-widget-percent').forEach((element) => {
      element.textContent = percent + '%';
    });
    document.querySelectorAll('.battery-widget-bar-fill').forEach((element) => {
      element.style.width = percent + '%';
    });
    document.querySelectorAll('.battery-ring-fill').forEach((element) => {
      element.style.strokeDashoffset = String(163.36 * (1 - batteryState.level));
    });
    document.querySelectorAll('.battery-widget-state').forEach((element) => {
      element.textContent = batteryState.charging ? 'Заряжается' : 'Разряжается';
    });
    document.querySelectorAll('.battery-widget-mah').forEach((element) => {
      element.textContent = 'Осталось ≈ ' + Math.round(batteryState.level * 5000) + ' мА·ч из 5000';
    });
    syncStatusIcons();
  }

  async function initBattery() {
    if (!navigator.getBattery) {
      updateBatteryWidgets();
      return;
    }
    try {
      const battery = await navigator.getBattery();
      const apply = () => {
        batteryState.level = battery.level;
        batteryState.charging = battery.charging;
        updateBatteryWidgets();
      };
      battery.addEventListener('levelchange', apply);
      battery.addEventListener('chargingchange', apply);
      apply();
    } catch (error) {
      updateBatteryWidgets();
    }
  }

  let memoryInfoPromise = null;

  function formatGigabytes(bytes) {
    const value = bytes / 1e9;
    return (value >= 10 ? Math.round(value) : value.toFixed(1)) + ' ГБ';
  }

  function loadMemoryInfo() {
    if (memoryInfoPromise) return memoryInfoPromise;
    memoryInfoPromise = (async () => {
      const info = {
        ramText: '8 ГБ',
        storageTotalBytes: 256e9,
        storageUsedBytes: 104e9,
      };
      if (navigator.deviceMemory) {
        info.ramText = navigator.deviceMemory >= 1
          ? navigator.deviceMemory + ' ГБ'
          : Math.round(navigator.deviceMemory * 1024) + ' МБ';
      }
      return info;
    })();
    return memoryInfoPromise;
  }

  async function updateMemoryWidgets() {
    const info = await loadMemoryInfo();
    const percent = Math.round(info.storageUsedBytes / info.storageTotalBytes * 100);
    document.querySelectorAll('.memory-ram-text').forEach((element) => {
      element.textContent = info.ramText;
    });
    document.querySelectorAll('.memory-storage-text').forEach((element) => {
      element.textContent = formatGigabytes(info.storageUsedBytes) + ' · ' + percent + '%';
    });
    document.querySelectorAll('.memory-storage-bar-fill').forEach((element) => {
      element.style.width = percent + '%';
    });
    document.querySelectorAll('.memory-free-text').forEach((element) => {
      element.textContent = 'Свободно ' + formatGigabytes(info.storageTotalBytes - info.storageUsedBytes) +
        ' из ' + formatGigabytes(info.storageTotalBytes);
    });
  }

  function attachWidgetInteractions(widgetEl, instance) {
    const deleteButton = el('button', 'widget-delete', null, widgetEl);
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', 'Убрать виджет');
    icon('close', deleteButton);
    deleteButton.onclick = (event) => {
      event.stopPropagation();
      homeWidgets = homeWidgets.filter((item) => item.instanceId !== instance.instanceId);
      saveHomeWidgets();
      renderHomeWidgets();
      toast('Виджет убран с рабочего стола');
    };

    const resizeHandle = el('span', 'widget-resize', null, widgetEl);
    resizeHandle.setAttribute('role', 'img');
    resizeHandle.setAttribute('aria-label', 'Изменить размер виджета');
    icon('open_in_full', resizeHandle);

    let drag = null;

    widgetEl.addEventListener('pointerdown', (event) => {
      if (!homeEditMode) return;
      if (event.target.closest('.widget-delete')) return;
      const isResize = !!event.target.closest('.widget-resize');
      const metrics = gridMetrics();
      const scale = screenEl.clientWidth ? screenEl.getBoundingClientRect().width / screenEl.clientWidth : 1;
      drag = {
        mode: isResize ? 'resize' : 'move',
        startX: event.clientX,
        startY: event.clientY,
        start: { col: instance.col, row: instance.row, colSpan: instance.colSpan, rowSpan: instance.rowSpan },
        cell: metrics.cell * scale,
        rows: metrics.rows,
      };
      widgetEl.setPointerCapture(event.pointerId);
      if (!isResize) widgetEl.classList.add('dragging');
      event.preventDefault();
    });

    widgetEl.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dxCells = (event.clientX - drag.startX) / drag.cell;
      const dyCells = (event.clientY - drag.startY) / drag.cell;
      if (drag.mode === 'move') {
        instance.col = clampNumber(Math.round(drag.start.col + dxCells), 0, 4 - instance.colSpan);
        instance.row = clampNumber(Math.round(drag.start.row + dyCells), 0, Math.max(0, drag.rows - instance.rowSpan));
      } else {
        instance.colSpan = clampNumber(Math.round(drag.start.colSpan + dxCells), 1, 4 - instance.col);
        instance.rowSpan = clampNumber(Math.round(drag.start.rowSpan + dyCells), 1, Math.max(1, drag.rows - instance.row));
      }
      const { cell } = gridMetrics();
      applyWidgetBox(widgetEl, instance, cell);
      updateWidgetSizeClass(widgetEl, instance);
    });

    const finishDrag = () => {
      if (!drag) return;
      drag = null;
      widgetEl.classList.remove('dragging');
      saveHomeWidgets();
      renderHomeWidgets();
    };
    widgetEl.addEventListener('pointerup', finishDrag);
    widgetEl.addEventListener('pointercancel', finishDrag);
  }

  function renderHomeWidgets() {
    if (!homeCanvasEl) return;
    homeCanvasEl.replaceChildren();
    const { cell } = gridMetrics();
    homeWidgets.forEach((instance) => {
      const widgetEl = el('div', 'home-widget is-' + instance.type, null, homeCanvasEl);
      widgetEl.dataset.instanceId = instance.instanceId;
      applyWidgetBox(widgetEl, instance, cell);
      attachWidgetInteractions(widgetEl, instance);
      updateWidgetSizeClass(widgetEl, instance);
      renderWidgetContent(instance.type, widgetEl);
    });
    updateBatteryWidgets();
    updateMemoryWidgets();
  }

  window.addEventListener('resize', () => {
    if (homeCanvasEl && screenState === 'on' && !currentAppId) renderHomeWidgets();
  });

  function addWidget(type) {
    const definition = WIDGET_TYPES.find((item) => item.type === type);
    if (!definition) return;
    const { rows } = gridMetrics();
    let placed = null;
    for (let row = 0; row <= rows - definition.rowSpan && !placed; row++) {
      for (let col = 0; col <= 4 - definition.colSpan; col++) {
        const overlaps = homeWidgets.some((item) =>
          col < item.col + item.colSpan && col + definition.colSpan > item.col &&
          row < item.row + item.rowSpan && row + definition.rowSpan > item.row);
        if (!overlaps) placed = { col, row };
      }
    }
    if (!placed) placed = { col: 0, row: 0 };
    homeWidgets.push({
      instanceId: 'widget-' + Date.now() + '-' + Math.round(Math.random() * 100000),
      type,
      col: placed.col,
      row: placed.row,
      colSpan: definition.colSpan,
      rowSpan: definition.rowSpan,
    });
    saveHomeWidgets();
    renderHomeWidgets();
    closeWidgetPicker();
    toast('Виджет добавлен: ' + definition.name);
  }

  function closeWidgetPicker() {
    if (!widgetPickerEl) return;
    widgetPickerEl.classList.remove('open');
    syncStatusBar();
  }

  function openWidgetPicker() {
    if (!widgetPickerEl) return;
    widgetPickerEl.classList.add('open');
    syncStatusBar();
  }

  function buildWidgetPicker() {
    widgetPickerEl = el('section', 'sheet-screen', null, screenEl);
    widgetPickerEl.id = 'widget-picker';
    widgetPickerEl.setAttribute('aria-label', 'Выбор виджета');

    const head = el('div', 'sheet-head', null, widgetPickerEl);
    const backButton = el('button', 'sheet-icon-button', null, head);
    backButton.type = 'button';
    backButton.setAttribute('aria-label', 'Назад');
    icon('arrow_back', backButton);
    backButton.onclick = closeWidgetPicker;
    el('div', 'sheet-title', 'Виджеты', head);

    const list = el('div', 'widget-picker-list', null, widgetPickerEl);
    const category = el('div', 'widget-picker-category', null, list);
    icon('widgets', category);
    el('span', '', 'Системные виджеты', category);

    WIDGET_TYPES.forEach((definition) => {
      const option = el('button', 'widget-option', null, list);
      option.type = 'button';
      const previewBox = el('span', 'widget-option-preview', null, option);
      const preview = el('div', 'home-widget is-' + definition.type + ' widget-size-s widget-narrow', null, previewBox);
      renderWidgetContent(definition.type, preview);
      const textBox = el('span', 'widget-option-text', null, option);
      el('span', 'widget-option-name', definition.name, textBox);
      el('span', 'widget-option-desc', definition.description, textBox);
      el('span', 'widget-option-desc', definition.sizeLabel + ' · потяните за угол', textBox);
      const addBadge = el('span', 'widget-option-add', null, option);
      icon('add', addBadge);
      option.onclick = () => addWidget(definition.type);
    });
  }

  function closePickerSheets() {
    closeWallpaperPicker();
    closeWidgetPicker();
  }

  function setHomeEditMode(on) {
    homeEditMode = on && screenState === 'on' && !currentAppId;
    screenEl.classList.toggle('home-editing', homeEditMode);
    if (homeEditMode && navigator.vibrate) navigator.vibrate(12);
  }

  function enterHomeEditMode() {
    if (homeEditMode || screenState !== 'on' || currentAppId || drawerOpen || shadeOpen) return;
    setHomeEditMode(true);
  }

  function buildLauncherDock() {
    dockEl = el('section', '', null, screenEl);
    dockEl.id = 'launcher-dock';
    dockEl.setAttribute('aria-label', 'Настройка рабочего стола');

    [
      ['widgets', 'Виджеты', openWidgetPicker],
      ['wallpaper', 'Фон', openWallpaperPicker],
      ['settings', 'Настройки', () => {
        setHomeEditMode(false);
        openApp('settings');
      }],
    ].forEach(([iconName, label, onClick]) => {
      const button = el('button', 'dock-option', null, dockEl);
      button.type = 'button';
      const iconBox = el('span', 'dock-option-icon', null, button);
      icon(iconName, iconBox).classList.add('ph-fill');
      el('span', '', label, button);
      button.onclick = onClick;
    });

    const doneButton = el('button', 'edit-done-button', 'Готово', screenEl);
    doneButton.type = 'button';
    doneButton.onclick = () => setHomeEditMode(false);
  }

  function renderCurrent() {
    mainEl.replaceChildren();
    const win = el('div', 'win', null, mainEl);

    if (currentAppId) {
      const app = apps[currentAppId];
      if (!app.full) {
        const bar = el('div', 'app-bar', null, win);
        const backButton = el('button', '', null, bar);
        backButton.type = 'button';
        backButton.setAttribute('aria-label', 'Назад');
        icon('arrow_back', backButton);
        backButton.onclick = () => openApp(app.parent);
        if (app.id !== 'settings') el('div', 'app-bar-title', app.name, bar);
      }
      try {
        app.render(createKit(win, app.id, renderCurrent));
      } catch (error) {
        el('div', '', 'Ошибка: ' + error.message, win);
      }
      renderShadeTiles();
      return;
    }

    const homeScreen = el('div', 'home-screen', null, win);
    homeCanvasEl = el('div', 'home-canvas', null, homeScreen);
    homeCanvasEl.addEventListener('click', (event) => {
      if (suppressNextCanvasClick) {
        suppressNextCanvasClick = false;
        return;
      }
      if (homeEditMode && !event.target.closest('.home-widget')) setHomeEditMode(false);
    });
    renderHomeWidgets();

    const homeApps = el('div', 'home-apps', null, homeScreen);
    if (apps.claude) appButton(apps.claude, homeApps);
    if (apps.settings) appButton(apps.settings, homeApps);
    Object.values(apps).forEach((app) => {
      if (app.converted) appButton(app, homeApps);
    });

    el('div', 'home-hint', 'Удерживайте пустое место - настройка · Вверх - приложения · Вниз от часов - шторка', homeScreen);
    updateClocks();
  }

  function openApp(id) {
    const active = document.activeElement;
    const fromRect = active && active.getBoundingClientRect ? active.getBoundingClientRect() : null;
    currentAppId = apps[id] ? id : null;
    customStatusSurface = null;
    setHomeEditMode(false);
    closePickerSheets();
    closeAppDrawer();
    renderCurrent();
    mainEl.classList.toggle('inapp', !!currentAppId);
    syncStatusBar();

    const win = mainEl.firstElementChild;
    if (currentAppId && win) {
      const mainRect = mainEl.getBoundingClientRect();
      if (fromRect && fromRect.width < 200) {
        win.style.transformOrigin =
          (fromRect.x + fromRect.width / 2 - mainRect.x) + 'px ' +
          (fromRect.y + fromRect.height / 2 - mainRect.y) + 'px';
      }
      win.animate([
        { transform: 'scale(0.15)', opacity: 0, borderRadius: '80px' },
        { transform: 'none', opacity: 1, borderRadius: '0px' },
      ], { duration: 420, easing: 'cubic-bezier(.05,.7,.1,1)' });
    }
  }

  function handleBack() {
    if (wallpaperPickerEl && wallpaperPickerEl.classList.contains('open')) {
      closeWallpaperPicker();
      return true;
    }
    if (widgetPickerEl && widgetPickerEl.classList.contains('open')) {
      closeWidgetPicker();
      return true;
    }
    if (shadeOpen) {
      setShadeOpen(false);
      return true;
    }
    if (drawerOpen) {
      closeAppDrawer();
      return true;
    }
    if (homeEditMode) {
      setHomeEditMode(false);
      return true;
    }
    if (screenState === 'on' && currentAppId) {
      const app = apps[currentAppId];
      openApp(app && app.parent ? app.parent : null);
      return true;
    }
    return false;
  }

  const introSlides = [
    { iconName: 'waving_hand', title: 'Привет!', text: 'Это PuUI, ваша система.\nНастроим за минуту.', shapeClass: '' },
    { iconName: 'person', title: 'Как вас зовут?', shapeClass: 'intro-shape--circle' },
    { iconName: 'wallpaper', title: 'Чистый стол', text: 'Только обои и док. Все приложения открываются свайпом вверх.', shapeClass: 'intro-shape--squircle' },
    { iconName: 'palette', title: 'Ваш цвет', text: 'В приложении «Тема» выберите акцент и темный или светлый режим.', shapeClass: '' },
    { iconName: 'code', title: 'Своя «Студия»', text: 'Напишите несколько строк и установите собственное приложение.', shapeClass: 'intro-shape--circle' },
    { iconName: 'check', title: '', text: 'Все готово. Приятного пользования.', shapeClass: '' },
  ];

  function renderIntro(stepIndex, fromLeft = false) {
    mainEl.replaceChildren();
    const slide = introSlides[stepIndex];
    const name = load('name', '');

    const intro = el('div', 'intro', null, mainEl);
    const shape = el('div', 'intro-shape ' + slide.shapeClass, null, intro);
    icon(slide.iconName, shape);
    const title = el('h2', 'intro-title', slide.title, intro);

    let nameInput = null;
    if (stepIndex === 1) {
      nameInput = el('input', 'text-field name-input', null, intro);
      nameInput.type = 'text';
      nameInput.maxLength = 20;
      nameInput.placeholder = 'Ваше имя';
      nameInput.setAttribute('aria-label', 'Ваше имя');
      nameInput.value = name;
    } else if (stepIndex === 5) {
      title.textContent = name ? name + ', добро пожаловать' : 'Добро пожаловать';
      el('p', 'intro-text', slide.text, intro);
    } else {
      el('p', 'intro-text', slide.text, intro);
    }

    const dots = el('div', 'intro-dots', null, intro);
    introSlides.forEach((_, index) => {
      el('i', 'intro-dot' + (index === stepIndex ? ' active' : ''), null, dots);
    });

    const nextButton = el('button', 'btn intro-next', stepIndex === 5 ? 'Начать' : 'Далее', intro);
    nextButton.type = 'button';

    const advance = () => {
      if (stepIndex === 1) save('name', nameInput.value.trim());
      if (stepIndex === 5) {
        save('setup', 1);
        showScreen('on');
      } else {
        renderIntro(stepIndex + 1);
      }
    };
    nextButton.onclick = advance;
    if (nameInput) {
      nameInput.onkeydown = (event) => {
        if (event.key === 'Enter') advance();
      };
    }

    let introSwipeStartX = null;
    intro.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button, input, textarea')) return;
      introSwipeStartX = event.clientX;
    });
    intro.addEventListener('pointerup', (event) => {
      if (introSwipeStartX == null) return;
      const dx = event.clientX - introSwipeStartX;
      introSwipeStartX = null;
      if (dx < -60) advance();
      else if (dx > 60 && stepIndex > 0) renderIntro(stepIndex - 1, true);
    });
    intro.addEventListener('pointercancel', () => {
      introSwipeStartX = null;
    });

    intro.animate([
      { opacity: 0, transform: 'translateX(' + (fromLeft ? '-56px' : '56px') + ')' },
      { opacity: 1, transform: 'none' },
    ], { duration: 340, easing: 'cubic-bezier(.32,.72,.24,1)' });
  }

  function showScreen(nextState) {
    screenState = nextState;
    screenEl.dataset.s = nextState;
    clearTimeout(bootTimer);
    closeAppDrawer();
    closePickerSheets();
    if (nextState !== 'on') setHomeEditMode(false);
    if (shadeOpen) setShadeOpen(false);
    customStatusSurface = null;
    mainEl.classList.remove('inapp');
    mainEl.replaceChildren();

    if (nextState === 'boot') {
      mainEl.innerHTML =
        '<div id="boot">' +
          '<div class="boot-logo"><b>P</b><b>u</b><b>U</b><b>I</b></div>' +
          '<div class="boot-line"><i></i></div>' +
        '</div>';
      bootTimer = setTimeout(() => showScreen(load('setup', 0) ? 'lock' : 'intro'), 4200);
    } else if (nextState === 'intro') {
      renderIntro(0);
    } else if (nextState === 'lock') {
      const name = load('name', '');
      mainEl.innerHTML =
        '<div class="lock-screen">' +
          '<div class="lock-time">' + currentTimeString() + '</div>' +
          '<div class="lock-date">' + currentDateString() + '</div>' +
          '<div class="lock-greeting">' + (name ? 'Привет, ' + escapeHtml(name) : '') + '</div>' +
          '<button id="unlock-button" type="button"><span class="ph ph-lock"></span><span>Смахните вверх или нажмите</span></button>' +
        '</div>';
    } else if (nextState === 'pin') {
      pinValue = '';
      const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0];
      mainEl.innerHTML =
        '<div class="pin-screen">' +
          '<div>Любые 4 цифры</div>' +
          '<div id="pin-dots" class="pin-dots"></div>' +
          '<div class="pin-keys">' +
            keys.map((key) => '<button type="button" data-key="' + key + '">' + key + '</button>').join('') +
          '</div>' +
        '</div>';
    } else if (nextState === 'on') {
      currentAppId = null;
      renderCurrent();
    }

    syncStatusBar();
    updateClocks();
  }

  function resetOs() {
    memory = {};
    currentAppId = null;
    pinValue = '';
    if (builtinAppIds) {
      Object.keys(apps).forEach((id) => {
        if (!builtinAppIds.includes(id)) delete apps[id];
      });
    }
    rebuildDrawerApps();
    if (notificationsListEl && apps.claude) {
      notificationsListEl.replaceChildren();
      notificationCard(
        notificationsListEl, 'Claude', 'Готово: проверьте последние ответы.', 'сейчас', 'chat', apps.claude.iconSvg || '', true,
      );
      notificationCard(
        notificationsListEl, 'PuUI', 'Смахните вниз от верхней строки, чтобы снова открыть шторку.', '1 мин назад', 'smartphone', '', false,
      );
    }
    theme(-1, true, true);
    screenEl.style.filter = '';
    homeWidgets = defaultHomeWidgets();
    if (homeCanvasEl) renderHomeWidgets();
    applyWallpaperChoice({ kind: 'default' });
    batteryState.level = 0.76;
    batteryState.charging = false;
    updateBatteryWidgets();
    renderShadeTiles();
  }

  function rememberBuiltins() {
    builtinAppIds = Object.keys(apps);
  }

  function hidePhone() {
    osEl.classList.remove('open');
    osEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('os-open');
    if (window.Phone3D) window.Phone3D.setRenderingPaused(false);
    if (screenState === 'on') showScreen('lock');
  }

  function addRipple(event) {
    const button = event.target.closest ? event.target.closest('button') : null;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    if (!rect.width) return;
    const ripple = el('span', 'rip', null, button);
    ripple.style.left = (event.clientX - rect.left) + 'px';
    ripple.style.top = (event.clientY - rect.top) + 'px';
    setTimeout(() => ripple.remove(), 900);
  }

  let gesture = null;
  let longPressTimer = 0;
  let longPressStart = null;

  function canStartHomeLongPress(event) {
    if (screenState !== 'on' || currentAppId || drawerOpen || shadeOpen || homeEditMode) return false;
    const target = event.target;
    if (!target.closest) return false;
    if (target.closest('button, input, textarea, label, a')) return false;
    return !!target.closest('.home-canvas');
  }

  screenEl.addEventListener('pointerdown', (event) => {
    addRipple(event);
    const rect = screenEl.getBoundingClientRect();
    gesture = {
      startX: event.clientX,
      startY: event.clientY,
      inStatusZone: event.clientY - rect.top <= 56,
      shadeDrag: false,
      wasShadeOpen: shadeOpen,
    };
    const onShadeHandle = event.target.closest && event.target.closest('.shade-handle');
    const onDrawer = event.target.closest && event.target.closest('#app-drawer');
    if ((gesture.inStatusZone || onShadeHandle) && screenState === 'on' && !onDrawer) gesture.shadeDrag = true;

    if (canStartHomeLongPress(event)) {
      longPressStart = { x: event.clientX, y: event.clientY };
      longPressTimer = setTimeout(() => {
        longPressStart = null;
        suppressNextCanvasClick = true;
        enterHomeEditMode();
      }, 450);
    }
  });

  screenEl.addEventListener('pointermove', (event) => {
    if (longPressStart && Math.hypot(event.clientX - longPressStart.x, event.clientY - longPressStart.y) > 12) {
      clearTimeout(longPressTimer);
      longPressStart = null;
    }
    if (gesture && screenState === 'on' && !currentAppId && !drawerOpen && !homeEditMode && !gesture.shadeDrag &&
        event.clientY - gesture.startY < -110) {
      gesture = null;
      openAppDrawer();
      return;
    }
    if (!gesture) return;

    if (gesture.shadeDrag) {
      const dy = event.clientY - gesture.startY;
      const height = shadeEl.offsetHeight || 600;
      const offset = gesture.wasShadeOpen ? Math.min(0, dy) : Math.max(-height, dy - height);
      shadeEl.classList.add('open');
      shadeEl.style.transition = 'none';
      shadeEl.style.transform = 'translateY(' + offset + 'px)';
      return;
    }

    if (screenState === 'lock' && event.buttons) {
      const lockEl = mainEl.querySelector('.lock-screen');
      if (lockEl) {
        const dy = Math.min(0, event.clientY - gesture.startY);
        lockEl.style.transform = 'translateY(' + dy + 'px)';
        lockEl.style.opacity = String(1 + dy / 400);
      }
    }
  });

  function finishGesture(event, cancelled = false) {
    clearTimeout(longPressTimer);
    longPressStart = null;
    if (!gesture) return;
    const dy = event.clientY - gesture.startY;
    const dx = event.clientX - gesture.startX;
    const { shadeDrag, wasShadeOpen, inStatusZone } = gesture;
    gesture = null;

    if (shadeDrag) {
      if (!cancelled && !wasShadeOpen && dy > 70) {
        openShade();
      } else if (!cancelled && wasShadeOpen && dy < -70) {
        closeShade();
      } else if (!cancelled && Math.abs(dy) < 8 && event.target.closest && event.target.closest('#statusbar')) {
        if (wasShadeOpen) closeShade();
        else openShade();
      } else {
        setShadeOpen(wasShadeOpen);
      }
      return;
    }

    if (cancelled) return;

    if (screenState === 'lock') {
      if (dy < -80) {
        showScreen('pin');
      } else {
        const lockEl = mainEl.querySelector('.lock-screen');
        if (lockEl) lockEl.style.cssText = '';
      }
      return;
    }

    if (screenState === 'on' && !currentAppId && !drawerOpen && !shadeOpen && !homeEditMode && dy < -70 && Math.abs(dx) < 100) {
      openAppDrawer();
    }
    void inStatusZone;
  }

  screenEl.addEventListener('pointerup', (event) => finishGesture(event));
  screenEl.addEventListener('pointercancel', (event) => finishGesture(event, true));

  mainEl.addEventListener('click', (event) => {
    const button = event.target.closest ? event.target.closest('button') : null;
    if (!button) return;
    if (button.id === 'unlock-button') showScreen('pin');
    const key = button.dataset.key;
    if (screenState === 'pin' && key !== undefined) {
      pinValue = key === '⌫' ? pinValue.slice(0, -1) : pinValue + key;
      const dots = byId('pin-dots');
      if (dots) dots.textContent = '•'.repeat(pinValue.length);
      if (pinValue.length >= 4) showScreen('on');
    }
  });

  byId('home-button').onclick = () => {
    closeAppDrawer();
    closePickerSheets();
    setHomeEditMode(false);
    if (shadeOpen) setShadeOpen(false);
    if (screenState === 'on') openApp(null);
  };

  let powerHoldTimer = 0;
  let powerHeld = false;
  const powerButton = byId('power-button');
  powerButton.addEventListener('pointerdown', () => {
    powerHeld = false;
    powerHoldTimer = setTimeout(() => {
      powerHeld = true;
      toast('Выключение…');
      clearTimeout(bootTimer);
      const animation = screenEl.animate([
        { opacity: 1 },
        { opacity: 0 },
      ], { duration: 900, fill: 'forwards' });
      animation.onfinish = (finishEvent) => {
        finishEvent.target.cancel();
        screenState = 'off';
        screenEl.dataset.s = 'off';
        resetOs();
        screenTextureOn = false;
        if (window.Phone3D) {
          window.Phone3D.setScreenOn(false);
          window.Phone3D.setRenderingPaused(false);
        }
        document.body.classList.remove('os-open');
        osEl.classList.remove('open');
        osEl.setAttribute('aria-hidden', 'true');
        syncStatusBar();
      };
    }, 800);
  });
  powerButton.addEventListener('pointerup', () => {
    clearTimeout(powerHoldTimer);
    if (powerHeld) return;
    const animation = screenEl.animate([
      { opacity: 1 },
      { opacity: 0 },
    ], { duration: 450 });
    animation.onfinish = () => hidePhone();
  });
  powerButton.addEventListener('pointercancel', () => clearTimeout(powerHoldTimer));
  powerButton.addEventListener('pointerleave', () => clearTimeout(powerHoldTimer));

  osEl.addEventListener('click', (event) => {
    if (event.target === osEl) hidePhone();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (wallpaperPickerEl && wallpaperPickerEl.classList.contains('open')) closeWallpaperPicker();
    else if (widgetPickerEl && widgetPickerEl.classList.contains('open')) closeWidgetPicker();
    else if (shadeOpen) closeShade();
    else if (drawerOpen) closeAppDrawer();
    else if (homeEditMode) setHomeEditMode(false);
    else if (osEl.classList.contains('open')) hidePhone();
  });

  let phoneScale = 0.9;
  function setPhoneScale(value) {
    phoneScale = Math.min(1, Math.max(0.55, Math.round(value * 100) / 100));
    screenEl.style.setProperty('--phone-scale', String(phoneScale));
    byId('zoom-label').textContent = Math.round(phoneScale * 100) + '%';
  }
  byId('zoom-out').onclick = () => setPhoneScale(phoneScale - 0.1);
  byId('zoom-in').onclick = () => setPhoneScale(phoneScale + 0.1);
  byId('close-phone').onclick = () => hidePhone();

  byId('power-screen').onclick = () => {
    osEl.classList.add('open');
    osEl.removeAttribute('aria-hidden');
    document.body.classList.add('os-open');
    if (window.Phone3D) window.Phone3D.setRenderingPaused(true);
    screenEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    if (screenState === 'off') {
      screenTextureOn = true;
      if (window.Phone3D) {
        window.Phone3D.setScreenOn(true, wallpaperImageSrc(currentWallpaperChoice) || window.WALLPAPER);
      }
      showScreen('boot');
    }
  };

  function start() {
    buildAppDrawer();
    buildQuickSettings();
    buildLauncherDock();
    buildWallpaperPicker();
    buildWidgetPicker();

    applyWallpaperChoice(load('wallpaperChoice', { kind: 'default' }));

    const savedTheme = load('theme2', { h: -1, dark: true });
    theme(savedTheme.h, savedTheme.dark, true);
    if (window.WALLPAPER) detectWallpaperHue(window.WALLPAPER);

    rememberBuiltins();
    setPhoneScale(0.9);
    screenState = 'off';
    screenEl.dataset.s = 'off';
    syncStatusBar();
    updateClocks();
    initBattery();
    setInterval(updateClocks, 2000);
  }

  return {
    reset: resetOs,
    remember: rememberBuiltins,
    start,
    fromWall: detectWallpaperHue,
    swipe: openAppDrawer,
    app(definition) {
      apps[definition.id] = definition;
      rebuildDrawerApps();
    },
    widget(definition) {
      widgets[definition.id] = definition;
    },
    open: openApp,
    handleBack,
    toast,
    theme,
    draw: renderCurrent,
    load,
    save,
    rise: animateRise,
    setStatusSurface,
  };
})();
