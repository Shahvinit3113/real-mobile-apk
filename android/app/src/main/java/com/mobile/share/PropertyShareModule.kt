package com.mobile.share

import android.content.ClipData
import android.content.ClipDescription
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import com.facebook.common.executors.CallerThreadExecutor
import com.facebook.common.memory.PooledByteBuffer
import com.facebook.common.references.CloseableReference
import com.facebook.datasource.BaseDataSubscriber
import com.facebook.datasource.DataSource
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.common.RotationOptions
import com.facebook.imagepipeline.image.EncodedImage
import com.facebook.imagepipeline.request.ImageRequest
import com.facebook.imagepipeline.request.ImageRequestBuilder
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.modules.network.OkHttpClientProvider
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.concurrent.Callable
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request

class PropertyShareModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val shareExecutor = Executors.newSingleThreadExecutor()
    private val downloadPool = Executors.newFixedThreadPool(5)
    private val mainHandler = Handler(Looper.getMainLooper())

    private data class PreparedMediaResult(
        val uris: List<Uri>,
        val firstError: String?,
    )

    override fun getName(): String = "PropertyShareModule"

    private fun prepareShareFiles(imageUrls: List<String>): PreparedMediaResult {
        val ctx = reactApplicationContext
        val rootShareDir = File(ctx.cacheDir, "shared_property_media").apply {
            if (!exists()) {
                mkdirs()
            } else {
                val cutoff = System.currentTimeMillis() - 10 * 60 * 1000L
                listFiles()?.forEach { child ->
                    if (child.lastModified() < cutoff) {
                        child.deleteRecursively()
                    }
                }
            }
        }

        val batchDir = File(rootShareDir, "batch_${System.currentTimeMillis()}").apply {
            mkdirs()
        }

        val authority = "${ctx.packageName}.fileprovider"
        val targets = imageUrls.take(5)

        val tasks = targets.mapIndexed { index, rawUrl ->
            downloadPool.submit(Callable<Pair<Uri?, String?>> {
                val trimmed = rawUrl.trim()
                if (trimmed.isEmpty()) return@Callable Pair(null, null)

                try {
                    val destFile = resolveSingleImageToFile(trimmed, batchDir, index + 1)
                    if (destFile != null && destFile.exists() && destFile.length() > 0L) {
                        Pair(FileProvider.getUriForFile(ctx, authority, destFile), null)
                    } else {
                        Pair(null, "Empty or invalid image data")
                    }
                } catch (e: Exception) {
                    Pair(null, e.message ?: e.javaClass.simpleName)
                }
            })
        }

        val uris = mutableListOf<Uri>()
        var firstError: String? = null
        for (future in tasks) {
            try {
                val (uri, err) = future.get(30, TimeUnit.SECONDS)
                if (uri != null) {
                    uris.add(uri)
                } else if (firstError == null && !err.isNullOrBlank()) {
                    firstError = err
                }
            } catch (e: Exception) {
                if (firstError == null) {
                    firstError = e.message ?: "Timed out downloading image"
                }
            }
        }

        return PreparedMediaResult(uris = uris, firstError = firstError)
    }

    private fun resolveSingleImageToFile(urlStr: String, targetDir: File, index: Int): File? {
        return when {
            urlStr.startsWith("http://", ignoreCase = true) ||
                urlStr.startsWith("https://", ignoreCase = true) -> {
                val normalizedUrl = normalizeHttpUrl(urlStr)
                tryCopyFromFrescoDiskCache(normalizedUrl, targetDir, index)
                    ?: downloadWithOkHttp(normalizedUrl, targetDir, index)
            }
            urlStr.startsWith("file://", ignoreCase = true) -> {
                val src = File(Uri.parse(urlStr).path ?: return null)
                if (!src.exists() || src.length() == 0L) return null
                val bytes = src.inputStream().use { it.readBytes() }
                writeValidatedImageBytes(bytes, null, src.extension, targetDir, index)
            }
            urlStr.startsWith("content://", ignoreCase = true) -> {
                val uri = Uri.parse(urlStr)
                val mime = reactApplicationContext.contentResolver.getType(uri)
                val bytes = reactApplicationContext.contentResolver.openInputStream(uri)?.use {
                    it.readBytes()
                } ?: return null
                writeValidatedImageBytes(bytes, mime, null, targetDir, index)
            }
            urlStr.startsWith("data:image/", ignoreCase = true) -> {
                val commaIdx = urlStr.indexOf(',')
                if (commaIdx <= 0) return null
                val meta = urlStr.substring(5, commaIdx)
                val mime = meta.substringBefore(';').lowercase()
                val base64Data = urlStr.substring(commaIdx + 1)
                val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                writeValidatedImageBytes(bytes, mime, null, targetDir, index)
            }
            else -> null
        }
    }

    private fun normalizeHttpUrl(raw: String): String {
        return raw.trim().replace(" ", "%20")
    }

    private fun tryCopyFromFrescoDiskCache(urlStr: String, targetDir: File, index: Int): File? {
        return try {
            if (!Fresco.hasBeenInitialized()) return null
            val request = ImageRequestBuilder.newBuilderWithSource(Uri.parse(urlStr))
                .setRotationOptions(RotationOptions.disableRotation())
                .setLowestPermittedRequestLevel(ImageRequest.RequestLevel.DISK_CACHE)
                .build()

            val dataSource = Fresco.getImagePipeline().fetchEncodedImage(request, reactApplicationContext)
            val latch = CountDownLatch(1)
            var cachedBytes: ByteArray? = null

            dataSource.subscribe(
                object : BaseDataSubscriber<CloseableReference<PooledByteBuffer>>() {
                    override fun onNewResultImpl(
                        ds: DataSource<CloseableReference<PooledByteBuffer>>
                    ) {
                        if (!ds.isFinished) return
                        val ref = ds.result
                        var encoded: EncodedImage? = null
                        try {
                            if (ref != null) {
                                encoded = EncodedImage(ref)
                                encoded.inputStream?.use { stream ->
                                    cachedBytes = stream.readBytes()
                                }
                            }
                        } catch (_: Exception) {
                        } finally {
                            EncodedImage.closeSafely(encoded)
                            CloseableReference.closeSafely(ref)
                            latch.countDown()
                        }
                    }

                    override fun onFailureImpl(
                        ds: DataSource<CloseableReference<PooledByteBuffer>>
                    ) {
                        latch.countDown()
                    }
                },
                CallerThreadExecutor.getInstance()
            )

            latch.await(3, TimeUnit.SECONDS)
            dataSource.close()

            val bytes = cachedBytes ?: return null
            val extFromUrl = extractExtensionFromUrl(urlStr)
            writeValidatedImageBytes(bytes, null, extFromUrl, targetDir, index)
        } catch (_: Throwable) {
            null
        }
    }

    private fun buildShareHttpClient(): OkHttpClient {
        return OkHttpClientProvider.getOkHttpClient()
            .newBuilder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .build()
    }

    private fun downloadWithOkHttp(urlStr: String, targetDir: File, index: Int): File {
        val client = buildShareHttpClient()
        try {
            return executeOkHttpDownload(client, urlStr, targetDir, index)
        } catch (firstEx: Exception) {
            if (urlStr.startsWith("http://", ignoreCase = true)) {
                val httpsUrl = "https://" + urlStr.substring(7)
                return executeOkHttpDownload(client, httpsUrl, targetDir, index)
            }
            throw firstEx
        }
    }

    private fun executeOkHttpDownload(
        client: OkHttpClient,
        urlStr: String,
        targetDir: File,
        index: Int
    ): File {
        val request = Request.Builder()
            .url(urlStr)
            .header("User-Agent", "Mozilla/5.0 (Linux; Android) EstateFlow/1.0")
            .header("Accept", "image/jpeg,image/png,image/webp,image/*,*/*;q=0.8")
            .get()
            .build()

        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IllegalStateException("HTTP ${response.code}")
            }
            val body = response.body ?: throw IllegalStateException("Empty response body")
            val contentType = response.header("Content-Type")
                ?.substringBefore(';')
                ?.trim()
                ?.lowercase()
            val bytes = body.byteStream().use { stream: InputStream -> stream.readBytes() }
            val extFromUrl = extractExtensionFromUrl(urlStr)
            return writeValidatedImageBytes(bytes, contentType, extFromUrl, targetDir, index)
                ?: throw IllegalStateException("Unsupported or empty image payload")
        }
    }

    private fun extractExtensionFromUrl(urlStr: String): String? {
        return Uri.parse(urlStr).lastPathSegment
            ?.substringAfterLast('.', "")
            ?.lowercase()
            ?.takeIf { it in setOf("jpg", "jpeg", "png", "webp", "gif") }
    }

    private fun detectExtensionFromMagicBytes(bytes: ByteArray): String? {
        if (bytes.size >= 3 &&
            bytes[0] == 0xFF.toByte() &&
            bytes[1] == 0xD8.toByte() &&
            bytes[2] == 0xFF.toByte()
        ) {
            return "jpg"
        }
        if (bytes.size >= 8 &&
            bytes[0] == 0x89.toByte() &&
            bytes[1] == 0x50.toByte() &&
            bytes[2] == 0x4E.toByte() &&
            bytes[3] == 0x47.toByte()
        ) {
            return "png"
        }
        if (bytes.size >= 4 &&
            bytes[0] == 0x47.toByte() &&
            bytes[1] == 0x49.toByte() &&
            bytes[2] == 0x46.toByte() &&
            bytes[3] == 0x38.toByte()
        ) {
            return "gif"
        }
        if (bytes.size >= 12 &&
            bytes[0] == 0x52.toByte() &&
            bytes[1] == 0x49.toByte() &&
            bytes[2] == 0x46.toByte() &&
            bytes[3] == 0x46.toByte() &&
            bytes[8] == 0x57.toByte() &&
            bytes[9] == 0x45.toByte() &&
            bytes[10] == 0x42.toByte() &&
            bytes[11] == 0x50.toByte()
        ) {
            return "webp"
        }
        return null
    }

    private fun writeValidatedImageBytes(
        bytes: ByteArray,
        mimeType: String?,
        fallbackExt: String?,
        targetDir: File,
        index: Int
    ): File? {
        if (bytes.isEmpty()) return null

        val cleanMime = mimeType?.trim()?.lowercase()?.let {
            if (it == "image/jpg") "image/jpeg" else it
        }
        if (cleanMime != null &&
            cleanMime.isNotEmpty() &&
            !cleanMime.startsWith("image/") &&
            cleanMime != "application/octet-stream" &&
            detectExtensionFromMagicBytes(bytes) == null
        ) {
            return null
        }

        val magicExt = detectExtensionFromMagicBytes(bytes)
        val mimeExt = cleanMime?.let { MimeTypeMap.getSingleton().getExtensionFromMimeType(it) }
        val urlExt = fallbackExt?.lowercase()?.takeIf {
            it in setOf("jpg", "jpeg", "png", "webp", "gif")
        }

        val ext = magicExt ?: mimeExt ?: urlExt ?: return null
        val normalizedExt = if (ext == "jpeg") "jpg" else ext

        val outFile = File(targetDir, "property_${index}.$normalizedExt")
        FileOutputStream(outFile).use { output ->
            output.write(bytes)
        }
        return outFile
    }

    private fun grantUriPermissionsForShare(intent: Intent, uris: List<Uri>) {
        if (uris.isEmpty()) return
        try {
            val pm = reactApplicationContext.packageManager
            val resolveInfos = pm.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY)
            for (info in resolveInfos) {
                val pkgName = info.activityInfo?.packageName ?: continue
                for (uri in uris) {
                    try {
                        reactApplicationContext.grantUriPermission(
                            pkgName,
                            uri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        )
                    } catch (_: Exception) {
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    @ReactMethod
    fun shareProperty(text: String, imageUrls: ReadableArray?, title: String?, promise: Promise) {
        val urls = mutableListOf<String>()
        if (imageUrls != null) {
            for (i in 0 until imageUrls.size()) {
                val item = imageUrls.getString(i)?.trim().orEmpty()
                if (item.isNotEmpty()) urls.add(item)
            }
        }

        shareExecutor.execute {
            try {
                val mediaResult = if (urls.isNotEmpty()) {
                    prepareShareFiles(urls)
                } else {
                    PreparedMediaResult(emptyList(), null)
                }

                if (urls.isNotEmpty() && mediaResult.uris.isEmpty()) {
                    val detail = mediaResult.firstError?.let { " ($it)" } ?: ""
                    promise.reject(
                        "E_SHARE_IMAGES_UNAVAILABLE",
                        "Unable to load property images for sharing$detail."
                    )
                    return@execute
                }

                val contentUris = mediaResult.uris
                val subject = title?.trim()?.takeIf { it.isNotEmpty() } ?: "Property Details"

                val baseIntent = when {
                    contentUris.isEmpty() -> {
                        Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_SUBJECT, subject)
                            putExtra(Intent.EXTRA_TEXT, text)
                        }
                    }
                    contentUris.size == 1 -> {
                        val singleUri = contentUris.first()
                        val clip = ClipData(
                            ClipDescription("Property Photo", arrayOf("image/*")),
                            ClipData.Item(singleUri)
                        )
                        Intent(Intent.ACTION_SEND).apply {
                            type = "image/*"
                            putExtra(Intent.EXTRA_SUBJECT, subject)
                            putExtra(Intent.EXTRA_TEXT, text)
                            putExtra(Intent.EXTRA_STREAM, singleUri)
                            clipData = clip
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                    }
                    else -> {
                        val clip = ClipData(
                            ClipDescription("Property Photos", arrayOf("image/*")),
                            ClipData.Item(contentUris.first())
                        )
                        for (i in 1 until contentUris.size) {
                            clip.addItem(ClipData.Item(contentUris[i]))
                        }
                        Intent(Intent.ACTION_SEND_MULTIPLE).apply {
                            type = "image/*"
                            putExtra(Intent.EXTRA_SUBJECT, subject)
                            putExtra(Intent.EXTRA_TEXT, text)
                            putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(contentUris))
                            clipData = clip
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                    }
                }

                if (contentUris.isNotEmpty()) {
                    grantUriPermissionsForShare(baseIntent, contentUris)
                }

                val chooser = Intent.createChooser(baseIntent, "Share Property").apply {
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    baseIntent.clipData?.let { clipData = it }
                }

                mainHandler.post {
                    try {
                        val activity = reactApplicationContext.currentActivity
                        if (activity != null) {
                            activity.startActivity(chooser)
                        } else {
                            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            reactApplicationContext.startActivity(chooser)
                        }
                        promise.resolve(contentUris.size)
                    } catch (e: Exception) {
                        promise.reject("E_SHARE_LAUNCH_FAILED", e.message, e)
                    }
                }
            } catch (e: Exception) {
                promise.reject("E_SHARE_PREPARE_FAILED", e.message, e)
            }
        }
    }
}
