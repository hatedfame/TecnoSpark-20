package wtf.remake.puui

import android.graphics.Bitmap
import android.os.Bundle
import android.view.View
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import java.io.File

class PuUIActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var webProgress: ProgressBar
    private var usedFallback = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_puui)

        webView = findViewById(R.id.webView)
        webProgress = findViewById(R.id.webProgress)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = false
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                webProgress.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                webProgress.visibility = View.GONE
            }

            @Deprecated("Используем старый колбэк для совместимости")
            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?,
            ) {
                if (request != null && request.isForMainFrame && !usedFallback) {
                    usedFallback = true
                    Toast.makeText(
                        this@PuUIActivity,
                        "Скачанная версия не открылась, показываю встроенную",
                        Toast.LENGTH_LONG,
                    ).show()
                    loadBundledHtml()
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        })

        val downloaded = File(filesDir, "tecno.html")
        if (downloaded.exists() && downloaded.length() > 0) {
            webView.loadUrl("file://" + downloaded.absolutePath)
        } else {
            loadBundledHtml()
        }
    }

    private fun loadBundledHtml() {
        val bundled = File(filesDir, "bundled-tecno.html")
        if (!bundled.exists() || bundled.length() == 0L) {
            assets.open("tecno.html").use { input ->
                bundled.outputStream().use { output ->
                    input.copyTo(output)
                }
            }
        }
        webView.loadUrl("file://" + bundled.absolutePath)
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
