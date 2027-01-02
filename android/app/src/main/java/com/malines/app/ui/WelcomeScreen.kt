package com.malines.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Login
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.AuthStep
import com.malines.app.MalinesViewModel

@Composable
fun WelcomeScreen(vm: MalinesViewModel) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val scale = (maxHeight.value / 390f).coerceIn(0.72f, 1.32f)
        SceneBackground(modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .padding(start = (46 * scale).dp, end = 24.dp, top = 20.dp, bottom = 20.dp)
                    .width((400 * scale).dp),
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
                Spacer(Modifier.height((4 * scale).dp))
                GoldTitle(
                    text = "Malines",
                    fontSize = (92 * scale).sp,
                    lineHeight = (96 * scale).sp,
                    letterSpacing = (3 * scale).sp,
                )
                QuoteText(
                    text = "History is not a single line.",
                    color = MlnColors.InkSoft,
                    fontSize = (21 * scale).sp,
                    maxLines = 1,
                )
                Spacer(Modifier.height((9 * scale).dp))
                DiamondRule(lineWidth = (360 * scale).dp)
                Spacer(Modifier.height((13 * scale).dp))
                Row(
                    modifier = Modifier.width((378 * scale).dp),
                    horizontalArrangement = Arrangement.spacedBy((11 * scale).dp),
                ) {
                    PrimaryButton(
                        text = "Create Account",
                        onClick = { vm.openAuth(AuthStep.Register) },
                        icon = Icons.Rounded.PersonAdd,
                        modifier = Modifier.weight(1.32f),
                        height = (46 * scale).dp,
                        fontSize = (11 * scale).coerceAtLeast(9f).sp,
                    )
                    GhostButton(
                        text = "Log In",
                        onClick = { vm.openAuth(AuthStep.Login) },
                        icon = Icons.Rounded.Login,
                        modifier = Modifier.weight(1f),
                        height = (46 * scale).dp,
                        fontSize = (11 * scale).coerceAtLeast(9f).sp,
                    )
                }
                Spacer(Modifier.height((11 * scale).dp))
                QuoteText(
                    text = "An account keeps your campaigns and saves in one place.",
                    color = MlnColors.InkSoft.copy(alpha = 0.78f),
                    fontSize = (14.5f * scale).sp,
                    maxLines = 2,
                )
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = (40 * scale).dp, top = (28 * scale).dp),
            ) {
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
                FooterCopy()
            }
        }
    }
}

@Composable
fun FooterCopy(accountText: String? = null) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        if (!accountText.isNullOrBlank()) {
            Text(
                text = accountText,
                color = MlnColors.InkSoft.copy(alpha = 0.72f),
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 8.5.sp,
                letterSpacing = 1.2.sp,
                maxLines = 1,
            )
            Spacer(Modifier.width(9.dp))
            Box(Modifier.size(3.dp).clip(RoundedCornerShape(50)).background(MlnColors.InkSoft.copy(alpha = 0.6f)))
            Spacer(Modifier.width(9.dp))
        }
        Text(
            text = "© 2026 Malines",
            color = MlnColors.InkSoft.copy(alpha = 0.72f),
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.5.sp,
            letterSpacing = 1.2.sp,
        )
        Spacer(Modifier.width(9.dp))
        Box(Modifier.size(3.dp).clip(RoundedCornerShape(50)).background(MlnColors.InkSoft.copy(alpha = 0.6f)))
        Spacer(Modifier.width(9.dp))
        Text(
            text = "VERSION 1.1.17",
            color = MlnColors.Ink.copy(alpha = 0.92f),
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            fontSize = 8.5.sp,
            letterSpacing = 1.2.sp,
        )
    }
}
