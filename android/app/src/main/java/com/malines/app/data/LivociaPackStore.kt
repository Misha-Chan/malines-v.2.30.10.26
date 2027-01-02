package com.malines.app.data

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.os.Environment
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.concurrent.TimeUnit

/**
 * Downloads and installs a Malines Livocia server pack.
 *
 * The preferred destination is the exact external path requested by the
 * server contract: /Android/data/com.malines.app/data_server/<serverId>/.
 * Android 11+ scoped storage may block writes outside the app sandbox, so the
 * store probes that location first and transparently falls back to the app's
 * external files directory, then internal storage. Every file is verified by
 * size and SHA-256 and written atomically. A local SQLite cache database is
 * created for temporary offline play.
 */
class LivociaPackStore(context: Context) {
    private val appContext = context.applicationContext
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .callTimeout(5, TimeUnit.MINUTES)
        .build()

    fun destinationFor(serverId: String): File {
        val safe = safeName(serverId.ifBlank { "ms.livocia.server" })
        val attempts = mutableListOf<File>()
        attempts += File(Environment.getExternalStorageDirectory(), "Android/data/com.malines.app/data_server/$safe")
        appContext.getExternalFilesDir(null)?.let { attempts += File(it, "data_server/$safe") }
        attempts += File(appContext.filesDir, "data_server/$safe")
        for (candidate in attempts) {
            val ok = runCatching {
                candidate.mkdirs()
                val probe = File(candidate, ".probe")
                probe.writeText("ok")
                probe.delete()
                candidate.canWrite()
            }.getOrDefault(false)
            if (ok) return candidate
        }
        return File(appContext.filesDir, "data_server/$safe").also { it.mkdirs() }
    }

    fun preferredDestinationLabel(serverId: String): String =
        "/Android/data/com.malines.app/data_server/${serverId.ifBlank { "ms.livocia.server" }}/"

    fun isInstalled(serverId: String): Boolean {
        val dir = destinationFor(serverId)
        return File(dir, ".complete").isFile &&
            File(dir, "map/provinces.json").isFile &&
            File(dir, "map/provinces-poly.json").isFile
    }

    fun installedVersion(serverId: String): String {
        val marker = File(destinationFor(serverId), ".complete")
        if (!marker.isFile) return ""
        return runCatching { JSONObject(marker.readText()).optString("version", "") }.getOrDefault("")
    }

    fun file(serverId: String, relative: String): File? {
        val dir = destinationFor(serverId)
        val target = File(dir, relative.trimStart('/'))
        return if (target.isFile) target else null
    }

    suspend fun download(
        apiBase: String,
        serverId: String,
        token: String,
        manifest: JSONObject,
        onState: (PackDownloadState) -> Unit,
    ): PackDownloadState = withContext(Dispatchers.IO) {
        val dir = destinationFor(serverId)
        val files = manifest.arr("files")?.objects().orEmpty()
        val totalBytes = files.sumOf { it.long("size") }
        var doneBytes = 0L
        var state = PackDownloadState(
            serverId = serverId,
            running = true,
            destination = dir.absolutePath,
            totalBytes = totalBytes,
            filesTotal = files.size,
        )
        onState(state)
        try {
            files.forEachIndexed { index, item ->
                val rel = item.str("path")
                val url = item.str("url")
                val expectedSize = item.long("size")
                val expectedHash = item.str("sha256").lowercase()
                val target = File(dir, rel.trimStart('/'))
                val alreadyValid = target.isFile && (expectedSize <= 0L || target.length() == expectedSize) &&
                    (expectedHash.length != 64 || sha256Hex(target) == expectedHash)
                state = state.copy(
                    currentFile = rel,
                    filesDone = index,
                    doneBytes = doneBytes,
                    progress = if (totalBytes > 0) doneBytes.toFloat() / totalBytes else index.toFloat() / files.size.coerceAtLeast(1),
                )
                onState(state)
                if (!alreadyValid) {
                    target.parentFile?.mkdirs()
                    var fileBytes = 0L
                    val downloaded = downloadFile(url, token) { chunk ->
                        fileBytes += chunk
                        val current = doneBytes + chunk
                        state = state.copy(
                            doneBytes = current.coerceAtMost(totalBytes),
                            progress = if (totalBytes > 0) (current.toFloat() / totalBytes).coerceIn(0f, 1f) else state.progress,
                            currentFile = rel,
                        )
                        onState(state)
                    }
                    if (expectedSize > 0L && downloaded.file.length() != expectedSize) {
                        throw IllegalStateException("Size mismatch for $rel")
                    }
                    if (expectedHash.length == 64 && downloaded.hash != expectedHash) {
                        throw IllegalStateException("Checksum mismatch for $rel")
                    }
                    atomicWrite(target, downloaded.file)
                }
                doneBytes += if (expectedSize > 0L) expectedSize else target.length()
                state = state.copy(
                    filesDone = index + 1,
                    doneBytes = doneBytes.coerceAtMost(totalBytes),
                    progress = if (totalBytes > 0) (doneBytes.toFloat() / totalBytes).coerceIn(0f, 1f) else (index + 1f) / files.size.coerceAtLeast(1),
                )
                onState(state)
            }
            writeCacheDatabase(dir, manifest, token)
            File(dir, ".complete").writeText(
                JSONObject()
                    .put("serverId", serverId)
                    .put("version", manifest.str("version"))
                    .put("installedAt", System.currentTimeMillis())
                    .toString(),
            )
            state = state.copy(running = false, done = true, restartRequired = true, progress = 1f, filesDone = files.size, currentFile = "cache/livocia-cache.db")
            onState(state)
            state
        } catch (error: Exception) {
            state = state.copy(running = false, done = false, error = error.message ?: "Download failed")
            onState(state)
            state
        }
    }

    private data class Downloaded(val file: File, val hash: String)

    private fun downloadFile(url: String, token: String, onChunk: (Long) -> Unit): Downloaded {
        val request = Request.Builder()
            .url(url)
            .header("Accept", "*/*")
            .header("User-Agent", "MalinesUngels/1.3.0 (Android)")
            .apply { if (token.isNotBlank()) header("Authorization", "Bearer $token") }
            .get()
            .build()
        val response = client.newCall(request).execute()
        response.use { res ->
            if (!res.isSuccessful) throw IllegalStateException("Download failed (HTTP ${res.code})")
            val body = res.body ?: throw IllegalStateException("Empty download")
            val temp = File.createTempFile("livocia-", ".part", appContext.cacheDir)
            val digest = java.security.MessageDigest.getInstance("SHA-256")
            FileOutputStream(temp).use { out ->
                body.byteStream().use { input ->
                    copyWithProgress(input, out, digest, onChunk)
                }
            }
            val hash = digest.digest().joinToString("") { "%02x".format(it) }
            return Downloaded(temp, hash)
        }
    }

    private fun copyWithProgress(
        input: InputStream,
        out: FileOutputStream,
        digest: java.security.MessageDigest,
        onChunk: (Long) -> Unit,
    ) {
        val buffer = ByteArray(64 * 1024)
        while (true) {
            val read = input.read(buffer)
            if (read <= 0) break
            out.write(buffer, 0, read)
            digest.update(buffer, 0, read)
            onChunk(read.toLong())
        }
        out.flush()
    }

    private fun atomicWrite(target: File, source: File) {
        target.parentFile?.mkdirs()
        val temp = File(target.parentFile, "${target.name}.${System.nanoTime()}.tmp")
        source.inputStream().use { input ->
            FileOutputStream(temp).use { out -> input.copyTo(out) }
        }
        source.delete()
        if (target.exists()) target.delete()
        if (!temp.renameTo(target)) {
            temp.inputStream().use { input ->
                FileOutputStream(target).use { out -> input.copyTo(out) }
            }
            temp.delete()
        }
    }

    private fun writeCacheDatabase(dir: File, manifest: JSONObject, token: String) {
        val cacheDir = File(dir, "cache").also { it.mkdirs() }
        val dbFile = File(cacheDir, "livocia-cache.db")
        if (dbFile.exists()) dbFile.delete()
        val db = SQLiteDatabase.openOrCreateDatabase(dbFile, null)
        try {
            db.execSQL("CREATE TABLE IF NOT EXISTS local_cache (key TEXT PRIMARY KEY, value TEXT, updated_at INTEGER)")
            val schemaFile = File(dir, "cache/schema.json")
            if (schemaFile.isFile) {
                runCatching {
                    val schema = JSONObject(schemaFile.readText())
                    val tables = schema.optJSONObject("tables")
                    if (tables != null) {
                        val keys = tables.keys()
                        while (keys.hasNext()) {
                            val table = keys.next().replace(Regex("[^a-zA-Z0-9_]"), "_")
                            val cols = tables.optJSONArray(table) ?: continue
                            val definition = (0 until cols.length()).joinToString(", ") { i ->
                                val col = cols.optString(i).replace(Regex("[^a-zA-Z0-9_]"), "_")
                                "$col TEXT"
                            }
                            if (definition.isNotBlank()) {
                                db.execSQL("CREATE TABLE IF NOT EXISTS $table ($definition)")
                            }
                        }
                    }
                }
            }
            val seedFile = File(dir, "cache/seed.json")
            if (seedFile.isFile) {
                val seed = seedFile.readText()
                db.insertWithOnConflict(
                    "local_cache",
                    null,
                    ContentValues().apply {
                        put("key", "seed")
                        put("value", seed)
                        put("updated_at", System.currentTimeMillis())
                    },
                    SQLiteDatabase.CONFLICT_REPLACE,
                )
                runCatching {
                    val seedJson = JSONObject(seed)
                    db.beginTransaction()
                    try {
                        seedJson.optJSONArray("owners")?.let { owners ->
                            for (i in 0 until owners.length()) {
                                val owner = owners.optJSONObject(i) ?: continue
                                val countriesTable = dbTable(db, "countries")
                                if (countriesTable.isNotBlank()) {
                                    db.insertWithOnConflict(
                                        countriesTable,
                                        null,
                                        ContentValues().apply {
                                            put("id", owner.str("id"))
                                            put("name", owner.str("name"))
                                            put("ruler_name", owner.str("rulerDefault"))
                                            put("owner_type", "npc")
                                            put("treasury", "0")
                                            put("food", "0")
                                            put("stability", "62")
                                        },
                                        SQLiteDatabase.CONFLICT_REPLACE,
                                    )
                                }
                            }
                        }
                        db.setTransactionSuccessful()
                    } finally {
                        db.endTransaction()
                    }
                }
            }
            val sessionFile = File(appContext.filesDir, "livocia-session-${safeName(manifest.str("serverId").ifBlank { "ms.livocia.server" })}.json")
            if (sessionFile.isFile) {
                db.insertWithOnConflict(
                    "local_cache",
                    null,
                    ContentValues().apply {
                        put("key", "session")
                        put("value", sessionFile.readText())
                        put("updated_at", System.currentTimeMillis())
                    },
                    SQLiteDatabase.CONFLICT_REPLACE,
                )
            }
            db.insertWithOnConflict(
                "local_cache",
                null,
                ContentValues().apply {
                    put("key", "manifest")
                    put("value", manifest.toString())
                    put("updated_at", System.currentTimeMillis())
                },
                SQLiteDatabase.CONFLICT_REPLACE,
            )
        } finally {
            db.close()
        }
    }

    private fun dbTable(db: SQLiteDatabase, name: String): String {
        db.rawQuery("SELECT name FROM sqlite_master WHERE type='table' AND name=?", arrayOf(name)).use { cursor ->
            return if (cursor.moveToFirst()) cursor.getString(0) else ""
        }
    }

    private fun sha256Hex(file: File): String =
        runCatching { ServerContentStore.sha256Hex(file.readBytes()) }.getOrDefault("")

    private fun safeName(value: String): String =
        value.lowercase().replace(Regex("[^a-z0-9._-]"), "_").take(80).ifBlank { "server" }
}

fun JSONObject.fileHash(): String = str("sha256")

// Keep JSONArray import referenced for older toolchains.
@Suppress("unused")
private fun unusedJsonArray(a: JSONArray) = a.length()
