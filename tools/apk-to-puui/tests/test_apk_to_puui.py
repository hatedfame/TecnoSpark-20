import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest

TOOLS_DIR = pathlib.Path(__file__).resolve().parents[1]
EXAMPLE = TOOLS_DIR / 'examples' / 'calculator-android'
sys.path.insert(0, str(TOOLS_DIR))

from layout_tree import load_input
from logic import analyze_sources
from generate import generate_app


class CalculatorProjectTest(unittest.TestCase):
    def test_convert_calculator_project(self):
        app = load_input(EXAMPLE)
        handlers, logic_report = analyze_sources(app)
        code, report = generate_app(app, handlers, logic_report)

        self.assertEqual(report['app_id'], 'com_example_calculator')
        self.assertEqual(report['layout'], 'activity_main')
        self.assertTrue(report['calculator'])
        self.assertIn('PuUI.app(', code)
        self.assertIn('views["textDisplay"]', code)
        self.assertIn('pressCalcButton("7")', code)
        self.assertIn('pressCalcButton("=")', code)
        self.assertIn('calcDisplayId', code)

    def test_cli_writes_files(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            out_js = pathlib.Path(temp_dir) / 'calculator.puui.js'
            out_report = pathlib.Path(temp_dir) / 'report.json'
            result = subprocess.run(
                [sys.executable, str(TOOLS_DIR / 'apk_to_puui.py'), str(EXAMPLE),
                 '--out', str(out_js), '--report', str(out_report)],
                capture_output=True, text=True, timeout=60,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(out_js.exists())
            report = json.loads(out_report.read_text(encoding='utf-8'))
            self.assertTrue(report['calculator'])
            self.assertGreater(report['nodes'], 20)


def find_aapt():
    found = shutil.which('aapt')
    if found:
        return found
    home = pathlib.Path.home()
    candidates = sorted((home / 'Android' / 'Sdk' / 'build-tools').glob('*/aapt'))
    return str(candidates[-1]) if candidates else None


@unittest.skipUnless(find_aapt(), 'нет aapt для сборки тестового apk')
class BinaryApkTest(unittest.TestCase):
    def test_convert_binary_apk(self):
        aapt = find_aapt()
        android_jar = pathlib.Path.home() / 'Android' / 'Sdk' / 'platforms' / 'android-34' / 'android.jar'
        if not android_jar.exists():
            candidates = sorted((pathlib.Path.home() / 'Android' / 'Sdk' / 'platforms').glob('*/android.jar'))
            if not candidates:
                self.skipTest('нет android.jar')
            android_jar = candidates[-1]

        with tempfile.TemporaryDirectory() as temp_dir:
            work = pathlib.Path(temp_dir)
            res = work / 'res' / 'layout'
            res.mkdir(parents=True)
            (work / 'AndroidManifest.xml').write_text(
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.example.calcbin">\n'
                '    <application android:label="CalcBin">\n'
                '        <activity android:name=".MainActivity" android:exported="true">\n'
                '            <intent-filter>\n'
                '                <action android:name="android.intent.action.MAIN" />\n'
                '            </intent-filter>\n'
                '        </activity>\n'
                '    </application>\n'
                '</manifest>\n',
                encoding='utf-8',
            )
            buttons = ''.join(
                f'<Button android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="{label}" />'
                for label in ('7', '8', '9', '+', '=')
            )
            (res / 'activity_main.xml').write_text(
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"'
                ' android:layout_width="match_parent" android:layout_height="match_parent"'
                ' android:orientation="vertical">'
                '<TextView android:id="@+id/textDisplay" android:layout_width="wrap_content"'
                ' android:layout_height="wrap_content" android:text="0" />'
                + buttons +
                '</LinearLayout>\n',
                encoding='utf-8',
            )

            apk_path = work / 'sample.apk'
            subprocess.run(
                [aapt, 'package', '-f', '-M', str(work / 'AndroidManifest.xml'),
                 '-S', str(work / 'res'), '-I', str(android_jar), '-F', str(apk_path)],
                check=True, capture_output=True, timeout=120,
            )

            app = load_input(apk_path)
            self.assertIn('activity_main', app['layouts'])
            handlers, logic_report = analyze_sources(app)
            code, report = generate_app(app, handlers, logic_report)
            self.assertTrue(report['calculator'])
            self.assertIn('pressCalcButton("7")', code)


if __name__ == '__main__':
    unittest.main()
