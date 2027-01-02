package com.malines.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.MalinesViewModel

private data class MenuEntry(
    val label: String,
    val meta: String,
    val enabled: Boolean,
    val action: () -> Unit,
)

@Composable
fun HomeScreen(vm: MalinesViewModel) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val scale = (maxHeight.value / 390f).coerceIn(0.72f, 1.32f)
        val last = vm.lastServer
        val entries = listOf(
            MenuEntry("New Game", "Find a server", true) { vm.openServerBrowser() },
            MenuEntry(
                label = "Continue",
                meta = last?.name?.take(24) ?: "No saved game",
                enabled = last != null,
                action = { vm.continueGame() },
            ),
            MenuEntry("Settings", vm.authUser?.username?.let { "@$it" } ?: "", true) { vm.openSettings() },
            MenuEntry("Quit", "", true) { vm.requestQuit() },
        )
        var activeIndex by remember { mutableIntStateOf(0) }

        SceneBackground(modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .padding(start = (46 * scale).dp, end = 24.dp)
                    .width((408 * scale).dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Kicker("A Game of Alternate History", fontSize = (10 * scale).coerceAtLeast(8.5f).sp)
                    Spacer(Modifier.width((9 * scale).dp))
                    Box(
                        Modifier
                            .size((5 * scale).dp)
                            .rotate(45f)
                            .background(MlnColors.Gold),
                    )
                    Spacer(Modifier.width((9 * scale).dp))
                    Box(
                        Modifier
                            .width((30 * scale).dp)
                            .height(1.dp)
                            .background(
                                Brush.horizontalGradient(
                                    listOf(MlnColors.InkSoft.copy(alpha = 0.65f), Color.Transparent),
                                ),
                            ),
                    )
                }
                Spacer(Modifier.height((3 * scale).dp))
                GoldTitle(
                    text = "Malines",
                    fontSize = (90 * scale).sp,
                    lineHeight = (94 * scale).sp,
                    letterSpacing = (3 * scale).sp,
                )
                QuoteText(
                    text = "History is not a single line.",
                    color = MlnColors.InkSoft,
                    fontSize = (20 * scale).sp,
                    maxLines = 1,
                )
                Spacer(Modifier.height((8 * scale).dp))
                DiamondRule(lineWidth = (360 * scale).dp)
                Spacer(Modifier.height((8 * scale).dp))
                Column(
                    modifier = Modifier.width((310 * scale).dp),
                    verticalArrangement = Arrangement.spacedBy((1 * scale).dp),
                ) {
                    entries.forEachIndexed { index, entry ->
                        HomeMenuItem(
                            entry = entry,
                            active = activeIndex == index && entry.enabled,
                            scale = scale,
                            onClick = {
                                if (!entry.enabled) return@HomeMenuItem
                                activeIndex = index
                                entry.action()
                            },
                        )
                    }
                }
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = (40 * scale).dp, top = (28 * scale).dp),
                horizontalArrangement = Arrangement.spacedBy((8 * scale).dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RoundIconButton(
                    icon = Icons.Rounded.Settings,
                    contentDescription = "Settings",
                    onClick = { vm.openSettings() },
                    size = (36 * scale).dp,
                )
                RoundIconButton(
                    icon = if (vm.soundOn) Icons.Rounded.VolumeUp else Icons.Rounded.VolumeOff,
                    contentDescription = if (vm.soundOn) "Mute sound" else "Unmute sound",
                    onClick = { vm.toggleSound() },
                    size = (36 * scale).dp,
                    tint = if (vm.soundOn) MlnColors.Ink else MlnColors.InkDim,
                )
            }

            Row(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = (40 * scale).dp, bottom = (18 * scale).dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                FooterCopy(accountText = vm.authUser?.shownName)
            }
        }
    }
}

@Composable
private fun HomeMenuItem(
    entry: MenuEntry,
    active: Boolean,
    scale: Float,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape((8 * scale).dp)
    val bg = if (active) {
        Brush.horizontalGradient(
            listOf(MlnColors.Gold.copy(alpha = 0.19f), MlnColors.Gold.copy(alpha = 0.055f), Color.Transparent),
        )
    } else {
        Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height((35 * scale).dp)
            .clip(shape)
            .background(bg, shape)
            .clickable(enabled = entry.enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = (9 * scale).dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .width((3 * scale).dp)
                .height(((if (active) 20 else 9) * scale).dp)
                .clip(RoundedCornerShape(3.dp))
                .background(
                    if (active) {
                        Brush.verticalGradient(listOf(MlnColors.GoldHi, MlnColors.GoldDeep))
                    } else {
                        Brush.verticalGradient(listOf(MlnColors.Line, MlnColors.Line))
                    },
                ),
        )
        Spacer(Modifier.width((10 * scale).dp))
        Text(
            text = entry.label.uppercase(),
            modifier = Modifier.weight(1f),
            color = when {
                !entry.enabled -> MlnColors.InkDim.copy(alpha = 0.46f)
                active -> MlnColors.GoldHi
                else -> MlnColors.InkSoft.copy(alpha = 0.86f)
            },
            fontFamily = DisplayFont,
            fontSize = (19 * scale).sp,
            letterSpacing = (1.1 * scale).sp,
            maxLines = 1,
        )
        if (entry.meta.isNotBlank()) {
            Text(
                text = entry.meta,
                color = when {
                    !entry.enabled -> MlnColors.InkDim.copy(alpha = 0.36f)
                    active -> MlnColors.Ink.copy(alpha = 0.8f)
                    else -> MlnColors.InkDim.copy(alpha = 0.62f)
                },
                fontFamily = QuoteFont,
                fontSize = (14 * scale).sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.width((150 * scale).dp),
                textAlign = androidx.compose.ui.text.style.TextAlign.End,
            )
        }
    }
}
