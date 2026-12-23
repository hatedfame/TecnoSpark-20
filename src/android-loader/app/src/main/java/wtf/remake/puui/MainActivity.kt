package wtf.remake.puui

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.ProgressBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : AppCompatActivity() {

    private data class ReleaseInfo(
        val tag: String,
        val body: String,
        val assets: Map<String, String>,
    )

    private val preferences by lazy { getSharedPreferences("loader", MODE_PRIVATE) }

    private lateinit var statusText: TextView
    private lateinit var versionText: TextView
    private lateinit var progressBar: ProgressBar
    private lateinit var openButton: MaterialButton
    private lateinit var updateApkButton: MaterialButton

    private var apkDownloadUrl: String? = null
    private var latestRelease: ReleaseInfo? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        statusText = findViewById(R.id.statusText)
        versionText = findViewById(R.id.versionText)
        progressBar = findViewById(R.id.updateProgress)
        openButton = findViewById(R.id.openButton)
        updateApkButton = findViewById(R.id.updateApkButton)

        updateVersionText()
        openButton.isEnabled = false
        openButton.setOnClickListener { openFromSplash() }
        updateApkButton.setOnClickListener { downloadApkAndInstall() }

        lifecycleScope.launch { checkForUpdates() }
    }

    private fun installedHtmlVersion(): String =
        preferences.getString("html_version", BuildConfig.VERSION_NAME) ?: BuildConfig.VERSION_NAME

    private fun updateVersionText() {
        versionText.text = "PuUI " + installedHtmlVersion()
    }

    private fun setStatus(text: String) {
        statusText.text = text
    }

    private fun isNewerVersion(candidate: String, current: String): Boolean {
        val candidateParts = candidate.split(".").mapNotNull { it.toIntOrNull() }
        val currentParts = current.split(".").mapNotNull { it.toIntOrNull() }
        val size = maxOf(candidateParts.size, currentParts.size)
        for (index in 0 until size) {
            val candidatePart = candidateParts.getOrElse(index) { 0 }
            val currentPart = currentParts.getOrElse(index) { 0 }
            if (candidatePart != currentPart) return candidatePart > currentPart
        }
        return false
    }

    private fun fetchLatestRelease(): ReleaseInfo {
        val url = URL("https://api.github.com/repos/" + BuildConfig.GITHUB_REPO + "/releases/latest")
        val connection = (url.openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 15000
            setRequestProperty("Accept", "application/vnd.github+json")
            setRequestProperty("User-Agent", "PuUI-Loader")
        }
        if (connection.responseCode !in 200..299) {
            throw IOException("GitHub ответил " + connection.responseCode)
        }
        val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        val assets = mutableMapOf<String, String>()
        val assetsArray = json.optJSONArray("assets")
        if (assetsArray != null) {
            for (index in 0 until assetsArray.length()) {
                val asset = assetsArray.getJSONObject(index)
                val name = asset.optString("name")
                val downloadUrl = asset.optString("browser_download_url")
                if (name.isNotEmpty() && downloadUrl.isNotEmpty()) {
                    assets[name] = downloadUrl
                }
            }
        }
        return ReleaseInfo(
            json.optString("tag_name").removePrefix("v"),
            json.optString("body"),
            assets,
        )
    }

    private fun downloadToFile(urlText: String, target: File) {
        val connection = (URL(urlText).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 60000
            setRequestProperty("User-Agent", "PuUI-Loader")
        }
        if (connection.responseCode !in 200..299) {
            throw IOException("Скачивание не удалось: " + connection.responseCode)
        }
        val tempFile = File(target.parentFile, target.name + ".tmp")
        connection.inputStream.use { input ->
            tempFile.outputStream().use { output ->
                input.copyTo(output, bufferSize = 8192)
            }
        }
        if (target.exists()) target.delete()
        if (!tempFile.renameTo(target)) {
            tempFile.copyTo(target, overwrite = true)
            tempFile.delete()
        }
    }

    private suspend fun checkForUpdates() {
        setStatus("Проверяю обновления на GitHub...")
        try {
            val release = withContext(Dispatchers.IO) { fetchLatestRelease() }
            if (release.tag.isEmpty()) throw IOException("Релиз не найден")

            val apkAsset = release.assets["puui-loader.apk"]
            if (isNewerVersion(release.tag, BuildConfig.VERSION_NAME) && apkAsset != null) {
                apkDownloadUrl = apkAsset
                updateApkButton.text = "Обновить приложение до " + release.tag
                updateApkButton.visibility = View.VISIBLE
            }

            val currentHtmlVersion = installedHtmlVersion()
            val htmlAsset = release.assets["tecno.html"]
            var htmlWasDownloaded = false
            if (isNewerVersion(release.tag, currentHtmlVersion) && htmlAsset != null) {
                setStatus("Нашлась версия " + release.tag + ". Скачиваю PuUI...")
                withContext(Dispatchers.IO) {
                    downloadToFile(htmlAsset, File(filesDir, "tecno.html"))
                }
                preferences.edit().putString("html_version", release.tag).apply()
                htmlWasDownloaded = true
            }

            latestRelease = release
            updateVersionText()
            progressBar.visibility = View.INVISIBLE
            openButton.isEnabled = true
            openButton.text = "Запустить PuUI"

            if (apkDownloadUrl != null) {
                setStatus("Нашлась версия " + release.tag + ". Можно обновить приложение или запустить PuUI как есть.")
            } else if (htmlWasDownloaded) {
                setStatus("Версия " + release.tag + " готова. Нажимайте запуск.")
            } else {
                setStatus("Все обновлено, версия " + installedHtmlVersion() + ". Можно запускать.")
            }
        } catch (error: Exception) {
            setStatus("Не удалось проверить обновления. Запустится установленная версия.")
            progressBar.visibility = View.INVISIBLE
            openButton.isEnabled = true
            openButton.text = "Запустить PuUI"
        }
    }

    private fun downloadApkAndInstall() {
        val url = apkDownloadUrl ?: return
        setStatus("Скачиваю новую версию приложения...")
        lifecycleScope.launch {
            try {
                val apkFile = withContext(Dispatchers.IO) {
                    val file = File(cacheDir, "puui-update.apk")
                    downloadToFile(url, file)
                    file
                }
                setStatus("Готово, открываю установку...")
                if (!packageManager.canRequestPackageInstalls()) {
                    val permissionIntent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + packageName),
                    )
                    startActivity(permissionIntent)
                    return@launch
                }
                val apkUri = FileProvider.getUriForFile(this@MainActivity, packageName + ".fileprovider", apkFile)
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(installIntent)
            } catch (error: Exception) {
                setStatus("Не удалось скачать обновление приложения.")
                openButton.visibility = View.VISIBLE
            }
        }
    }

    private fun openFromSplash() {
        val release = latestRelease
        val seenVersion = preferences.getString("seen_version", "")
        if (release != null && release.body.isNotBlank() && seenVersion != release.tag &&
            installedHtmlVersion() == release.tag
        ) {
            preferences.edit().putString("seen_version", release.tag).apply()
            val changelogIntent = Intent(this, ChangelogActivity::class.java).apply {
                putExtra("version", release.tag)
                putExtra("body", release.body)
            }
            startActivity(changelogIntent)
            finish()
        } else {
            launchPuUI()
        }
    }

    private fun launchPuUI() {
        startActivity(Intent(this, PuUIActivity::class.java))
        finish()
    }
}
