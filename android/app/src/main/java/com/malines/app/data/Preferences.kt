package com.malines.app.data

import android.content.Context
import org.json.JSONObject

class Preferences(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("malines_app", Context.MODE_PRIVATE)

    var token: String
        get() = prefs.getString(KEY_TOKEN, "").orEmpty()
        set(value) = prefs.edit().putString(KEY_TOKEN, value).apply()

    var user: HostakaUser?
        get() = HostakaUser.fromJson(prefs.getString(KEY_USER, null))
        set(value) {
            if (value == null) prefs.edit().remove(KEY_USER).apply()
            else prefs.edit().putString(KEY_USER, value.toJson().toString()).apply()
        }

    var lastServer: ServerInfo?
        get() {
            val raw = prefs.getString(KEY_LAST_SERVER, null) ?: return null
            return try {
                ServerInfo.parse(JSONObject(raw))
            } catch (_: Exception) {
                null
            }
        }
        set(value) {
            if (value == null) prefs.edit().remove(KEY_LAST_SERVER).apply()
            else prefs.edit().putString(KEY_LAST_SERVER, value.toJson().toString()).apply()
        }

    var pendingRestartServer: ServerInfo?
        get() {
            val raw = prefs.getString(KEY_PENDING_RESTART, null) ?: return null
            return try {
                ServerInfo.parse(JSONObject(raw))
            } catch (_: Exception) {
                null
            }
        }
        set(value) {
            if (value == null) prefs.edit().remove(KEY_PENDING_RESTART).apply()
            else prefs.edit().putString(KEY_PENDING_RESTART, value.toJson().toString()).apply()
        }

    var soundOn: Boolean
        get() = prefs.getBoolean(KEY_SOUND, true)
        set(value) = prefs.edit().putBoolean(KEY_SOUND, value).apply()

    var musicOn: Boolean
        get() = prefs.getBoolean(KEY_MUSIC, true)
        set(value) = prefs.edit().putBoolean(KEY_MUSIC, value).apply()

    var language: String
        get() = prefs.getString(KEY_LANGUAGE, "English").orEmpty().ifBlank { "English" }
        set(value) = prefs.edit().putString(KEY_LANGUAGE, value).apply()

    fun introSeen(serverId: String): String =
        prefs.getString("intro_seen_${serverId.ifBlank { "server" }}", "").orEmpty()

    fun markIntroSeen(serverId: String, signature: String) {
        prefs.edit().putString("intro_seen_${serverId.ifBlank { "server" }}", signature).apply()
    }

    fun saveSession(token: String, user: HostakaUser) {
        prefs.edit()
            .putString(KEY_TOKEN, token)
            .putString(KEY_USER, user.toJson().toString())
            .apply()
    }

    fun clearSession() {
        prefs.edit().remove(KEY_TOKEN).remove(KEY_USER).apply()
    }

    companion object {
        private const val KEY_TOKEN = "hostaka_token"
        private const val KEY_USER = "hostaka_user"
        private const val KEY_LAST_SERVER = "last_server"
        private const val KEY_PENDING_RESTART = "pending_restart_server"
        private const val KEY_SOUND = "sound_enabled"
        private const val KEY_MUSIC = "music_enabled"
        private const val KEY_LANGUAGE = "language"
    }
}
