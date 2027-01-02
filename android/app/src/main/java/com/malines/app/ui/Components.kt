package com.malines.app.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.R

/* ================= Background ================= */

@Composable
fun SceneBackground(
    modifier: Modifier = Modifier,
    imageAlpha: Float = 1f,
    darken: Float = 0f,
    leftScrim: Boolean = true,
    content: @Composable BoxScope.() -> Unit,
) {
    val transition = rememberInfiniteTransition(label = "scene")
    val scale by transition.animateFloat(
        initialValue = 1.055f,
        targetValue = 1.115f,
        animationSpec = infiniteRepeatable(tween(24000, easing = LinearEasing), RepeatMode.Reverse),
        label = "kenburns",
    )
    val drift by transition.animateFloat(
        initialValue = -0.012f,
        targetValue = 0.012f,
        animationSpec = infiniteRepeatable(tween(21000, easing = LinearEasing), RepeatMode.Reverse),
        label = "drift",
    )

    val theme = LocalMlnTheme.current
    val backgroundBitmap = remember(theme.backgroundFile?.absolutePath, theme.backgroundFile?.lastModified()) {
        theme.backgroundFile?.let { file ->
            runCatching { BitmapFactory.decodeFile(file.absolutePath) }.getOrNull()
        }
    }
    val baseBg = theme.colors.bg
    val deepBg = theme.colors.bgDeep
    Box(modifier = modifier.background(deepBg)) {
        if (backgroundBitmap != null) {
            Image(
                bitmap = backgroundBitmap.asImageBitmap(),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        scaleX = scale
                        scaleY = scale
                        translationX = drift * size.width
                        translationY = -drift * size.height * 0.5f
                        alpha = imageAlpha
                    },
            )
        } else {
            Image(
                painter = painterResource(R.drawable.atrium),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        scaleX = scale
                        scaleY = scale
                        translationX = drift * size.width
                        translationY = -drift * size.height * 0.5f
                        alpha = imageAlpha
                    },
            )
        }
        // Cool mist wash
        Box(
            Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(theme.colors.blue.copy(alpha = 0.20f), Color.Transparent),
                        center = Offset(0.74f * 1000f, 0.42f * 1000f),
                        radius = 1000f,
                    ),
                ),
        )
        if (leftScrim && theme.backgroundScrim) {
            Box(
                Modifier
                    .fillMaxSize()
                    .background(
                        Brush.horizontalGradient(
                            0f to baseBg.copy(alpha = 0.96f),
                            0.24f to baseBg.copy(alpha = 0.90f),
                            0.44f to baseBg.copy(alpha = 0.66f),
                            0.64f to baseBg.copy(alpha = 0.20f),
                            0.82f to baseBg.copy(alpha = 0f),
                            1f to baseBg.copy(alpha = 0.20f),
                        ),
                    ),
            )
        }
        Box(
            Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0f to deepBg.copy(alpha = 0.55f),
                        0.22f to Color.Transparent,
                        0.72f to Color.Transparent,
                        1f to deepBg.copy(alpha = 0.72f),
                    ),
                ),
        )
        val totalDarken = (darken + theme.backgroundDarken * 0.25f).coerceIn(0f, 1f)
        if (totalDarken > 0f) {
            Box(Modifier.fillMaxSize().background(baseBg.copy(alpha = totalDarken)))
        }
        content()
    }
}

/* ================= Text ================= */

@Composable
fun GoldTitle(
    text: String,
    modifier: Modifier = Modifier,
    fontSize: TextUnit = 92.sp,
    lineHeight: TextUnit = fontSize * 1.0f,
    letterSpacing: TextUnit = 3.2.sp,
) {
    Text(
        text = text,
        modifier = modifier,
        style = TextStyle(
            fontFamily = DisplayFont,
            fontWeight = FontWeight.Normal,
            fontSize = fontSize,
            lineHeight = lineHeight,
            letterSpacing = letterSpacing,
            brush = Brush.verticalGradient(
                colors = listOf(
                    MlnColors.GoldHi,
                    MlnColors.Cream,
                    MlnColors.Gold,
                    MlnColors.GoldDeep,
                ),
            ),
        ),
        maxLines = 1,
        softWrap = false,
    )
}

@Composable
fun Kicker(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = MlnColors.InkSoft,
    fontSize: TextUnit = 10.sp,
) {
    Text(
        text = text.uppercase(),
        modifier = modifier,
        color = color,
        fontFamily = CapsFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = fontSize,
        letterSpacing = 1.7.sp,
        lineHeight = fontSize * 1.35f,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis,
    )
}

@Composable
fun BodyText(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = MlnColors.InkSoft,
    fontSize: TextUnit = 14.sp,
    maxLines: Int = Int.MAX_VALUE,
    fontStyle: FontStyle = FontStyle.Normal,
    textAlign: TextAlign = TextAlign.Start,
) {
    Text(
        text = text,
        modifier = modifier,
        color = color,
        fontFamily = SerifFont,
        fontStyle = fontStyle,
        fontWeight = FontWeight.Normal,
        fontSize = fontSize,
        lineHeight = fontSize * 1.28f,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
        textAlign = textAlign,
    )
}

@Composable
fun QuoteText(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = MlnColors.InkSoft,
    fontSize: TextUnit = 18.sp,
    maxLines: Int = Int.MAX_VALUE,
) {
    Text(
        text = text,
        modifier = modifier,
        color = color,
        fontFamily = QuoteFont,
        fontStyle = FontStyle.Italic,
        fontWeight = FontWeight.Normal,
        fontSize = fontSize,
        lineHeight = fontSize * 1.28f,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
    )
}

@Composable
fun DiamondRule(
    modifier: Modifier = Modifier,
    color: Color = MlnColors.Gold,
    lineWidth: Dp = 320.dp,
) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier
                .width(lineWidth.coerceAtMost(180.dp))
                .height(1.dp)
                .background(
                    Brush.horizontalGradient(
                        listOf(color.copy(alpha = 0.6f), color.copy(alpha = 0.14f), Color.Transparent),
                    ),
                ),
        )
        Box(
            Modifier
                .size(5.dp)
                .rotate(45f)
                .background(color),
        )
    }
}

/* ================= Surfaces ================= */

@Composable
fun GlassPanel(
    modifier: Modifier = Modifier,
    corner: Dp = 16.dp,
    borderColor: Color = MlnColors.LineSoft,
    background: Brush = Brush.verticalGradient(
        listOf(MlnColors.Panel.copy(alpha = 0.86f), MlnColors.BgDeep.copy(alpha = 0.93f)),
    ),
    content: @Composable BoxScope.() -> Unit,
) {
    val shape = RoundedCornerShape(corner)
    Box(
        modifier = modifier
            .clip(shape)
            .background(background, shape)
            .border(1.dp, borderColor, shape),
        content = content,
    )
}

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    busy: Boolean = false,
    icon: ImageVector? = null,
    height: Dp = 46.dp,
    fontSize: TextUnit = 11.5.sp,
) {
    val shape = RoundedCornerShape(11.dp)
    val active = enabled && !busy
    val brush = if (active) {
        Brush.verticalGradient(listOf(MlnColors.Cream, MlnColors.GoldHi, MlnColors.Gold))
    } else {
        Brush.verticalGradient(listOf(MlnColors.PanelSoft, MlnColors.Panel))
    }
    Row(
        modifier = modifier
            .height(height)
            .clip(shape)
            .background(brush, shape)
            .border(
                1.dp,
                if (active) MlnColors.GoldHi.copy(alpha = 0.8f) else MlnColors.Line,
                shape,
            )
            .clickable(enabled = active, role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (busy) {
            CircularProgressIndicator(
                modifier = Modifier.size(16.dp),
                color = MlnColors.OnAccent,
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.width(8.dp))
        } else if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (active) MlnColors.OnAccent else MlnColors.InkDim,
                modifier = Modifier.size(17.dp),
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(
            text = text.uppercase(),
            color = if (active) MlnColors.OnAccent else MlnColors.InkDim,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            fontSize = fontSize,
            letterSpacing = 1.25.sp,
            maxLines = 1,
        )
    }
}

@Composable
fun GhostButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null,
    height: Dp = 44.dp,
    fontSize: TextUnit = 11.5.sp,
    tint: Color = MlnColors.Ink,
) {
    val shape = RoundedCornerShape(11.dp)
    Row(
        modifier = modifier
            .height(height)
            .clip(shape)
            .background(MlnColors.Panel.copy(alpha = 0.45f), shape)
            .border(1.dp, if (enabled) MlnColors.Line else MlnColors.LineSoft, shape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = 15.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (enabled) tint else MlnColors.InkDim.copy(alpha = 0.5f),
                modifier = Modifier.size(17.dp),
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(
            text = text.uppercase(),
            color = if (enabled) tint else MlnColors.InkDim.copy(alpha = 0.5f),
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = fontSize,
            letterSpacing = 1.2.sp,
            maxLines = 1,
        )
    }
}

@Composable
fun RoundIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 36.dp,
    tint: Color = MlnColors.Ink,
    enabled: Boolean = true,
) {
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(MlnColors.Panel.copy(alpha = 0.55f))
            .border(1.dp, MlnColors.Line, CircleShape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = if (enabled) tint else MlnColors.InkDim.copy(alpha = 0.45f),
            modifier = Modifier.size(size * 0.47f),
        )
    }
}

@Composable
fun IconBadge(
    icon: ImageVector,
    modifier: Modifier = Modifier,
    size: Dp = 42.dp,
    tint: Color = MlnColors.GoldHi,
    corner: Dp = 12.dp,
) {
    val shape = RoundedCornerShape(corner)
    Box(
        modifier = modifier
            .size(size)
            .clip(shape)
            .background(
                Brush.verticalGradient(listOf(MlnColors.PanelSoft, MlnColors.Panel)),
                shape,
            )
            .border(1.dp, MlnColors.Line, shape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(size * 0.48f))
    }
}

@Composable
fun StatusBadge(status: String, modifier: Modifier = Modifier, compact: Boolean = false) {
    val normalized = status.lowercase()
    val color = when (normalized) {
        "online" -> MlnColors.Green
        "maintenance" -> MlnColors.Amber
        "offline", "disabled" -> MlnColors.Red
        else -> MlnColors.Blue
    }
    val label = when (normalized) {
        "online" -> "Online"
        "maintenance" -> "Maintenance"
        "offline" -> "Offline"
        "disabled" -> "Disabled"
        else -> "Unverified"
    }
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(color.copy(alpha = 0.11f))
            .border(1.dp, color.copy(alpha = 0.35f), RoundedCornerShape(50))
            .padding(horizontal = if (compact) 8.dp else 10.dp, vertical = if (compact) 3.dp else 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(6.dp).clip(CircleShape).background(color))
        Spacer(Modifier.width(6.dp))
        Text(
            text = label.uppercase(),
            color = color,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = if (compact) 8.sp else 9.sp,
            letterSpacing = 1.sp,
        )
    }
}

@Composable
fun TagPill(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(MlnColors.Panel.copy(alpha = 0.55f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(50))
            .padding(horizontal = 8.dp, vertical = 3.dp),
        color = MlnColors.InkSoft,
        fontFamily = CapsFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = 8.5.sp,
        letterSpacing = 0.8.sp,
        maxLines = 1,
    )
}

/* ================= Inputs ================= */

@Composable
fun MlnTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    placeholder: String = "",
    enabled: Boolean = true,
    isError: Boolean = false,
    singleLine: Boolean = true,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    trailingIcon: @Composable (() -> Unit)? = null,
) {
    var focused by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(9.dp)
    val borderColor = when {
        isError -> MlnColors.Red.copy(alpha = 0.8f)
        focused -> MlnColors.Gold.copy(alpha = 0.85f)
        else -> MlnColors.Line
    }
    Column(modifier = modifier) {
        if (!label.isNullOrBlank()) {
            Text(
                text = label.uppercase(),
                color = MlnColors.InkSoft,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 8.5.sp,
                letterSpacing = 1.35.sp,
            )
            Spacer(Modifier.height(4.dp))
        }
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier
                .fillMaxWidth()
                .onFocusChanged { focused = it.isFocused },
            enabled = enabled,
            singleLine = singleLine,
            textStyle = TextStyle(
                fontFamily = SerifFont,
                fontWeight = FontWeight.Medium,
                fontSize = 15.sp,
                color = if (enabled) MlnColors.Ink else MlnColors.InkDim,
            ),
            cursorBrush = SolidColor(MlnColors.GoldHi),
            visualTransformation = visualTransformation,
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            decorationBox = { innerTextField ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = if (singleLine) 38.dp else 84.dp)
                        .clip(shape)
                        .background(MlnColors.Panel.copy(alpha = 0.78f), shape)
                        .border(1.dp, borderColor, shape)
                        .padding(horizontal = 11.dp, vertical = if (singleLine) 0.dp else 9.dp),
                    verticalAlignment = if (singleLine) Alignment.CenterVertically else Alignment.Top,
                ) {
                    Box(Modifier.weight(1f)) {
                        if (value.isEmpty() && placeholder.isNotBlank()) {
                            Text(
                                text = placeholder,
                                color = MlnColors.InkDim.copy(alpha = 0.62f),
                                fontFamily = SerifFont,
                                fontStyle = FontStyle.Italic,
                                fontSize = 14.5.sp,
                                maxLines = if (singleLine) 1 else 3,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        innerTextField()
                    }
                    if (trailingIcon != null) {
                        Spacer(Modifier.width(6.dp))
                        trailingIcon()
                    }
                }
            },
        )
    }
}

/* ================= Feedback / states ================= */

@Composable
fun LoadingState(text: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxWidth().padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        CircularProgressIndicator(
            modifier = Modifier.size(26.dp),
            color = MlnColors.Gold,
            strokeWidth = 2.dp,
        )
        Spacer(Modifier.height(10.dp))
        QuoteText(text = text, fontSize = 16.sp, color = MlnColors.InkSoft, maxLines = 2)
    }
}

@Composable
fun EmptyState(
    icon: ImageVector,
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    Column(
        modifier = modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        IconBadge(icon = icon, size = 48.dp)
        Spacer(Modifier.height(12.dp))
        Text(
            text = title,
            color = MlnColors.GoldHi,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 15.sp,
            letterSpacing = 0.8.sp,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(5.dp))
        BodyText(
            text = body,
            color = MlnColors.InkSoft,
            fontSize = 13.5.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.width(360.dp),
        )
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.height(13.dp))
            GhostButton(text = actionLabel, onClick = onAction, icon = Icons.Rounded.Refresh, height = 38.dp)
        }
    }
}

@Composable
fun ErrorBanner(message: String, modifier: Modifier = Modifier, onRetry: (() -> Unit)? = null, retryLabel: String = "Retry") {
    GlassPanel(
        modifier = modifier.fillMaxWidth(),
        borderColor = MlnColors.Red.copy(alpha = 0.35f),
        background = Brush.verticalGradient(
            listOf(MlnColors.Red.copy(alpha = 0.16f), MlnColors.Panel.copy(alpha = 0.9f)),
        ),
        corner = 12.dp,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BodyText(
                text = message,
                color = MlnColors.Red.copy(alpha = 0.92f),
                fontSize = 13.5.sp,
                modifier = Modifier.weight(1f),
                maxLines = 6,
            )
            if (onRetry != null) {
                Spacer(Modifier.width(10.dp))
                GhostButton(text = retryLabel, onClick = onRetry, height = 32.dp, fontSize = 9.sp)
            }
        }
    }
}

@Composable
fun NoticeBanner(message: String, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(MlnColors.Green.copy(alpha = 0.09f))
            .border(1.dp, MlnColors.Green.copy(alpha = 0.3f), RoundedCornerShape(10.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
    ) {
        BodyText(text = message, color = MlnColors.Green, fontSize = 13.sp, maxLines = 3)
    }
}

@Composable
fun VerticalScrollbarHint() {
    // Visual scrollbars are platform-provided; kept as a no-op composable for layout symmetry.
}

@Composable
fun MiniStat(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    valueColor: Color = MlnColors.Ink,
    icon: ImageVector? = null,
    background: Color = MlnColors.Panel.copy(alpha = 0.5f),
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(background)
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, tint = MlnColors.Gold, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(7.dp))
        }
        Column {
            Text(
                text = label.uppercase(),
                color = MlnColors.InkDim,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 7.5.sp,
                letterSpacing = 1.1.sp,
                maxLines = 1,
            )
            Text(
                text = value,
                color = valueColor,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.5.sp,
                letterSpacing = 0.4.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
