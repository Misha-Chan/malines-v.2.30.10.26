package com.malines.app.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.malines.app.MalinesViewModel
import com.malines.app.data.ToastEvent
import com.malines.app.data.formatBytes
import kotlinx.coroutines.delay

@Composable
private fun DialogScrim(
    onDismiss: () -> Unit,
    panelMaxWidth: androidx.compose.ui.unit.Dp = 560.dp,
    content: @Composable () -> Unit,
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val panelWidth = minOf(panelMaxWidth, maxWidth - 40.dp).coerceAtLeast(280.dp)
            val panelMaxHeight = maxHeight - 28.dp
            val scrimInteraction = remember { MutableInteractionSource() }
            val panelInteraction = remember { MutableInteractionSource() }
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MlnColors.BgDeep.copy(alpha = 0.72f))
                    .clickable(
                        interactionSource = scrimInteraction,
                        indication = null,
                        onClick = onDismiss,
                    ),
                contentAlignment = Alignment.Center,
            ) {
                GlassPanel(
                    modifier = Modifier
                        .width(panelWidth)
                        .heightIn(max = panelMaxHeight)
                        .clickable(
                            interactionSource = panelInteraction,
                            indication = null,
                            onClick = {},
                        ),
                    corner = 18.dp,
                    borderColor = MlnColors.Line,
                    background = androidx.compose.ui.graphics.Brush.verticalGradient(
                        listOf(MlnColors.Panel.copy(alpha = 0.98f), MlnColors.BgDeep.copy(alpha = 0.99f)),
                    ),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 20.dp, vertical = 16.dp),
                    ) {
                        content()
                    }
                }
            }
        }
    }
}

@Composable
private fun DialogHeader(kicker: String, title: String, onClose: () -> Unit) {
    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Kicker(kicker, color = MlnColors.InkDim, fontSize = 9.sp)
            Spacer(Modifier.height(1.dp))
            Text(
                text = title,
                color = MlnColors.GoldHi,
                fontFamily = CapsFont,
                fontWeight = FontWeight.Bold,
                fontSize = 22.sp,
                letterSpacing = 1.sp,
            )
        }
        RoundIconButton(
            icon = Icons.Rounded.Close,
            contentDescription = "Close",
            onClick = onClose,
            size = 32.dp,
        )
    }
}

@Composable
fun SettingsDialog(vm: MalinesViewModel) {
    if (!vm.showSettings) return
    DialogScrim(onDismiss = { vm.closeSettings() }) {
        DialogHeader("Preferences", "Settings") { vm.closeSettings() }
        Spacer(Modifier.height(10.dp))

        SettingsRow(
            title = "Sound",
            description = "Looping soundtrack across the title screen, account and game",
            actionLabel = if (vm.soundOn) "Sound On" else "Sound Off",
            onAction = { vm.toggleSound() },
        )
        val user = vm.authUser
        SettingsRow(
            title = user?.shownName?.ifBlank { "Royal Account" } ?: "Royal Account",
            description = if (user != null) {
                listOfNotNull(
                    user.email.takeIf { it.isNotBlank() },
                    "@${user.username}".takeIf { user.username.isNotBlank() },
                    user.role.takeIf { it.isNotBlank() }?.let { "Hostaka $it" },
                ).joinToString(" · ").ifBlank { "Signed in with Hostaka" }
            } else {
                "No active account on this device"
            },
            actionLabel = if (user != null) "Log Out" else "Sign In",
            onAction = {
                if (user != null) vm.logout() else {
                    vm.closeSettings()
                    vm.openAuth()
                }
            },
        )
        val saved = vm.lastServer
        SettingsRow(
            title = "Saved Server",
            description = saved?.let { "${it.name} · Continue resumes this server" }
                ?: "No server selected yet · Use New Game to find one",
            actionLabel = if (saved != null) "Forget" else null,
            onAction = if (saved != null) {
                { vm.forgetSavedServer() }
            } else null,
        )
        val stats = vm.contentCacheStats
        SettingsRow(
            title = "Local Server Files",
            description = "${stats.files} files · ${formatBytes(stats.bytes)} cached on this device (maps, fonts, images, audio, sessions)",
            actionLabel = if (stats.files > 0) "Clear" else null,
            onAction = if (stats.files > 0) {
                { vm.clearLocalContent() }
            } else null,
        )
        SettingsRow(
            title = "Malines Ungels 1.2.0",
            description = "Server-driven client · Origens default style · Hostaka accounts · Registry mln.hostaka.fun",
            actionLabel = null,
            onAction = null,
        )
    }
}

@Composable
private fun SettingsRow(
    title: String,
    description: String,
    actionLabel: String?,
    onAction: (() -> Unit)?,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 5.dp)
            .background(MlnColors.Panel.copy(alpha = 0.4f), androidx.compose.foundation.shape.RoundedCornerShape(11.dp))
            .padding(horizontal = 12.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = title,
                color = MlnColors.GoldHi,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                letterSpacing = 0.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(2.dp))
            BodyText(description, color = MlnColors.InkDim, fontSize = 12.sp, maxLines = 2)
        }
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.width(12.dp))
            GhostButton(
                text = actionLabel,
                onClick = onAction,
                height = 34.dp,
                fontSize = 9.sp,
            )
        }
    }
}

@Composable
fun QuitDialog(vm: MalinesViewModel, onQuit: () -> Unit) {
    if (!vm.showQuit) return
    DialogScrim(onDismiss = { vm.dismissQuit() }, panelMaxWidth = 460.dp) {
        DialogHeader("Leave Malines", "Quit Malines?") { vm.dismissQuit() }
        Spacer(Modifier.height(8.dp))
        QuoteText(
            text = "Your account and server selection stay saved on this device. You can return to the same server at any time with Continue.",
            color = MlnColors.InkSoft,
            fontSize = 15.sp,
            maxLines = 3,
        )
        Spacer(Modifier.height(14.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GhostButton(
                text = "Stay",
                onClick = { vm.dismissQuit() },
                height = 38.dp,
                fontSize = 10.sp,
            )
            Spacer(Modifier.width(10.dp))
            PrimaryButton(
                text = "Quit App",
                onClick = {
                    vm.dismissQuit()
                    onQuit()
                },
                height = 38.dp,
                fontSize = 10.sp,
            )
        }
    }
}

@Composable
fun ToastOverlay(toast: ToastEvent?, onExpire: (Long) -> Unit) {
    var visibleText by remember { mutableStateOf("") }
    LaunchedEffect(toast?.id) {
        val current = toast ?: return@LaunchedEffect
        visibleText = current.text
        delay(2700)
        onExpire(current.id)
    }
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.BottomCenter) {
        AnimatedVisibility(
            visible = toast != null,
            enter = fadeIn() + slideInVertically { it / 2 },
            exit = fadeOut() + slideOutVertically { it / 2 },
        ) {
            GlassPanel(
                modifier = Modifier
                    .padding(bottom = 24.dp, start = 24.dp, end = 24.dp)
                    .widthIn(max = 620.dp),
                corner = 50.dp,
                borderColor = MlnColors.Line,
                background = androidx.compose.ui.graphics.Brush.verticalGradient(
                    listOf(MlnColors.Panel.copy(alpha = 0.95f), MlnColors.BgDeep.copy(alpha = 0.96f)),
                ),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    QuoteText(
                        text = visibleText,
                        color = MlnColors.Ink,
                        fontSize = 15.sp,
                        maxLines = 2,
                    )
                }
            }
        }
    }
}
