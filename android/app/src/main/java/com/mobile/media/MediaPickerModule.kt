package com.mobile.media

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.Executors

class MediaPickerModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private val executor = Executors.newSingleThreadExecutor()

    @Volatile
    private var pendingPromise: Promise? = null

    @Volatile
    private var pendingMaxCount: Int = 5

    companion object {
        private const val REQUEST_PICK_IMAGES = 9101
        private const val REQUEST_PICK_FILES = 9102
    }

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "MediaPickerModule"

    @ReactMethod
    fun pickImages(maxCount: Int, promise: Promise) {
        val activity = reactApplicationContext.currentActivity
        if (activity == null) {
            promise.reject("E_NO_ACTIVITY", "Current activity is unavailable.")
            return
        }
        if (pendingPromise != null) {
            promise.reject("E_PICKER_BUSY", "A file picker is already open.")
            return
        }

        val limit = maxCount.coerceIn(1, 20)
        pendingPromise = promise
        pendingMaxCount = limit

        try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                Intent(MediaStore.ACTION_PICK_IMAGES).apply {
                    if (limit > 1) {
                        putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, limit)
                    }
                }
            } else {
                Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "image/*"
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, limit > 1)
                    addCategory(Intent.CATEGORY_OPENABLE)
                }
            }

            val finalIntent = if (intent.resolveActivity(activity.packageManager) != null) {
                intent
            } else {
                Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "image/*"
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, limit > 1)
                    addCategory(Intent.CATEGORY_OPENABLE)
                }
            }

            activity.startActivityForResult(finalIntent, REQUEST_PICK_IMAGES)
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("E_PICKER_LAUNCH_FAILED", e.message, e)
        }
    }

    @ReactMethod
    fun pickFiles(mimeTypes: ReadableArray?, allowMultiple: Boolean, maxCount: Int, promise: Promise) {
        val activity = reactApplicationContext.currentActivity
        if (activity == null) {
            promise.reject("E_NO_ACTIVITY", "Current activity is unavailable.")
            return
        }
        if (pendingPromise != null) {
            promise.reject("E_PICKER_BUSY", "A file picker is already open.")
            return
        }

        val limit = if (allowMultiple) maxCount.coerceIn(1, 20) else 1
        pendingPromise = promise
        pendingMaxCount = limit

        try {
            val mimes = mutableListOf<String>()
            if (mimeTypes != null) {
                for (i in 0 until mimeTypes.size()) {
                    val valStr = mimeTypes.getString(i)?.trim().orEmpty()
                    if (valStr.isNotEmpty()) mimes.add(valStr)
                }
            }

            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = if (mimes.size == 1) mimes[0] else "*/*"
                if (mimes.size > 1) {
                    putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray())
                }
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
            }

            activity.startActivityForResult(intent, REQUEST_PICK_FILES)
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("E_PICKER_LAUNCH_FAILED", e.message, e)
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != REQUEST_PICK_IMAGES && requestCode != REQUEST_PICK_FILES) {
            return
        }

        val promise = pendingPromise ?: return
        val maxCount = pendingMaxCount
        pendingPromise = null

        if (resultCode != Activity.RESULT_OK || data == null) {
            promise.reject("E_PICKER_CANCELLED", "File selection was cancelled.")
            return
        }

        val uris = mutableListOf<Uri>()
        val clipData = data.clipData
        if (clipData != null && clipData.itemCount > 0) {
            val count = minOf(clipData.itemCount, maxCount)
            for (i in 0 until count) {
                clipData.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        } else {
            data.data?.let { uris.add(it) }
        }

        if (uris.isEmpty()) {
            promise.reject("E_PICKER_CANCELLED", "No files were selected.")
            return
        }

        executor.execute {
            try {
                val results = Arguments.createArray()
                val cacheDir = File(reactApplicationContext.cacheDir, "picked_media").apply {
                    if (!exists()) mkdirs()
                }
                val resolver = reactApplicationContext.contentResolver

                for (uri in uris) {
                    val rawMime = resolver.getType(uri)?.trim()?.lowercase()
                        ?: "application/octet-stream"
                    val mime = if (rawMime == "image/jpg") "image/jpeg" else rawMime

                    var displayName = ""
                    resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                        if (cursor.moveToFirst()) {
                            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                            if (idx >= 0) {
                                displayName = cursor.getString(idx)?.trim().orEmpty()
                            }
                        }
                    }

                    val extFromName = displayName.substringAfterLast('.', "").lowercase()
                    val extFromMime = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime).orEmpty()
                    val safeExt = when {
                        extFromName.isNotEmpty() && extFromName.length <= 8 -> extFromName
                        extFromMime.isNotEmpty() -> extFromMime
                        mime.startsWith("image/") -> "jpg"
                        else -> "bin"
                    }

                    val safeFileName = if (displayName.isNotEmpty() && displayName.contains('.')) {
                        displayName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                    } else {
                        "upload_${System.currentTimeMillis()}.$safeExt"
                    }

                    val destFile = File(cacheDir, "${UUID.randomUUID()}_$safeFileName")
                    var copiedBytes = 0L

                    resolver.openInputStream(uri)?.use { input ->
                        FileOutputStream(destFile).use { output ->
                            val buf = ByteArray(8192)
                            var read: Int
                            while (input.read(buf).also { read = it } != -1) {
                                output.write(buf, 0, read)
                                copiedBytes += read
                            }
                        }
                    } ?: throw IllegalStateException("Unable to read selected file.")

                    val map = Arguments.createMap()
                    map.putString("uri", Uri.fromFile(destFile).toString())
                    map.putString("name", safeFileName)
                    map.putString("type", mime)
                    map.putDouble("size", copiedBytes.toDouble())
                    results.pushMap(map)
                }

                promise.resolve(results)
            } catch (e: Exception) {
                promise.reject("E_FILE_PREPARE_FAILED", e.message, e)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        // Not required
    }
}
