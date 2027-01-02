package com.malines.app.data

import android.content.Context
import android.os.Environment
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.security.MessageDigest

data class ResolvedPresentation(
    val spec: PresentationSpec = PresentationSpec.origens(),
    val files: Map<String, File> = emptyMap(),
    val missingAssets: List<String> = emptyList(),
) {
    fun file(path: String): File? {
        val key = path.trim()
        if (key.isEmpty()) return null
        return files[key] ?: files.entries.firstOrNull { it.key == key || it.key.endsWith("/$key") }?.value
    }

    companion object {
        fun origens(): ResolvedPresentation = ResolvedPresentation(PresentationSpec.origens())
    }
}

data class ContentCacheStats(
    val files: Int = 0,
    val bytes: Long = 0L,
)

/**
 * Persistent local storage for server-owned files: session snapshots,
 * maps, fonts, backgrounds, icons, music and intro clips.
 *
 * Files live in the app's external files directory, which is private to the
 * app, survives updates and needs no dangerous storage permission on modern
 * Android (legacy WRITE_EXTERNAL_STORAGE is declared for API 26-28 only).
 * Every downloaded asset is verified by size and SHA-256, written atomically
 * and then reused offline without touching the network.
 */
class ServerContentStore(context: Context) {
    private val appContext = context.applicationContext
    private val api = MalinesApi()

    private val rootDir: File
        get() = File(appContext.getExternalFilesDir(null) ?: appContext.filesDir, "malines-content")
            .also { it.mkdirs() }

    private val assetsDir: File
        get() = File(rootDir, "assets").also { it.mkdirs() }

    private val sessionsDir: File
        get() = File(rootDir, "sessions").also { it.mkdirs() }

    fun stats(): ContentCacheStats {
        var files = 0
        var bytes = 0L
        listOf(assetsDir, sessionsDir).forEach { dir ->
            dir.walkTopDown().filter { it.isFile }.forEach { file ->
                files += 1
                bytes += file.length()
            }
        }
        return ContentCacheStats(files, bytes)
    }

    fun saveSession(serverId: String, rawJson: String) {
        val safe = safeName(serverId.ifBlank { "server" })
        val target = File(sessionsDir, "$safe.json")
        runCatching { atomicWrite(target, rawJson.toByteArray(Charsets.UTF_8)) }
    }

    fun loadSession(serverId: String): String? {
        val safe = safeName(serverId.ifBlank { "server" })
        val file = File(sessionsDir, "$safe.json")
        if (!file.isFile) return null
        return runCatching { file.readText() }.getOrNull()
    }

    fun clearAll() {
        runCatching { assetsDir.deleteRecursively() }
        runCatching { sessionsDir.deleteRecursively() }
        runCatching { assetsDir.mkdirs() }
        runCatching { sessionsDir.mkdirs() }
    }

    fun cachedAsset(spec: PresentationAssetSpec): File? {
        val hash = spec.sha256.trim().lowercase()
        val candidates = mutableListOf<File>()
        if (hash.length == 64) {
            assetsDir.listFiles()?.filter { it.isFile && it.name.startsWith(hash) }?.let { candidates += it }
            // Migrate/read the old APK-internal map cache as well.
            val legacy = File(appContext.filesDir, "map-assets/$hash.json")
            if (legacy.isFile) candidates += legacy
        } else if (spec.path.isNotBlank()) {
            val fallback = File(File(assetsDir, "unhashed"), safePath(spec.path))
            if (fallback.isFile) candidates += fallback
        }
        return candidates.firstOrNull { file ->
            val sizeOk = spec.size <= 0L || file.length() == spec.size
            val hashOk = hash.length != 64 || file.name.startsWith(hash) || legacyHashMatches(file, hash)
            file.isFile && sizeOk && hashOk
        }
    }

    private fun packAsset(spec: PresentationAssetSpec): File? {
        val raw = spec.path.trim().trimStart('/')
        if (raw.isEmpty()) return null
        val relative = safePath(raw)
        val serverId = "ms.livocia.server"
        val roots = listOfNotNull(
            Environment.getExternalStorageDirectory(),
            appContext.getExternalFilesDir(null),
            appContext.filesDir,
        )
        val expectedHash = spec.sha256.trim().lowercase()
        fun valid(file: File): Boolean {
            if (!file.isFile || file.length() <= 0L) return false
            if (spec.size > 0L && file.length() != spec.size) return false
            if (expectedHash.length == 64) {
                val actual = runCatching { sha256Hex(file.readBytes()) }.getOrNull() ?: return false
                if (actual != expectedHash) return false
            }
            return true
        }
        for (root in roots) {
            val file = File(root, "Android/data/com.malines.app/data_server/$serverId/$relative")
            if (valid(file)) return file
            val alt = File(root, "data_server/$serverId/$relative")
            if (valid(alt)) return alt
        }
        return null
    }

    suspend fun ensureAsset(
        apiBase: String,
        spec: PresentationAssetSpec,
        token: String = "",
    ): File? = withContext(Dispatchers.IO) {
        cachedAsset(spec)?.let { return@withContext it }
        packAsset(spec)?.let { return@withContext it }
        if (spec.path.isBlank() && spec.url.isBlank()) return@withContext null

        val expectedHash = spec.sha256.trim().lowercase()
        val hasHash = expectedHash.length == 64
        for (url in candidateUrls(apiBase, spec)) {
            val bytes = try {
                api.fetchAssetBytes(url, token)
            } catch (_: Exception) {
                continue
            }
            if (bytes.isEmpty()) continue
            if (spec.size > 0L && bytes.size.toLong() != spec.size) continue
            val actualHash = sha256Hex(bytes)
            if (hasHash && actualHash != expectedHash) continue
            val target = if (hasHash) {
                File(assetsDir, "$expectedHash${extensionFor(spec.path.ifBlank { url })}")
            } else if (spec.path.isNotBlank()) {
                File(File(assetsDir, "unhashed").also { it.mkdirs() }, safePath(spec.path))
            } else {
                File(assetsDir, "$actualHash${extensionFor(url)}")
            }
            runCatching { atomicWrite(target, bytes) }
            return@withContext target.takeIf { it.isFile }
        }
        null
    }

    suspend fun preparePresentation(
        apiBase: String,
        spec: PresentationSpec,
        token: String = "",
    ): ResolvedPresentation = withContext(Dispatchers.IO) {
        val specsByPath = LinkedHashMap<String, PresentationAssetSpec>()
        spec.assets.forEach { asset ->
            if (asset.path.isNotBlank()) specsByPath[asset.path] = asset
            if (asset.url.isNotBlank()) specsByPath[asset.url] = asset
        }
        val referenced = linkedSetOf<String>()
        spec.theme.fonts.values.forEach { referenced += it }
        spec.theme.backgroundAsset.takeIf { it.isNotBlank() }?.let { referenced += it }
        spec.theme.logoAsset.takeIf { it.isNotBlank() }?.let { referenced += it }
        spec.theme.musicAsset.takeIf { it.isNotBlank() }?.let { referenced += it }
        spec.theme.intro.asset.takeIf { it.isNotBlank() }?.let { referenced += it }
        spec.sections.forEach { section ->
            section.components.forEach { component ->
                component.asset.takeIf { it.isNotBlank() }?.let { referenced += it }
                component.items.forEach { item ->
                    item.asset.takeIf { it.isNotBlank() }?.let { referenced += it }
                }
            }
        }
        // Assets explicitly listed are always prepared, even when only referenced
        // by a custom section the current app renders generically.
        val allKeys = LinkedHashSet<String>()
        allKeys += specsByPath.keys
        allKeys += referenced

        val files = LinkedHashMap<String, File>()
        val missing = mutableListOf<String>()
        for (key in allKeys) {
            val specAsset = specsByPath[key]
            val assetSpec = specAsset ?: PresentationAssetSpec(path = key)
            val file = ensureAsset(apiBase, assetSpec, token)
            if (file != null) {
                files[key] = file
                if (specAsset != null && specAsset.path.isNotBlank()) files[specAsset.path] = file
                if (specAsset != null && specAsset.url.isNotBlank()) files[specAsset.url] = file
            } else if (key.isNotBlank()) {
                missing += key
            }
        }
        ResolvedPresentation(spec = spec, files = files, missingAssets = missing)
    }

    private fun candidateUrls(apiBase: String, spec: PresentationAssetSpec): List<String> {
        val urls = LinkedHashSet<String>()
        val base = apiBase.trim().trimEnd('/')
        fun add(raw: String) {
            val value = raw.trim()
            if (value.isEmpty()) return
            if (value.startsWith("https://") || value.startsWith("http://")) {
                urls += value
            } else if (base.isNotBlank()) {
                urls += "$base/${value.trimStart('/')}"
            }
        }
        add(spec.url)
        add(spec.path)
        return urls.toList()
    }

    private fun atomicWrite(target: File, bytes: ByteArray) {
        target.parentFile?.mkdirs()
        val temp = File(target.parentFile, "${target.name}.${System.nanoTime()}.tmp")
        temp.writeBytes(bytes)
        if (target.exists()) {
            target.delete()
            if (temp.renameTo(target)) return
            target.writeBytes(bytes)
            temp.delete()
        } else if (!temp.renameTo(target)) {
            target.writeBytes(bytes)
            temp.delete()
        }
    }

    private fun safeName(value: String): String =
        value.lowercase().replace(Regex("[^a-z0-9._-]"), "_").take(80).ifBlank { "server" }

    private fun safePath(path: String): String {
        val parts = path.trim().trimStart('/').split('/')
            .filter { it.isNotBlank() && it != "." && it != ".." }
            .map { it.replace(Regex("[^A-Za-z0-9._-]"), "_") }
        return parts.joinToString("/").ifBlank { "asset" }
    }

    private fun extensionFor(path: String): String {
        val candidate = path.substringBefore('?').substringBefore('#')
            .substringAfterLast('/').substringAfterLast('.', "")
            .lowercase()
        return if (candidate.matches(Regex("[a-z0-9]{1,8}"))) ".$candidate" else ""
    }

    private fun legacyHashMatches(file: File, expected: String): Boolean {
        if (!file.isFile) return false
        return runCatching { sha256Hex(file.readBytes()) == expected }.getOrDefault(false)
    }

    companion object {
        fun sha256Hex(bytes: ByteArray): String {
            val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
            val out = StringBuilder(digest.size * 2)
            for (byte in digest) {
                out.append(String.format("%02x", byte.toInt() and 0xff))
            }
            return out.toString()
        }
    }
}
