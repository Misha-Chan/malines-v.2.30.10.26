package com.malines.app.ui

import android.graphics.BitmapFactory
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.malines.app.data.IntroOverlayState
import kotlinx.coroutines.delay

/**
 * Server-defined intro: image, local video, or title card. Runs once per
 * presentation signature and can be skipped when the server allows it.
 */
@Composable
fun IntroOverlay(state: IntroOverlayState, onDismiss: () -> Unit) {
    val spec = state.spec
    val file = state.file
    val ext = file?.name?.substringAfterLast('.', "")?.lowercase().orEmpty()
    val isVideo = file != null && (
        spec.type.equals("video", ignoreCase = true) ||
            ext in setOf("mp4", "webm", "mkv", "mov", "3gp")
        )
    val isImage = file != null && !isVideo
    val bitmap = remember(state.file?.absolutePath) {
        if (isImage) runCatching { BitmapFactory.decodeFile(state.file!!.absolutePath) }.getOrNull() else null
    }

    var skipVisible by remember(state.signature) { androidx.compose.runtime.mutableStateOf(false) }
    LaunchedEffect(state.signature) {
        delay(2000)
        skipVisible = true
    }
    val canSkip = spec.skippable && skipVisible
    BackHandler(enabled = canSkip) { onDismiss() }

    if (!isVideo) {
        val duration = when {
            spec.durationMs > 0L -> spec.durationMs
            isImage || bitmap != null -> 3600L
            else -> 2800L
        }
        LaunchedEffect(state.signature) {
            delay(duration)
            onDismiss()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MlnColors.BgDeep)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                enabled = canSkip,
                onClick = onDismiss,
            ),
    ) {
        when {
            isVideo && file != null -> {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { context ->
                        VideoView(context).apply {
                            setVideoPath(file.absolutePath)
                            setOnPreparedListener { player ->
                                player.isLooping = false
                                start()
                            }
                            setOnCompletionListener { onDismiss() }
                            setOnErrorListener { _, _, _ ->
                                onDismiss()
                                true
                            }
                        }
                    },
                )
            }
            bitmap != null -> {
                Image(
                    bitmap = bitmap.asImageBitmap(),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            Color.Transparent,
                            MlnColors.BgDeep.copy(alpha = 0.25f),
                            MlnColors.BgDeep.copy(alpha = 0.92f),
                        ),
                    ),
                ),
        )
        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .padding(horizontal = 46.dp, vertical = 38.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (spec.title.isNotBlank()) {
                Text(
                    text = spec.title,
                    color = MlnColors.GoldHi,
                    fontFamily = DisplayFont,
                    fontWeight = FontWeight.Normal,
                    fontSize = 42.sp,
                    letterSpacing = 2.sp,
                    maxLines = 2,
                )
            }
            if (spec.subtitle.isNotBlank()) {
                BodyText(
                    text = spec.subtitle,
                    color = MlnColors.InkSoft,
                    fontSize = 17.sp,
                    maxLines = 3,
                )
            }
            if (canSkip) {
                Spacer(Modifier.height(10.dp))
                GhostButton(
                    text = "Skip intro",
                    onClick = onDismiss,
                    height = 38.dp,
                    fontSize = 10.sp,
                    modifier = Modifier.align(Alignment.End),
                )
            }
        }
        if (spec.title.isBlank() && spec.subtitle.isBlank() && file == null) {
            Text(
                text = "Loading server…",
                color = MlnColors.InkSoft,
                fontFamily = QuoteFont,
                fontSize = 20.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.align(Alignment.Center),
            )
        }
    }
}
