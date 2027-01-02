package com.whscomply.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.File
import java.util.UUID

/** A native shell around the live WHSCOMPLY site, with the phone features the site cannot reach itself. */
class MainActivity : AppCompatActivity() {

    private lateinit var prefs: Prefs
    private lateinit var webView: WebView
    private lateinit var refresh: SwipeRefreshLayout
    private lateinit var progress: ProgressBar
    private lateinit var offlineView: View
    private lateinit var lockView: View

    private var locked = false
    private var unlocking = false
    // Camera, file picker, share sheet and browser tab leave the app briefly. That is not "going away".
    private var internalLaunch = false
    private var printWebView: WebView? = null

    private var onPermissions: ((Map<String, Boolean>) -> Unit)? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraFile: File? = null
    private var cameraUri: Uri? = null

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            val done = onPermissions
            onPermissions = null
            done?.invoke(result)
        }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = fileCallback ?: return@registerForActivityResult
            fileCallback = null
            var picked: Array<Uri>? = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            val photo = cameraFile
            if (picked.isNullOrEmpty() && result.resultCode == RESULT_OK && photo != null && photo.length() > 0) {
                picked = arrayOf(cameraUri ?: Uri.fromFile(photo))
            }
            cameraFile = null
            cameraUri = null
            callback.onReceiveValue(picked)
        }

    // region Lifecycle

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)
        Exports.clean(this)
        locked = prefs.requireUnlock

        webView = WebView(this)
        refresh = SwipeRefreshLayout(this).apply {
            addView(webView)
            setColorSchemeResources(R.color.accent)
            setOnRefreshListener { webView.reload() }
        }
        progress = ProgressBar(this).apply {
            isIndeterminate = true
            layoutParams = FrameLayout.LayoutParams(dp(40), dp(40), Gravity.CENTER)
        }
        offlineView = buildOfflineView().apply { visibility = View.GONE }
        lockView = buildLockView().apply { visibility = if (locked) View.VISIBLE else View.GONE }

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            addView(refresh, match())
            addView(progress)
            addView(offlineView, match())
            addView(lockView, match())
            // Android 15 draws behind the system bars; keep the page clear of them and of the keyboard.
            setOnApplyWindowInsetsListener { v, insets ->
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                WindowInsets.CONSUMED
            }
        }
        setContentView(root)
        val night = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
            android.content.res.Configuration.UI_MODE_NIGHT_YES
        androidx.core.view.WindowCompat.getInsetsController(window, root).isAppearanceLightStatusBars = !night

        configureWebView()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        load(requestedPath(intent) ?: Config.START)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        requestedPath(intent)?.let { load(it) }
    }

    override fun onResume() {
        super.onResume()
        internalLaunch = false
        webView.onResume()
        // Hides the records in the recent apps screen when the lock is on.
        if (prefs.requireUnlock) {
            window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
        if (!prefs.requireUnlock) setLocked(false)
        if (locked) authenticate()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onStop() {
        if (prefs.requireUnlock && !internalLaunch) setLocked(true)
        super.onStop()
    }

    override fun onDestroy() {
        printWebView?.destroy()
        printWebView = null
        refresh.removeAllViews()
        webView.destroy()
        super.onDestroy()
    }

    // endregion

    // region Web view

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            // Turns on the site's local storage and service worker, which keep pages usable on poor signal.
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
            userAgentString = "$userAgentString WHSCOMPLYAndroid/1.0"
        }
        android.webkit.CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, false)
        }

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        ) {
            val origins = setOf(Config.ORIGIN)
            WebViewCompat.addWebMessageListener(webView, "whsApp", origins, ::onPageMessage)
            WebViewCompat.addDocumentStartJavaScript(webView, Bridge.script, origins)
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return false
                val uri = request.url
                return when (uri.scheme) {
                    "blob", "data", "about" -> false
                    "http", "https" -> {
                        if (Config.isOurs(uri)) {
                            if (Config.isBlocked(uri.path.orEmpty().ifEmpty { "/" })) {
                                load(Config.START)
                                true
                            } else {
                                false
                            }
                        } else {
                            openInBrowserTab(uri)
                            true
                        }
                    }
                    // mailto:, tel: and the like open in their own apps.
                    else -> {
                        try {
                            internalLaunch = true
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                        } catch (_: ActivityNotFoundException) {
                            internalLaunch = false
                        }
                        true
                    }
                }
            }

            override fun onPageFinished(view: WebView, url: String) {
                showOffline(false)
                progress.visibility = View.GONE
                refresh.isRefreshing = false
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (!request.isForMainFrame) return
                progress.visibility = View.GONE
                refresh.isRefreshing = false
                showOffline(true)
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // The page's process was stopped to free memory. Start the screen again.
                recreate()
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                if (!Config.isOurs(Uri.parse(origin))) {
                    callback.invoke(origin, false, false)
                    return
                }
                withPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)) {
                    callback.invoke(origin, it.values.any { granted -> granted }, false)
                }
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                if (!Config.isOurs(request.origin)) {
                    request.deny()
                    return
                }
                val needed = mutableMapOf<String, String>() // web resource -> Android permission
                for (r in request.resources) {
                    when (r) {
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE -> needed[r] = Manifest.permission.CAMERA
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE -> needed[r] = Manifest.permission.RECORD_AUDIO
                    }
                }
                if (needed.isEmpty()) {
                    request.deny()
                    return
                }
                withPermissions(needed.values.toTypedArray()) { result ->
                    val ok = needed.filterValues { result[it] == true }.keys.toTypedArray()
                    if (ok.isEmpty()) request.deny() else request.grant(ok)
                }
            }

            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                chooseFile(params)
                return true
            }

            // The site's "Delete?" questions would otherwise silently answer no.
            override fun onJsAlert(view: WebView, url: String, message: String, result: android.webkit.JsResult): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                    .setOnCancelListener { result.confirm() }
                    .show()
                return true
            }

            override fun onJsConfirm(view: WebView, url: String, message: String, result: android.webkit.JsResult): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }
        }

        // Exports arrive as blob: links the app cannot fetch itself, so the page reads them and hands them over.
        webView.setDownloadListener { url, _, disposition, mime, _ ->
            val name = URLUtil.guessFileName(url, disposition, mime)
            if (url.startsWith("blob:") || url.startsWith("data:") || url.startsWith(Config.ORIGIN)) {
                webView.evaluateJavascript(
                    "window.__whsSave && window.__whsSave(${JSONObject.quote(url)}, ${JSONObject.quote(name)}, ${JSONObject.quote(mime.orEmpty())})",
                    null
                )
            }
        }
    }

    private fun load(path: String) {
        progress.visibility = View.VISIBLE
        showOffline(false)
        webView.loadUrl(Config.url(path))
    }

    private fun requestedPath(intent: Intent?): String? {
        val path = intent?.getStringExtra("path") ?: return null
        return if (path.startsWith("/") && !path.startsWith("//")) path else null
    }

    private fun showOffline(on: Boolean) {
        offlineView.visibility = if (on) View.VISIBLE else View.GONE
    }

    private fun openInBrowserTab(uri: Uri) {
        internalLaunch = true
        try {
            CustomTabsIntent.Builder().build().launchUrl(this, uri)
        } catch (_: ActivityNotFoundException) {
            internalLaunch = false
        }
    }

    // endregion

    // region Messages from the page

    private fun onPageMessage(
        view: WebView,
        message: WebMessageCompat,
        sourceOrigin: Uri,
        isMainFrame: Boolean,
        reply: JavaScriptReplyProxy
    ) {
        if (!isMainFrame || sourceOrigin.toString() != Config.ORIGIN) return
        val body = try { JSONObject(message.data ?: return) } catch (_: Exception) { return }
        val id = body.optInt("id")
        fun answer(result: Boolean) =
            reply.postMessage(JSONObject().put("id", id).put("result", result).toString())

        when (body.optString("type")) {
            "print" -> {
                printPage()
                answer(true)
            }
            "printHtml" -> {
                val html = body.optString("html")
                if (html.isNotEmpty() && html.length < 2_000_000) printHtml(html)
                answer(true)
            }
            "aiConsent" -> askAiConsent(::answer)
            "saveFile" -> {
                val name = body.optString("name", "export")
                val mime = body.optString("mime")
                val data = body.optString("data")
                // Decoding a large export stays off the screen thread.
                Thread {
                    val file = Exports.save(this, name, mime, data)
                    runOnUiThread {
                        if (file != null && !isFinishing) {
                            internalLaunch = true
                            Exports.share(this, file, mime)
                        }
                    }
                }.start()
                answer(true)
            }
        }
    }

    private fun askAiConsent(answer: (Boolean) -> Unit) {
        if (prefs.aiConsent) {
            answer(true)
            return
        }
        var answered = false
        fun once(value: Boolean) {
            if (!answered) {
                answered = true
                answer(value)
            }
        }
        AlertDialog.Builder(this)
            .setTitle("Use AI features?")
            .setMessage(
                "What you type or attach, and the site records needed to answer, are sent to Anthropic " +
                    "(the maker of Claude) to write the reply. Do not include information you are not allowed to share."
            )
            .setNegativeButton("Don't allow") { _, _ -> once(false) }
            .setPositiveButton("Allow") { _, _ ->
                prefs.aiConsent = true
                once(true)
            }
            .setOnCancelListener { once(false) }
            .show()
    }

    private fun printPage() {
        val name = webView.title?.takeIf { it.isNotBlank() } ?: "WHSCOMPLY"
        val manager = getSystemService(Context.PRINT_SERVICE) as PrintManager
        manager.print(name, webView.createPrintDocumentAdapter(name), PrintAttributes.Builder().build())
    }

    /** Prints HTML the site built, such as a report, instead of the page on screen. */
    private fun printHtml(html: String) {
        printWebView?.destroy()
        val printer = WebView(this)
        printer.settings.javaScriptEnabled = false
        printer.settings.allowFileAccess = false
        printer.settings.allowContentAccess = false
        printer.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                val name = "WHSCOMPLY report"
                val manager = getSystemService(Context.PRINT_SERVICE) as PrintManager
                manager.print(name, view.createPrintDocumentAdapter(name), PrintAttributes.Builder().build())
            }
        }
        printWebView = printer
        printer.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
    }

    // endregion

    // region Permissions and files

    private fun withPermissions(permissions: Array<String>, then: (Map<String, Boolean>) -> Unit) {
        val missing = permissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            then(permissions.associateWith { true })
            return
        }
        onPermissions?.invoke(emptyMap())
        onPermissions = { result -> then(permissions.associateWith { p -> result[p] == true || p !in missing }) }
        permissionLauncher.launch(missing.toTypedArray())
    }

    /** Opens the file picker, with the camera offered first when the site asks for photos. */
    private fun chooseFile(params: WebChromeClient.FileChooserParams) {
        val wantsImage = params.acceptTypes.isEmpty() || params.acceptTypes.any { it.isBlank() || it.startsWith("image") || it == "*/*" }
        if (!wantsImage) {
            launchChooser(params, null)
            return
        }
        // The camera app can only be started once this app's own camera permission is settled.
        withPermissions(arrayOf(Manifest.permission.CAMERA)) { granted ->
            val camera = if (granted[Manifest.permission.CAMERA] == true) cameraIntent() else null
            launchChooser(params, camera)
        }
    }

    private fun cameraIntent(): Intent? {
        val folder = File(cacheDir, "captures").apply { mkdirs() }
        val file = File(folder, "${UUID.randomUUID()}.jpg")
        val uri = FileProvider.getUriForFile(this, "$packageName.files", file)
        val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
            putExtra(MediaStore.EXTRA_OUTPUT, uri)
            clipData = ClipData.newRawUri("", uri)
            addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        if (intent.resolveActivity(packageManager) == null) return null
        cameraFile = file
        cameraUri = uri
        return intent
    }

    private fun launchChooser(params: WebChromeClient.FileChooserParams, camera: Intent?) {
        internalLaunch = true
        val intent = if (params.isCaptureEnabled && camera != null) {
            camera
        } else {
            Intent.createChooser(params.createIntent(), null).also {
                if (camera != null) it.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
            }
        }
        try {
            fileChooserLauncher.launch(intent)
        } catch (_: ActivityNotFoundException) {
            internalLaunch = false
            fileCallback?.onReceiveValue(null)
            fileCallback = null
        }
    }

    // endregion

    // region Lock

    private fun setLocked(value: Boolean) {
        locked = value
        lockView.visibility = if (value) View.VISIBLE else View.GONE
    }

    private fun authenticate() {
        if (!locked || unlocking) return
        val allowed = BIOMETRIC_WEAK or DEVICE_CREDENTIAL
        // A phone with no screen lock cannot verify anyone, so it is not locked out.
        if (BiometricManager.from(this).canAuthenticate(allowed) != BiometricManager.BIOMETRIC_SUCCESS) {
            setLocked(false)
            return
        }
        unlocking = true
        val prompt = BiometricPrompt(
            this,
            ContextCompat.getMainExecutor(this),
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    unlocking = false
                    setLocked(false)
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    unlocking = false
                }
            }
        )
        prompt.authenticate(
            BiometricPrompt.PromptInfo.Builder()
                .setTitle("Unlock your site records")
                .setAllowedAuthenticators(allowed)
                .build()
        )
    }

    // endregion

    // region Screens drawn by the app

    private fun buildOfflineView(): View = centered(
        "No connection",
        "WHSCOMPLY could not be reached. Records already saved on this phone are safe.",
        "Try again"
    ) {
        val current = webView.url
        showOffline(false)
        progress.visibility = View.VISIBLE
        if (current.isNullOrEmpty()) load(Config.START) else webView.loadUrl(current)
    }

    private fun buildLockView(): View = centered("WHSCOMPLY is locked", null, "Unlock") { authenticate() }

    private fun centered(title: String, message: String?, button: String, onClick: () -> Unit): View {
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(32), dp(32), dp(32), dp(32))
            // Opaque, so the page behind is never visible and never receives a tap.
            val tv = TypedValue()
            theme.resolveAttribute(android.R.attr.colorBackground, tv, true)
            setBackgroundColor(tv.data)
            isClickable = true
        }
        column.addView(TextView(this).apply {
            text = title
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
        })
        if (message != null) {
            column.addView(TextView(this).apply {
                text = message
                alpha = 0.7f
                gravity = Gravity.CENTER
                setPadding(0, dp(12), 0, 0)
            })
        }
        column.addView(Button(this).apply {
            text = button
            setOnClickListener { onClick() }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(20)
        })
        return column
    }

    private fun match() = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
    )

    private fun dp(v: Int) = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics
    ).toInt()

    // endregion
}
