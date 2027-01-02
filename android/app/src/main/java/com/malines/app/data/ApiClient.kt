package com.malines.app.data

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

class ApiException(val status: Int, override val message: String) : Exception(message)

data class ServerDirectory(
    val generatedAt: String,
    val servers: List<ServerInfo>,
)

class MalinesApi {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .callTimeout(35, TimeUnit.SECONDS)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    /* ---------------- Hostaka accounts ---------------- */

    fun login(email: String, password: String): JSONObject =
        postHostaka("/api/login", JSONObject().put("email", email).put("password", password), token = "")

    fun verifyTwoFactor(pendingToken: String, code: String): JSONObject =
        postHostaka(
            "/api/login/2fa-verify",
            JSONObject().put("pendingToken", pendingToken).put("code", code),
            token = "",
        )

    fun registerStart(username: String, email: String, password: String): JSONObject =
        postHostaka(
            "/api/auth/register/start",
            JSONObject().put("username", username).put("email", email).put("password", password),
            token = "",
        )

    fun registerResend(email: String): JSONObject =
        postHostaka("/api/auth/register/resend", JSONObject().put("email", email), token = "")

    fun registerVerify(email: String, code: String): JSONObject =
        postHostaka(
            "/api/auth/register/verify",
            JSONObject().put("email", email).put("code", code),
            token = "",
        )

    fun passwordForgot(email: String): JSONObject =
        postHostaka("/api/auth/password/forgot", JSONObject().put("email", email), token = "")

    fun passwordResend(email: String): JSONObject =
        postHostaka("/api/auth/password/resend", JSONObject().put("email", email), token = "")

    fun passwordReset(email: String, code: String, newPassword: String): JSONObject =
        postHostaka(
            "/api/auth/password/reset",
            JSONObject().put("email", email).put("code", code).put("newPassword", newPassword),
            token = "",
        )

    fun fetchMe(token: String): HostakaUser {
        val request = baseRequest("$HOSTAKA_BASE/api/auth/me", token).get().build()
        val data = execute(request)
        val user = HostakaUser.parse(data)
        if (user.id.isBlank() && user.username.isBlank()) {
            throw ApiException(502, "Hostaka returned an invalid account profile")
        }
        return user
    }

    fun logout(token: String) {
        if (token.isBlank()) return
        try {
            postHostaka("/api/logout", JSONObject(), token)
        } catch (_: Exception) {
            // Clearing the local session is what matters to the player.
        }
    }

    fun extractToken(data: JSONObject): String {
        val nested = data.obj("data") ?: data
        val candidates = listOf(
            nested.str("token"),
            nested.str("accessToken"),
            nested.str("access_token"),
            data.str("token"),
            data.str("accessToken"),
            data.str("access_token"),
        )
        return candidates.firstOrNull { it.isNotBlank() }.orEmpty()
    }

    private fun postHostaka(path: String, body: JSONObject, token: String): JSONObject {
        val request = baseRequest("$HOSTAKA_BASE$path", token)
            .post(body.toString().toRequestBody(jsonMedia))
            .build()
        return execute(request)
    }

    /* ---------------- Malines registry ---------------- */

    fun fetchServers(): ServerDirectory {
        val data = execute(baseRequest("$REGISTRY_BASE/api/servers", "").get().build())
        val list = data.arr("servers")?.objects().orEmpty().map { ServerInfo.parse(it) }
        return ServerDirectory(generatedAt = data.str("generatedAt"), servers = list)
    }

    fun fetchServer(id: String): ServerInfo {
        val data = execute(baseRequest("$REGISTRY_BASE/api/servers/$id", "").get().build())
        val serverObj = data.obj("server") ?: data
        return ServerInfo.parse(serverObj)
    }

    /* ---------------- World server session ---------------- */

    fun fetchSession(apiBase: String, token: String): GameSession =
        GameSession.parse(JSONObject(fetchSessionJson(apiBase, token)))

    /**
     * Returns the raw session JSON so the client can persist the exact
     * server payload locally and reopen it offline (including presentation
     * sections and theme metadata).
     */
    fun fetchSessionJson(apiBase: String, token: String): String {
        val url = endpoint(apiBase, "session")
        val response = executeText(baseRequest(url, token).get().build())
        val data = try {
            if (response.isBlank()) JSONObject() else JSONObject(response)
        } catch (_: Exception) {
            throw ApiException(502, "The server returned an invalid session response")
        }
        if (data.has("ok") && !data.bool("ok", true)) {
            throw ApiException(502, errorText(data).ifBlank { "The server rejected the session request" })
        }
        return response
    }

    fun fetchAssetBytes(url: String, token: String = ""): ByteArray {
        val request = baseRequest(url, token)
            .header("Accept", "*/*")
            .get()
            .build()
        val response = try {
            client.newCall(request).execute()
        } catch (_: IOException) {
            throw ApiException(0, "Unable to download the server map asset")
        } catch (_: IllegalArgumentException) {
            throw ApiException(0, "The map asset address is not valid")
        }
        response.use { res ->
            if (!res.isSuccessful) {
                throw ApiException(res.code, "Map asset request failed (HTTP ${res.code})")
            }
            return try {
                res.body?.bytes() ?: ByteArray(0)
            } catch (_: IOException) {
                throw ApiException(0, "The map asset download was interrupted")
            }
        }
    }

    fun submitAction(
        apiBase: String,
        token: String,
        action: GameAction,
        payload: JSONObject,
    ): ActionReceipt {
        val body = JSONObject()
            .put("action", action.id)
            .put("payload", payload)
            .put("clientTime", java.time.Instant.now().toString())
        val request = baseRequest(endpoint(apiBase, "actions"), token)
            .post(body.toString().toRequestBody(jsonMedia))
            .build()
        val data = execute(request)
        val nested = data.obj("data") ?: data
        val ok = if (data.has("ok")) data.bool("ok", true) else true
        val message = nested.str("message").ifBlank { data.str("message") }
        if (!ok) throw ApiException(422, message.ifBlank { "The server rejected this action" })
        return ActionReceipt(
            id = nested.str("id").ifBlank { nested.str("actionId") },
            actionLabel = action.label,
            status = nested.str("status").ifBlank { "submitted" },
            message = message.ifBlank { "Action accepted by the server" },
            ok = true,
        )
    }

    fun getJson(apiBase: String, path: String, token: String): JSONObject {
        val request = baseRequest(endpoint(apiBase, path), token).get().build()
        return executeChecked(request)
    }

    fun postJson(apiBase: String, path: String, token: String, body: JSONObject): JSONObject {
        val request = baseRequest(endpoint(apiBase, path), token)
            .post(body.toString().toRequestBody(jsonMedia))
            .build()
        return executeChecked(request)
    }

    private fun executeChecked(request: Request): JSONObject {
        val data = execute(request)
        if (data.has("ok") && !data.bool("ok", true)) {
            throw ApiException(422, errorText(data).ifBlank { "The server rejected the request" })
        }
        return data
    }

    private fun endpoint(apiBase: String, path: String): String =
        apiBase.trim().trimEnd('/') + "/" + path.trimStart('/')

    /* ---------------- HTTP plumbing ---------------- */

    private fun baseRequest(url: String, token: String): Request.Builder {
        val builder = Request.Builder()
            .url(url)
            .header("Accept", "application/json")
            .header("User-Agent", "MalinesUngels/1.2.0 (Android)")
        if (token.isNotBlank()) builder.header("Authorization", "Bearer $token")
        return builder
    }

    private fun execute(request: Request): JSONObject {
        val response = executeText(request)
        val data = try {
            if (response.isBlank()) null else JSONObject(response)
        } catch (_: Exception) {
            null
        }
        return data ?: JSONObject()
    }

    private fun executeText(request: Request): String {
        val response = try {
            client.newCall(request).execute()
        } catch (error: IOException) {
            throw ApiException(0, "Unable to connect. Check your internet connection and try again.")
        } catch (error: IllegalArgumentException) {
            throw ApiException(0, "The server address is not valid.")
        }

        response.use { res ->
            val text = try {
                res.body?.string().orEmpty()
            } catch (_: IOException) {
                ""
            }
            if (!res.isSuccessful) {
                val data = try {
                    if (text.isBlank()) null else JSONObject(text)
                } catch (_: Exception) {
                    null
                }
                val message = errorText(data).ifBlank { text.trim().take(240) }.ifBlank {
                    when (res.code) {
                        401 -> "Incorrect email or password"
                        403 -> "This account is not allowed to perform that action"
                        404 -> "The requested resource was not found"
                        429 -> "Too many attempts. Please wait and try again"
                        in 500..599 -> "The server is temporarily unavailable"
                        else -> "Request failed (HTTP ${res.code})"
                    }
                }
                throw ApiException(res.code, message)
            }
            return text
        }
    }

    private fun errorText(value: Any?, depth: Int = 0): String {
        if (value == null || depth > 3) return ""
        if (value is String) return value.trim()
        if (value is JSONArray) {
            for (i in 0 until value.length()) {
                val text = errorText(value.opt(i), depth + 1)
                if (text.isNotBlank()) return text
            }
            return ""
        }
        if (value is JSONObject) {
            for (key in listOf("error", "message", "detail", "msg", "description")) {
                if (!value.has(key) || value.isNull(key)) continue
                val text = errorText(value.opt(key), depth + 1)
                if (text.isNotBlank()) return text
            }
        }
        return ""
    }

    companion object {
        const val REGISTRY_BASE = "https://mln.hostaka.fun"
        const val HOSTAKA_BASE = "https://hostaka.fun"
    }
}
