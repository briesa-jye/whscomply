package com.whscomply.app

import android.content.Context
import android.net.Uri
import androidx.core.net.toUri

object Config {
    /** The live WHSCOMPLY site. Change the address here only. */
    const val ORIGIN = "https://www.whscomply.com.au"

    const val START = "/dashboard"

    /**
     * Marketing and sign-up pages. The app sends these to the dashboard: Google Play does not
     * allow selling subscriptions inside an app without Google Play Billing.
     */
    val blockedPaths = listOf("/", "/pricing", "/signup", "/solutions", "/about", "/resources", "/states", "/demo", "/enterprise")

    val origin: Uri = ORIGIN.toUri()
    val host: String get() = origin.host!!

    fun url(path: String): String = ORIGIN + (if (path.startsWith("/")) path else "/$path")

    fun isBlocked(path: String): Boolean =
        blockedPaths.any { path == it || (it != "/" && path.startsWith("$it/")) }

    fun isOurs(uri: Uri): Boolean = uri.scheme == "https" && uri.host == host
}

/** Settings kept on the phone, changed in SettingsActivity. */
class Prefs(context: Context) {
    private val store = context.getSharedPreferences("whscomply", Context.MODE_PRIVATE)

    var requireUnlock: Boolean
        get() = store.getBoolean("requireUnlock", false)
        set(v) = store.edit().putBoolean("requireUnlock", v).apply()

    var aiConsent: Boolean
        get() = store.getBoolean("aiConsent", false)
        set(v) = store.edit().putBoolean("aiConsent", v).apply()
}
