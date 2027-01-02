package com.malines.app.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Downloads world-owned map assets from the active server and caches them
 * persistently (verified by size and SHA-256). The APK only carries the
 * renderer; even very large server maps are fetched once and then reused
 * offline from local storage.
 */
class MapAssetStore(
    context: Context,
    private val api: MalinesApi,
) {
    private val appContext = context.applicationContext
    private val contentStore = ServerContentStore(appContext)

    suspend fun loadGeometryJson(apiBase: String, asset: MapAsset?): String? =
        withContext(Dispatchers.IO) {
            if (asset == null) return@withContext null
            val spec = PresentationAssetSpec(
                path = asset.path,
                url = asset.url,
                size = asset.size,
                sha256 = asset.sha256,
            )
            contentStore.ensureAsset(apiBase, spec)?.let { file ->
                runCatching { file.readText() }.getOrNull()?.let { return@withContext it }
            }

            // Offline fallback: reuse the newest cached JSON world map, even if
            // the server published a newer digest before the device went dark.
            listOf(
                File(appContext.getExternalFilesDir(null) ?: appContext.filesDir, "malines-content/assets"),
                File(appContext.filesDir, "map-assets"),
            ).forEach { dir ->
                dir.listFiles()
                    ?.filter { it.isFile && it.name.endsWith(".json") }
                    ?.sortedByDescending { it.lastModified() }
                    ?.forEach { file ->
                        val text = runCatching { file.readText() }.getOrNull()
                        if (text != null) return@withContext text
                    }
            }
            null
        }

    companion object {
        fun sha256Hex(bytes: ByteArray): String = ServerContentStore.sha256Hex(bytes)
    }
}
