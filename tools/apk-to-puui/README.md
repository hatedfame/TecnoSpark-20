# APK to PuUI

Конвертер приложения для Android в приложение для PuUI на JavaScript.
Берет иерархию экранов, виджеты, размеры, цвета и простые обработчики нажатий,
а на выходе дает js файл с `PuUI.app`, который вставляется в Студию PuUI.

## Использование

```bash
python3 tools/apk-to-puui/apk_to_puui.py путь_к_проекту --out calculator.puui.js --report report.json
python3 tools/apk-to-puui/apk_to_puui.py game.apk --out game.puui.js
```

Входом может быть:

- папка Android проекта с `res/layout` и исходниками Kotlin или Java
- папка после apktool с текстовыми layout и smali
- готовый `.apk`, конвертер сам читает бинарные layout из него и строки из dex

Готовый js вставляется в PuUI в Студию новым приложением. Отчет в json
показывает, что сконвертировалось, а что нет: виджеты, обработчики,
нерешенные ссылки на ресурсы, нативные библиотеки `.so`.

## Что умеет

- Layout: LinearLayout, FrameLayout, ConstraintLayout, RelativeLayout,
  ScrollView и остальные контейнеры превращаются в flex блоки PuUI
  с размерами, отступами, толщиной веса и цветами из Android разметки
- Виджеты: TextView, Button, EditText, ImageView, ImageButton,
  Switch, CheckBox, SeekBar, ProgressBar, RecyclerView, ListView,
  Toolbar, Spinner, WebView заглушкой, остальные обычным блоком
- Ресурсы: строки и цвета из `values` подставляются в текст и стили,
  в бинарном APK читаются литеральные тексты и ссылки помечаются в отчете
- Логика: простые обработчики `setOnClickListener` и `android:onClick`
  из Kotlin и Java транспиллируются в JS с заменой `findViewById` на refs,
  присвоений текста, тостов и простой арифметики со строками
- Калькулятор: если в разметке видны цифры и операторы или в пакете
  и классах есть calc, конвертер подключает готовую рабочую логику
  калькулятора к сконвертированным кнопкам по их подписям

## Чего не умеет

- Настоящий нативный код и библиотеки `.so`, они просто перечисляются в отчете
- Сложная логика из smali декомпилированного APK, там конвертируется
  только структура экрана, а обработчики помечаются неподдержанными
- Переходы между экранами, анимации Android и кастомные View рисуются
  как обычные блоки, это самая частая строка в отчете

## Пример

Папка `examples/calculator-android` - минимальный проект калькулятора.
Проверка конвертера:

```bash
python3 tools/apk-to-puui/apk_to_puui.py tools/apk-to-puui/examples/calculator-android --out /tmp/calculator.puui.js --report /tmp/report.json
python3 -m unittest discover -s tools/apk-to-puui/tests
```

Тест с бинарным APK собирает маленький калькулятор через aapt2 из Android SDK
и конвертирует уже его, если SDK на машине нет - тест просто пропускается.
