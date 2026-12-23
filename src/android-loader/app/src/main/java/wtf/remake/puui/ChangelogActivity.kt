package wtf.remake.puui

import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton

class ChangelogActivity : AppCompatActivity() {

    private enum class ChangeKind(val badgeBackground: Int, val badgeText: Int) {
        ADDED(Color.parseColor("#3D7A3A"), Color.parseColor("#B9F2A0")),
        REMOVED(Color.parseColor("#6E2B27"), Color.parseColor("#FFA69E")),
        CHANGED(Color.parseColor("#6B5518"), Color.parseColor("#FFD166")),
        OTHER(Color.parseColor("#4B3470"), Color.parseColor("#CDB4FF")),
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_changelog)

        val version = intent.getStringExtra("version").orEmpty()
        val body = intent.getStringExtra("body").orEmpty()

        val title = findViewById<TextView>(R.id.changelogTitle)
        if (version.isNotEmpty()) {
            title.text = "Что нового в " + version
        }

        val list = findViewById<LinearLayout>(R.id.changelogList)
        var itemCount = 0
        for (rawLine in body.lines()) {
            val line = rawLine.trim()
            if (line.isEmpty()) continue
            if (line.startsWith("#")) {
                list.addView(sectionTitle(line.trimStart('#').trim()))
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
            if (text.isEmpty()) continue
            list.addView(changeItem(symbol, text, kind))
            itemCount++
        }

        if (itemCount == 0) {
            val empty = TextView(this)
            empty.text = "Описание изменений не добавлено."
            empty.setTextColor(Color.parseColor("#D8FFFFFF"))
            empty.textSize = 15f
            list.addView(empty)
        }

        findViewById<MaterialButton>(R.id.openPuuiButton).setOnClickListener {
            startActivity(Intent(this, PuUIActivity::class.java))
            finish()
        }
    }

    private fun roundedDrawable(color: Int, radiusDp: Float): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = radiusDp * resources.displayMetrics.density
            setColor(color)
            setStroke(
                (1 * resources.displayMetrics.density).toInt(),
                Color.parseColor("#33FFFFFF"),
            )
        }
    }

    private fun sectionTitle(text: String): TextView {
        val title = TextView(this)
        title.text = text
        title.setTextColor(ContextCompat.getColor(this, R.color.cream))
        title.textSize = 17f
        title.setTypeface(title.typeface, android.graphics.Typeface.BOLD)
        val params = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
        params.topMargin = (14 * resources.displayMetrics.density).toInt()
        params.bottomMargin = (8 * resources.displayMetrics.density).toInt()
        title.layoutParams = params
        return title
    }

    private fun changeItem(symbol: String, text: String, kind: ChangeKind): LinearLayout {
        val density = resources.displayMetrics.density
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundedDrawable(Color.parseColor("#1FFFFFFF"), 20f)
            setPadding(
                (14 * density).toInt(),
                (12 * density).toInt(),
                (14 * density).toInt(),
                (12 * density).toInt(),
            )
        }
        val rowParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        )
        rowParams.bottomMargin = (10 * density).toInt()
        row.layoutParams = rowParams

        val badge = TextView(this).apply {
            this.text = symbol
            textSize = 13f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setTextColor(kind.badgeText)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = 12 * density
                setColor(kind.badgeBackground)
            }
        }
        val badgeParams = LinearLayout.LayoutParams(
            (44 * density).toInt(),
            (36 * density).toInt(),
        )
        badgeParams.marginEnd = (12 * density).toInt()
        badge.layoutParams = badgeParams
        row.addView(badge)

        val label = TextView(this).apply {
            this.text = text
            textSize = 15f
            setTextColor(Color.parseColor("#F2FFFFFF"))
        }
        val labelParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        label.layoutParams = labelParams
        row.addView(label)

        return row
    }
}
