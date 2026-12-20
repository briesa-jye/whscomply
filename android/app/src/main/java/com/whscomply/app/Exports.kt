package com.whscomply.app

import android.content.Context
import android.content.Intent
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID

/** Saves a file the site exported, and offers it to the share sheet. */
object Exports {
    private const val MAX_BASE64 = 70_000_000 // about 50 MB of file

    fun save(context: Context, name: String, mime: String, base64: String): File? {
        if (base64.isEmpty() || base64.length > MAX_BASE64) return null
        val bytes = try { Base64.decode(base64, Base64.DEFAULT) } catch (_: IllegalArgumentException) { return null }
        val folder = File(context.cacheDir, "exports/${UUID.randomUUID()}").apply { mkdirs() }
        // Only the file's own name: nothing the page sends can point outside the folder.
        val safe = File(name).name.ifBlank { "export" }.replace(Regex("[^A-Za-z0-9._ -]"), "_")
        return File(folder, safe).also { it.writeBytes(bytes) }
    }

    fun share(context: Context, file: File, mime: String) {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = mime.ifBlank { "application/octet-stream" }
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(send, file.name))
    }

    /** Old exports and camera captures are cleared when the app starts. */
    fun clean(context: Context) {
        File(context.cacheDir, "exports").deleteRecursively()
        File(context.cacheDir, "captures").deleteRecursively()
    }
}
