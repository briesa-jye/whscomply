package com.whscomply.app

import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat

/** The two privacy switches, the same as iOS Settings > WHSCOMPLY. */
class SettingsActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = Prefs(this)
        val pad = dp(20)

        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
        }
        column.addView(title("Privacy"))
        column.addView(toggle("Require screen lock", prefs.requireUnlock) { prefs.requireUnlock = it })
        column.addView(note("Asks for your fingerprint, face or screen lock each time you return to the app."))
        column.addView(title("AI"))
        column.addView(toggle("Allow AI features", prefs.aiConsent) { prefs.aiConsent = it })
        column.addView(note("Lets the assistant send your questions to Anthropic."))

        setContentView(column)
        supportActionBar?.title = getString(R.string.settings_title)
        window.decorView.setOnApplyWindowInsetsListener { v, insets ->
            val bars = insets.getInsets(android.view.WindowInsets.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
    }

    private fun dp(v: Int) = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics
    ).toInt()

    private fun title(text: String) = TextView(this).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(getColor(R.color.accent))
        setPadding(0, dp(16), 0, dp(4))
    }

    private fun note(text: String) = TextView(this).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        alpha = 0.7f
        setPadding(0, dp(2), 0, dp(8))
    }

    private fun toggle(text: String, on: Boolean, changed: (Boolean) -> Unit) = SwitchCompat(this).apply {
        this.text = text
        isChecked = on
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52))
        setOnCheckedChangeListener { _, checked -> changed(checked) }
    }
}
