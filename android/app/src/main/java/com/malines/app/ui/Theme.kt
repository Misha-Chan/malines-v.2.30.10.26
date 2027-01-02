package com.malines.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.malines.app.R
import com.malines.app.data.PresentationIntroSpec
import com.malines.app.data.PresentationSpec
import com.malines.app.data.ResolvedPresentation
import java.io.File

data class MlnPalette(
    val bg: Color = Color(0xFF050709),
    val bgDeep: Color = Color(0xFF030506),
    val panel: Color = Color(0xFF0B1116),
    val panelSoft: Color = Color(0xFF0F171E),
    val ink: Color = Color(0xFFDADFE3),
    val inkSoft: Color = Color(0xFFACB5BD),
    val inkDim: Color = Color(0xFF7F8A94),
    val gold: Color = Color(0xFFD9A14A),
    val goldHi: Color = Color(0xFFF4E2C4),
    val goldDeep: Color = Color(0xFF8F5B22),
    val cream: Color = Color(0xFFF6EAD6),
    val line: Color = Color(0x33C0C9D0),
    val lineSoft: Color = Color(0x1FC0C9D0),
    val glass: Color = Color(0xB80A1016),
    val green: Color = Color(0xFF78D6A7),
    val greenDim: Color = Color(0xFF4FA37C),
    val amber: Color = Color(0xFFE7B567),
    val red: Color = Color(0xFFE07A6E),
    val blue: Color = Color(0xFF8CB9D9),
    val onAccent: Color = Color(0xFF1B1308),
)

data class MlnFonts(
    val display: FontFamily,
    val caps: FontFamily,
    val serif: FontFamily,
    val quote: FontFamily,
)

data class MlnTheme(
    val colors: MlnPalette = MlnPalette(),
    val fonts: MlnFonts = OrigensFonts,
    val backgroundFile: File? = null,
    val backgroundDarken: Float = 0.56f,
    val backgroundScrim: Boolean = true,
    val logoFile: File? = null,
    val musicFile: File? = null,
    val musicVolume: Float = 0.62f,
    val musicLoop: Boolean = true,
    val intro: PresentationIntroSpec = PresentationIntroSpec(),
    val introFile: File? = null,
    val presentationId: String = "origens",
    val presentationName: String = "Origens",
    val presentationVersion: String = "1.0.0",
    val resolvedFiles: Map<String, File> = emptyMap(),
)

private val OrigensDisplayFont = FontFamily(Font(R.font.metal_mania, FontWeight.Normal))
private val OrigensCapsFont = FontFamily(
    Font(R.font.cinzel, FontWeight.Normal),
    Font(R.font.cinzel, FontWeight.Medium),
    Font(R.font.cinzel, FontWeight.SemiBold),
    Font(R.font.cinzel, FontWeight.Bold),
)
private val OrigensSerifFont = FontFamily(
    Font(R.font.cormorant_regular, FontWeight.Normal),
    Font(R.font.cormorant_semibold, FontWeight.Medium),
    Font(R.font.cormorant_semibold, FontWeight.SemiBold),
    Font(R.font.cormorant_semibold, FontWeight.Bold),
)
private val OrigensQuoteFont = FontFamily(
    Font(R.font.cormorant_italic, FontWeight.Normal, FontStyle.Italic),
    Font(R.font.cormorant_regular, FontWeight.Medium),
    Font(R.font.cormorant_semibold, FontWeight.SemiBold),
)

val OrigensFonts = MlnFonts(
    display = OrigensDisplayFont,
    caps = OrigensCapsFont,
    serif = OrigensSerifFont,
    quote = OrigensQuoteFont,
)

val OrigensTheme = MlnTheme()

val LocalMlnTheme = staticCompositionLocalOf { OrigensTheme }

internal object MlnGlobals {
    @Volatile var palette: MlnPalette = MlnPalette()
    @Volatile var fonts: MlnFonts = OrigensFonts
}

object MlnColors {
    val Bg: Color get() = MlnGlobals.palette.bg
    val BgDeep: Color get() = MlnGlobals.palette.bgDeep
    val Panel: Color get() = MlnGlobals.palette.panel
    val PanelSoft: Color get() = MlnGlobals.palette.panelSoft
    val Ink: Color get() = MlnGlobals.palette.ink
    val InkSoft: Color get() = MlnGlobals.palette.inkSoft
    val InkDim: Color get() = MlnGlobals.palette.inkDim
    val Gold: Color get() = MlnGlobals.palette.gold
    val GoldHi: Color get() = MlnGlobals.palette.goldHi
    val GoldDeep: Color get() = MlnGlobals.palette.goldDeep
    val Cream: Color get() = MlnGlobals.palette.cream
    val Line: Color get() = MlnGlobals.palette.line
    val LineSoft: Color get() = MlnGlobals.palette.lineSoft
    val Glass: Color get() = MlnGlobals.palette.glass
    val Green: Color get() = MlnGlobals.palette.green
    val GreenDim: Color get() = MlnGlobals.palette.greenDim
    val Amber: Color get() = MlnGlobals.palette.amber
    val Red: Color get() = MlnGlobals.palette.red
    val Blue: Color get() = MlnGlobals.palette.blue
    val OnAccent: Color get() = MlnGlobals.palette.onAccent
}

val DisplayFont: FontFamily get() = MlnGlobals.fonts.display
val CapsFont: FontFamily get() = MlnGlobals.fonts.caps
val SerifFont: FontFamily get() = MlnGlobals.fonts.serif
val QuoteFont: FontFamily get() = MlnGlobals.fonts.quote

fun parseThemeColor(raw: String?, fallback: Color): Color {
    val text = raw?.trim().orEmpty().removePrefix("#")
    if (text.isEmpty()) return fallback
    return try {
        when (text.length) {
            3 -> {
                val r = text.substring(0, 1).repeat(2).toInt(16)
                val g = text.substring(1, 2).repeat(2).toInt(16)
                val b = text.substring(2, 3).repeat(2).toInt(16)
                Color(0xFF000000 or (r shl 16).toLong() or (g shl 8).toLong() or b.toLong())
            }
            6 -> Color(0xFF000000L or text.toLong(16))
            8 -> Color(text.toLong(16))
            else -> fallback
        }
    } catch (_: Exception) {
        fallback
    }
}

private fun loadFileFont(file: File?, fallback: FontFamily, weights: List<Pair<FontWeight, FontStyle>>): FontFamily {
    if (file == null || !file.isFile) return fallback
    return runCatching {
        FontFamily(weights.map { (weight, style) -> Font(file, weight, style) })
    }.getOrDefault(fallback)
}

fun buildMlnTheme(resolved: ResolvedPresentation): MlnTheme {
    val spec: PresentationSpec = resolved.spec
    val themeSpec = spec.theme
    val defaults = MlnPalette()
    val c = themeSpec.colors
    val palette = MlnPalette(
        bg = parseThemeColor(c["bg"], defaults.bg),
        bgDeep = parseThemeColor(c["bgDeep"] ?: c["bg_deep"], defaults.bgDeep),
        panel = parseThemeColor(c["panel"], defaults.panel),
        panelSoft = parseThemeColor(c["panelSoft"] ?: c["panel_soft"], defaults.panelSoft),
        ink = parseThemeColor(c["ink"], defaults.ink),
        inkSoft = parseThemeColor(c["inkSoft"] ?: c["ink_soft"], defaults.inkSoft),
        inkDim = parseThemeColor(c["inkDim"] ?: c["ink_dim"], defaults.inkDim),
        gold = parseThemeColor(c["gold"] ?: c["accent"], defaults.gold),
        goldHi = parseThemeColor(c["goldHi"] ?: c["gold_hi"] ?: c["accentHi"], defaults.goldHi),
        goldDeep = parseThemeColor(c["goldDeep"] ?: c["gold_deep"], defaults.goldDeep),
        cream = parseThemeColor(c["cream"], defaults.cream),
        line = parseThemeColor(c["line"], defaults.line),
        lineSoft = parseThemeColor(c["lineSoft"] ?: c["line_soft"], defaults.lineSoft),
        glass = parseThemeColor(c["glass"], defaults.glass),
        green = parseThemeColor(c["green"], defaults.green),
        greenDim = parseThemeColor(c["greenDim"] ?: c["green_dim"], defaults.greenDim),
        amber = parseThemeColor(c["amber"], defaults.amber),
        red = parseThemeColor(c["red"], defaults.red),
        blue = parseThemeColor(c["blue"], defaults.blue),
        onAccent = parseThemeColor(c["onAccent"] ?: c["on_accent"], defaults.onAccent),
    )
    fun fontFile(key: String): File? = themeSpec.fonts[key]?.let { resolved.file(it) }
    val fonts = MlnFonts(
        display = loadFileFont(
            fontFile("display"),
            OrigensFonts.display,
            listOf(FontWeight.Normal to FontStyle.Normal, FontWeight.Bold to FontStyle.Normal),
        ),
        caps = loadFileFont(
            fontFile("caps"),
            OrigensFonts.caps,
            listOf(
                FontWeight.Normal to FontStyle.Normal,
                FontWeight.Medium to FontStyle.Normal,
                FontWeight.SemiBold to FontStyle.Normal,
                FontWeight.Bold to FontStyle.Normal,
            ),
        ),
        serif = loadFileFont(
            fontFile("serif") ?: fontFile("body"),
            OrigensFonts.serif,
            listOf(
                FontWeight.Normal to FontStyle.Normal,
                FontWeight.Medium to FontStyle.Normal,
                FontWeight.SemiBold to FontStyle.Normal,
                FontWeight.Bold to FontStyle.Normal,
            ),
        ),
        quote = loadFileFont(
            fontFile("quote") ?: fontFile("serif") ?: fontFile("body"),
            OrigensFonts.quote,
            listOf(
                FontWeight.Normal to FontStyle.Italic,
                FontWeight.Normal to FontStyle.Normal,
                FontWeight.Medium to FontStyle.Normal,
                FontWeight.SemiBold to FontStyle.Normal,
            ),
        ),
    )
    val background = themeSpec.backgroundAsset.takeIf { it.isNotBlank() }?.let { resolved.file(it) }
    val logo = themeSpec.logoAsset.takeIf { it.isNotBlank() }?.let { resolved.file(it) }
    val music = themeSpec.musicAsset.takeIf { it.isNotBlank() }?.let { resolved.file(it) }
    val intro = themeSpec.intro
    val introFile = intro.asset.takeIf { it.isNotBlank() }?.let { resolved.file(it) }
    return MlnTheme(
        colors = palette,
        fonts = fonts,
        backgroundFile = background,
        backgroundDarken = themeSpec.backgroundDarken,
        backgroundScrim = themeSpec.backgroundScrim,
        logoFile = logo,
        musicFile = music,
        musicVolume = themeSpec.musicVolume,
        musicLoop = themeSpec.musicLoop,
        intro = intro,
        introFile = introFile,
        presentationId = spec.id,
        presentationName = spec.name,
        presentationVersion = spec.version,
        resolvedFiles = resolved.files,
    )
}

@Composable
fun rememberMlnTheme(resolved: ResolvedPresentation): MlnTheme {
    val key = buildString {
        append(resolved.spec.id).append('|').append(resolved.spec.version)
        resolved.files.forEach { (path, file) ->
            append('|').append(path).append(':').append(file.absolutePath).append(':').append(file.lastModified())
        }
    }
    return remember(key) { buildMlnTheme(resolved) }
}

@Composable
fun MalinesTheme(resolved: ResolvedPresentation = ResolvedPresentation.origens(), content: @Composable () -> Unit) {
    val theme = rememberMlnTheme(resolved)
    MlnGlobals.palette = theme.colors
    MlnGlobals.fonts = theme.fonts
    val scheme = remember(theme.colors) {
        darkColorScheme(
            primary = theme.colors.gold,
            onPrimary = theme.colors.onAccent,
            secondary = theme.colors.goldHi,
            onSecondary = theme.colors.onAccent,
            background = theme.colors.bg,
            onBackground = theme.colors.ink,
            surface = theme.colors.panel,
            onSurface = theme.colors.ink,
            surfaceVariant = theme.colors.panelSoft,
            onSurfaceVariant = theme.colors.inkSoft,
            outline = theme.colors.line,
            error = theme.colors.red,
        )
    }
    val typography = remember(theme.fonts) {
        Typography(
            bodyLarge = TextStyle(fontFamily = theme.fonts.serif, fontSize = 16.sp, color = theme.colors.ink),
            bodyMedium = TextStyle(fontFamily = theme.fonts.serif, fontSize = 14.sp, color = theme.colors.inkSoft),
            labelLarge = TextStyle(
                fontFamily = theme.fonts.caps,
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.sp,
                letterSpacing = 1.2.sp,
            ),
        )
    }
    CompositionLocalProvider(LocalMlnTheme provides theme) {
        MaterialTheme(
            colorScheme = scheme,
            typography = typography,
            content = content,
        )
    }
}
