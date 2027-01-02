package com.malines.app

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.util.Log
import java.io.File

/**
 * Native looping soundtrack for the title, account and game screens.
 * A server pack can replace the built-in track with its own cached audio file.
 * Playback only runs while the activity is resumed and sound is enabled.
 */
class MusicController(context: Context) {
    private val appContext = context.applicationContext
    private var player: MediaPlayer? = null
    private var enabled = true
    private var resumed = false
    private var suspended = false
    private var currentPath: String? = null
    private var usingBuiltin = false
    private var volume = 0.62f
    private var looping = true

    fun setEnabled(value: Boolean) {
        enabled = value
        if (enabled && resumed && !suspended) start() else pausePlayer()
    }

    /**
     * Intro playback owns the screen while it is visible. Suspend the theme
     * soundtrack during that time so it never plays over the intro, then start
     * it from the beginning once the intro ends or is skipped.
     */
    fun setSuspended(value: Boolean) {
        if (suspended == value) return
        suspended = value
        if (suspended) {
            pausePlayer()
        } else if (enabled && resumed) {
            seekToStart()
            start()
        }
    }

    fun setTrack(file: File?, trackVolume: Float = 0.62f, trackLooping: Boolean = true) {
        val path = file?.takeIf { it.isFile }?.absolutePath
        val sameTrack = path == currentPath && volume == trackVolume && looping == trackLooping
        volume = trackVolume.coerceIn(0f, 1f)
        looping = trackLooping
        if (sameTrack) return
        releasePlayer()
        currentPath = path
        usingBuiltin = path == null
        if (resumed && enabled && !suspended) start()
    }

    fun resume() {
        resumed = true
        if (enabled && !suspended) start()
    }

    fun pause() {
        resumed = false
        pausePlayer()
    }

    fun release() {
        resumed = false
        releasePlayer()
    }

    private fun ensurePlayer(): MediaPlayer? {
        if (player != null) return player
        return try {
            val created = if (usingBuiltin || currentPath == null) {
                MediaPlayer.create(appContext, R.raw.music01)
            } else {
                MediaPlayer().apply {
                    setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_GAME)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build(),
                    )
                    setDataSource(currentPath)
                    prepare()
                }
            }
            if (created == null) return null
            created.isLooping = looping
            created.setVolume(volume, volume)
            player = created
            created
        } catch (error: Exception) {
            Log.w(TAG, "Unable to create music player", error)
            // Fall back to the built-in Origens track if a server file is unreadable.
            if (!usingBuiltin) {
                usingBuiltin = true
                currentPath = null
                return runCatching { MediaPlayer.create(appContext, R.raw.music01) }.getOrNull()?.also {
                    it.isLooping = looping
                    it.setVolume(volume, volume)
                    player = it
                }
            }
            null
        }
    }

    private fun start() {
        try {
            val p = ensurePlayer() ?: return
            if (!p.isPlaying) p.start()
        } catch (error: Exception) {
            Log.w(TAG, "Unable to start music", error)
        }
    }

    private fun seekToStart() {
        try {
            player?.let { p ->
                if (p.isPlaying) p.pause()
                p.seekTo(0)
            }
        } catch (error: Exception) {
            Log.w(TAG, "Unable to rewind music", error)
        }
    }

    private fun pausePlayer() {
        try {
            val p = player ?: return
            if (p.isPlaying) p.pause()
        } catch (error: Exception) {
            Log.w(TAG, "Unable to pause music", error)
        }
    }

    private fun releasePlayer() {
        try {
            player?.release()
        } catch (error: Exception) {
            Log.w(TAG, "Unable to release music", error)
        }
        player = null
    }

    companion object {
        private const val TAG = "MalinesMusic"
    }
}
