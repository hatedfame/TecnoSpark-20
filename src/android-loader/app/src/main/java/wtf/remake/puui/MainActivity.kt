package wtf.remake.puui

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

private val Clay = Color(0xFFD97757)
private val ClayDark = Color(0xFFC6613F)
private val Cream = Color(0xFFFAF9F5)

private enum class ChangeKind(val badgeBackground: Color, val badgeText: Color) {
    ADDED(Color(0xFF3D7A3A), Color(0xFFB9F2A0)),
    REMOVED(Color(0xFF6E2B27), Color(0xFFFFA69E)),
    CHANGED(Color(0xFF6B5518), Color(0xFFFFD166)),
    OTHER(Color(0xFF4B3470), Color(0xFFCDB4FF)),
}

private sealed interface ChangelogEntry {
    data class Header(val text: String) : ChangelogEntry
    data class Item(val symbol: String, val text: String, val kind: ChangeKind) : ChangelogEntry
}

class MainActivity : ComponentActivity() {

    private enum class Screen { SPLASH, CHANGELOG }

    private val preferences by lazy { getSharedPreferences("loader", MODE_PRIVATE) }

    private var screen by mutableStateOf(Screen.SPLASH)
    private var statusText by mutableStateOf("Проверяю обновления...")
    private var checking by mutableStateOf(true)
    private var ready by mutableStateOf(false)
    private var downloadFraction by mutableStateOf<Float?>(null)
    private var latestTag by mutableStateOf("")
    private var latestBody by mutableStateOf("")
    private var apkUpdateTag by mutableStateOf<String?>(null)
    private var apkDownloadUrl: String? = null
    private var apkDownloading by mutableStateOf(false)
    private var apkDownloadFraction by mutableStateOf<Float?>(null)
    private var changelogVersion by mutableStateOf("")
    private var changelogEntries by mutableStateOf<List<ChangelogEntry>>(emptyList())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Clay,
                    onPrimary = Cream,
                    secondary = ClayDark,
                    background = Color(0xFF171310),
                    surface = Color(0xFF211922),
                ),
            ) {
                LoaderBackground {
                    AnimatedContent(
                        targetState = screen,
                        transitionSpec = {
                            (fadeIn(tween(300)) + slideInVertically(tween(300)) { it / 8 }) togetherWith
                                (fadeOut(tween(200)) + slideOutVertically(tween(200)) { -it / 8 })
                        },
                        label = "screen",
                    ) { targetScreen ->
                        when (targetScreen) {
                            Screen.SPLASH -> SplashScreen()
                            Screen.CHANGELOG -> ChangelogScreen()
                        }
                    }
                }
            }
        }
        lifecycleScope.launch { checkForUpdates() }
    }

    private fun installedHtmlVersion(): String =
        preferences.getString("html_version", BuildConfig.VERSION_NAME) ?: BuildConfig.VERSION_NAME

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

    private fun releaseDownloadUrl(tag: String, assetName: String): String =
        "https://github.com/" + BuildConfig.GITHUB_REPO + "/releases/download/v" + tag + "/" + assetName

    private fun fetchLatestTag(): String {
        val connection = (URL("https://github.com/" + BuildConfig.GITHUB_REPO + "/releases/latest")
            .openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = false
            connectTimeout = 8000
            readTimeout = 15000
            setRequestProperty("User-Agent", "PuUI-Loader")
        }
        val code = connection.responseCode
        val location = connection.getHeaderField("Location")
        connection.disconnect()
        if (code !in 300..399 || location.isNullOrEmpty()) {
            throw IOException("GitHub ответил " + code)
        }
        val tag = location.substringAfterLast("/tag/").removePrefix("v")
        if (tag.isEmpty() || tag == location) throw IOException("Не понял ответ GitHub")
        return tag
    }

    private fun fetchChangelogText(tag: String): String {
        val connection = (URL(releaseDownloadUrl(tag, "changelog.txt")).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 15000
            setRequestProperty("User-Agent", "PuUI-Loader")
        }
        if (connection.responseCode !in 200..299) {
            throw IOException("Список изменений не найден: " + connection.responseCode)
        }
        return connection.inputStream.bufferedReader().use { it.readText() }
    }

    private fun downloadToFile(urlText: String, target: File, onPercent: (Int) -> Unit = {}) {
        val connection = (URL(urlText).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 60000
            setRequestProperty("User-Agent", "PuUI-Loader")
        }
        if (connection.responseCode !in 200..299) {
            throw IOException("Скачивание не удалось: " + connection.responseCode)
        }
        val total = connection.contentLengthLong
        val tempFile = File(target.parentFile, target.name + ".tmp")
        connection.inputStream.use { input ->
            tempFile.outputStream().use { output ->
                val buffer = ByteArray(8192)
                var downloaded = 0L
                var lastPercent = -1
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    output.write(buffer, 0, read)
                    downloaded += read
                    if (total > 0) {
                        val percent = (downloaded * 100 / total).toInt()
                        if (percent != lastPercent) {
                            lastPercent = percent
                            onPercent(percent)
                        }
                    }
                }
            }
        }
        if (target.exists()) target.delete()
        if (!tempFile.renameTo(target)) {
            tempFile.copyTo(target, overwrite = true)
            tempFile.delete()
        }
    }

    private suspend fun checkForUpdates() {
        if (checking && ready) return
        checking = true
        ready = false
        downloadFraction = null
        statusText = "Проверяю обновления на GitHub..."
        try {
            val tag = withContext(Dispatchers.IO) { fetchLatestTag() }

            latestTag = tag
            preferences.edit().putString("cached_tag", tag).apply()

            if (isNewerVersion(tag, BuildConfig.VERSION_NAME)) {
                apkUpdateTag = tag
                apkDownloadUrl = releaseDownloadUrl(tag, "puui-loader.apk")
            } else {
                apkUpdateTag = null
                apkDownloadUrl = null
            }

            var htmlWasDownloaded = false
            if (isNewerVersion(tag, installedHtmlVersion())) {
                withContext(Dispatchers.IO) {
                    downloadToFile(releaseDownloadUrl(tag, "tecno.html"), File(filesDir, "tecno.html")) { percent ->
                        downloadFraction = percent / 100f
                        statusText = "Скачиваю PuUI " + tag + ": " + percent + "%"
                    }
                }
                preferences.edit().putString("html_version", tag).apply()
                htmlWasDownloaded = true
            }

            val seenVersion = preferences.getString("seen_version", "")
            if (seenVersion != tag) {
                try {
                    val changelogText = withContext(Dispatchers.IO) { fetchChangelogText(tag) }
                    latestBody = changelogText
                    preferences.edit().putString("cached_body", changelogText).apply()
                } catch (error: Exception) {
                    latestBody = preferences.getString("cached_body", "") ?: ""
                }
            } else {
                latestBody = preferences.getString("cached_body", "") ?: latestBody
            }

            downloadFraction = null
            statusText = when {
                apkUpdateTag != null -> "Нашлась версия " + tag + ". Можно обновить приложение или запустить PuUI как есть."
                htmlWasDownloaded -> "Версия " + tag + " готова. Нажимайте запуск."
                else -> "Все обновлено, версия " + installedHtmlVersion() + ". Можно запускать."
            }
        } catch (error: Exception) {
            downloadFraction = null
            val cachedTag = preferences.getString("cached_tag", "") ?: ""
            if (cachedTag.isNotEmpty()) {
                latestTag = cachedTag
                latestBody = preferences.getString("cached_body", "") ?: ""
            }
            statusText = "Не удалось проверить обновления: " + (error.message ?: "ошибка сети") +
                ". Обычно интернет для GitHub тут капризный, PuUI все равно запустится."
        }
        checking = false
        ready = true
    }

    private fun parseChangelog(body: String): List<ChangelogEntry> {
        val entries = mutableListOf<ChangelogEntry>()
        for (rawLine in body.lines()) {
            val line = rawLine.trim()
            if (line.isEmpty()) continue
            if (line.startsWith("#")) {
                entries.add(ChangelogEntry.Header(line.trimStart('#').trim()))
                continue
            }
            var symbol = "[~]"
            var kind = ChangeKind.OTHER
            var text = line
            when {
                line.startsWith("[+]") -> {
                    symbol = "[+]"
                    kind = ChangeKind.ADDED
                    text = line.substring(3).trim()
                }
                line.startsWith("[-]") -> {
                    symbol = "[-]"
                    kind = ChangeKind.REMOVED
                    text = line.substring(3).trim()
                }
                line.startsWith("[/]") -> {
                    symbol = "[/]"
                    kind = ChangeKind.CHANGED
                    text = line.substring(3).trim()
                }
                line.startsWith("[~]") -> {
                    symbol = "[~]"
                    kind = ChangeKind.OTHER
                    text = line.substring(3).trim()
                }
            }
            text = text.removePrefix("-").removePrefix("*").trim().replace("**", "")
            if (text.isNotEmpty()) {
                entries.add(ChangelogEntry.Item(symbol, text, kind))
            }
        }
        return entries
    }

    private fun openChangelog(version: String, body: String) {
        changelogVersion = version
        changelogEntries = parseChangelog(body)
        if (version.isNotEmpty()) {
            preferences.edit().putString("seen_version", version).apply()
        }
        screen = Screen.CHANGELOG
    }

    private fun openChangelogManual() {
        val cachedTag = preferences.getString("cached_tag", "") ?: ""
        val cachedBody = preferences.getString("cached_body", "") ?: ""
        val version = latestTag.ifBlank { cachedTag.ifBlank { BuildConfig.VERSION_NAME } }
        val body = latestBody.ifBlank {
            cachedBody.ifBlank {
                resources.openRawResource(R.raw.changelog).bufferedReader().use { it.readText() }
            }
        }
        openChangelog(version, body)
    }

    private fun openFromSplash() {
        val seenVersion = preferences.getString("seen_version", "")
        if (latestTag.isNotEmpty() && latestBody.isNotBlank() && seenVersion != latestTag &&
            installedHtmlVersion() == latestTag
        ) {
            openChangelog(latestTag, latestBody)
        } else {
            launchPuUI()
        }
    }

    private fun launchPuUI() {
        startActivity(Intent(this, PuUIActivity::class.java))
        finish()
    }

    private fun downloadApkAndInstall() {
        val url = apkDownloadUrl ?: return
        if (apkDownloading) return
        apkDownloading = true
        apkDownloadFraction = 0f
        lifecycleScope.launch {
            try {
                val apkFile = withContext(Dispatchers.IO) {
                    val file = File(cacheDir, "puui-update.apk")
                    downloadToFile(url, file) { percent ->
                        apkDownloadFraction = percent / 100f
                        statusText = "Скачиваю обновление приложения: " + percent + "%"
                    }
                    file
                }
                statusText = "Скачалось. Открываю установку..."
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
                statusText = "Не удалось скачать обновление приложения: " + (error.message ?: "ошибка")
            } finally {
                apkDownloading = false
                apkDownloadFraction = null
            }
        }
    }

    @Composable
    private fun LoaderBackground(content: @Composable () -> Unit) {
        Box(
            Modifier
                .fillMaxSize()
                .background(Color(0xFF141110)),
        ) {
            content()
        }
    }

    @Composable
    private fun SplashScreen() {
        var appeared by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) { appeared = true }
        val entrance by animateFloatAsState(
            targetValue = if (appeared) 1f else 0f,
            animationSpec = tween(500),
            label = "entrance",
        )
        val infiniteTransition = rememberInfiniteTransition(label = "logoPulse")
        val logoScale by infiniteTransition.animateFloat(
            initialValue = 1f,
            targetValue = 1.05f,
            animationSpec = infiniteRepeatable(tween(2200, easing = FastOutSlowInEasing), RepeatMode.Reverse),
            label = "logoScale",
        )
        val animatedDownloadFraction by animateFloatAsState(
            targetValue = downloadFraction ?: 0f,
            animationSpec = tween(300),
            label = "downloadProgress",
        )
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .graphicsLayer {
                    alpha = entrance
                    translationY = (1f - entrance) * 48f
                }
                .padding(horizontal = 24.dp, vertical = 36.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                "TECNO SPARK 20",
                color = Color.White.copy(alpha = 0.6f),
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 3.sp,
            )

            Spacer(Modifier.height(18.dp))

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                androidx.compose.foundation.Image(
                    painter = painterResource(R.drawable.logo_pu),
                    contentDescription = "Логотип PuUI",
                    modifier = Modifier
                        .size(92.dp)
                        .graphicsLayer {
                            scaleX = logoScale
                            scaleY = logoScale
                        }
                        .clip(RoundedCornerShape(24.dp)),
                )

                Spacer(Modifier.height(16.dp))
                Text("PuUI", color = Cream, fontSize = 34.sp, fontWeight = FontWeight.ExtraBold)
                Text(
                    "3D телефон и система PuUI",
                    color = Color.White.copy(alpha = 0.75f),
                    style = MaterialTheme.typography.bodyMedium,
                )

                Spacer(Modifier.height(14.dp))
                Surface(shape = CircleShape, color = Color.White.copy(alpha = 0.10f)) {
                    Text(
                        "Загрузчик " + BuildConfig.VERSION_NAME + " · PuUI " + installedHtmlVersion(),
                        Modifier.padding(horizontal = 16.dp, vertical = 7.dp),
                        color = Cream,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                    )
                }

                Spacer(Modifier.height(20.dp))
                HorizontalDivider(color = Color.White.copy(alpha = 0.14f))
                Spacer(Modifier.height(18.dp))

                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    if (checking) {
                        CircularProgressIndicator(
                            color = Clay,
                            modifier = Modifier.size(20.dp),
                            strokeWidth = 2.5.dp,
                        )
                    } else if (downloadFraction != null) {
                        Icon(Icons.Filled.Download, contentDescription = null, tint = Clay, modifier = Modifier.size(20.dp))
                    } else {
                        Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = Color(0xFF9BE15D), modifier = Modifier.size(20.dp))
                    }
                    Spacer(Modifier.width(10.dp))
                    Text(
                        statusText,
                        color = Color.White.copy(alpha = 0.88f),
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.weight(1f),
                    )
                }

                val fraction = downloadFraction
                if (fraction != null) {
                    Spacer(Modifier.height(12.dp))
                    LinearProgressIndicator(
                        progress = { animatedDownloadFraction },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(8.dp)
                            .clip(CircleShape),
                        color = Clay,
                        trackColor = Color.White.copy(alpha = 0.12f),
                    )
                    Spacer(Modifier.height(6.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        Text(
                            (fraction * 100).toInt().toString() + "%",
                            color = Color.White.copy(alpha = 0.7f),
                            style = MaterialTheme.typography.labelMedium,
                        )
                    }
                }

                Spacer(Modifier.height(18.dp))

                Button(
                    onClick = { openFromSplash() },
                    enabled = ready && !checking,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    shape = RoundedCornerShape(20.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Clay, contentColor = Cream),
                ) {
                    Icon(Icons.Filled.PlayArrow, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        if (checking) "Проверяю обновления..." else "Запустить PuUI",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }

                val updateTag = apkUpdateTag
                if (updateTag != null) {
                    Spacer(Modifier.height(14.dp))
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color(0xFF26201B))
                            .padding(16.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.SystemUpdate, contentDescription = null, tint = Clay)
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(
                                    "Доступно обновление загрузчика " + updateTag,
                                    color = Cream,
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.bodyLarge,
                                )
                                Text(
                                    "Сейчас стоит версия " + BuildConfig.VERSION_NAME,
                                    color = Color.White.copy(alpha = 0.7f),
                                    style = MaterialTheme.typography.bodySmall,
                                )
                            }
                        }
                        val apkFraction = apkDownloadFraction
                        if (apkDownloading && apkFraction != null) {
                            Spacer(Modifier.height(12.dp))
                            LinearProgressIndicator(
                                progress = { apkFraction },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(CircleShape),
                                color = Clay,
                                trackColor = Color.White.copy(alpha = 0.12f),
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                "Скачивается: " + (apkFraction * 100).toInt() + "%",
                                color = Color.White.copy(alpha = 0.75f),
                                style = MaterialTheme.typography.labelMedium,
                            )
                        }
                        Spacer(Modifier.height(12.dp))
                        Button(
                            onClick = { downloadApkAndInstall() },
                            enabled = !apkDownloading,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp),
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Cream, contentColor = Color(0xFF2B1B12)),
                        ) {
                            Icon(Icons.Filled.Download, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (apkDownloading) "Скачиваю..." else "Скачать и установить", fontWeight = FontWeight.Bold)
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))

                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedButton(
                        onClick = { lifecycleScope.launch { checkForUpdates() } },
                        enabled = !checking && !apkDownloading,
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Cream),
                    ) {
                        Icon(Icons.Filled.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Проверить обновления", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                    }

                    TextButton(
                        onClick = { openChangelogManual() },
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        colors = ButtonDefaults.textButtonColors(contentColor = Cream),
                    ) {
                        Icon(Icons.AutoMirrored.Filled.List, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Что нового", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                    }
                }
            }

            Spacer(Modifier.height(18.dp))
            Text(
                "Сначала проверяю обновления, запускаю только по кнопке",
                color = Color.White.copy(alpha = 0.5f),
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Center,
            )
        }
    }

    @Composable
    private fun ChangelogScreen() {
        BackHandler { screen = Screen.SPLASH }
        Column(
            Modifier
                .fillMaxSize()
                .padding(horizontal = 24.dp, vertical = 28.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { screen = Screen.SPLASH }) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Назад", tint = Cream)
                }
                Spacer(Modifier.width(6.dp))
                Column {
                    Text(
                        "ОБНОВЛЕНИЕ",
                        color = Color.White.copy(alpha = 0.6f),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 2.sp,
                    )
                    Text(
                        if (changelogVersion.isNotEmpty()) "Что нового в " + changelogVersion else "Что нового",
                        color = Cream,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "[+] добавлено   [-] убрано   [/] изменено   [~] прочее",
                        color = Color.White.copy(alpha = 0.5f),
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
            }

            Spacer(Modifier.height(18.dp))

            Column(Modifier.weight(1f).fillMaxWidth()) {
                if (changelogEntries.isEmpty()) {
                    Text(
                        "Описание изменений не добавлено.",
                        color = Color.White.copy(alpha = 0.85f),
                        style = MaterialTheme.typography.bodyLarge,
                        modifier = Modifier.align(Alignment.Start),
                    )
                } else {
                    LazyColumn(Modifier.weight(1f).fillMaxWidth()) {
                        itemsIndexed(changelogEntries) { index, entry ->
                            when (entry) {
                                is ChangelogEntry.Header -> Text(
                                    entry.text,
                                    color = Cream,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(top = 14.dp, bottom = 8.dp),
                                )
                                is ChangelogEntry.Item -> Column {
                                    Row(
                                        Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 9.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Box(
                                            Modifier
                                                .size(10.dp)
                                                .clip(RoundedCornerShape(3.dp))
                                                .background(entry.kind.badgeBackground),
                                        )
                                        Spacer(Modifier.width(12.dp))
                                        Text(
                                            entry.text,
                                            color = Color.White.copy(alpha = 0.92f),
                                            style = MaterialTheme.typography.bodyLarge,
                                            modifier = Modifier.weight(1f),
                                        )
                                    }
                                    if (index < changelogEntries.lastIndex) {
                                        HorizontalDivider(color = Color.White.copy(alpha = 0.07f))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Spacer(Modifier.height(16.dp))

            Button(
                onClick = { launchPuUI() },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(20.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Clay, contentColor = Cream),
            ) {
                Icon(Icons.Filled.PlayArrow, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("Открыть PuUI", fontSize = 16.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}
