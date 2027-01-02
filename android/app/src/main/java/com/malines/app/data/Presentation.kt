package com.malines.app.data

import org.json.JSONArray
import org.json.JSONObject

/**
 * Server-owned presentation contract ("server pack").
 *
 * A server can change the look, typography, music, intro and even add new
 * sections without shipping a new APK. Everything here is optional; when a
 * server does not send `presentation`, the app falls back to the original
 * Malines style named "Origens".
 */
data class IntroOverlayState(
    val serverId: String,
    val signature: String,
    val spec: PresentationIntroSpec,
    val file: java.io.File? = null,
)

data class PresentationAssetSpec(
    val path: String = "",
    val url: String = "",
    val size: Long = 0,
    val sha256: String = "",
)

data class PresentationIntroSpec(
    val asset: String = "",
    val type: String = "",
    val title: String = "",
    val subtitle: String = "",
    val durationMs: Long = 0L,
    val skippable: Boolean = true,
) {
    val isConfigured: Boolean
        get() = asset.isNotBlank() || title.isNotBlank() || subtitle.isNotBlank()
}

data class PresentationThemeSpec(
    val colors: Map<String, String> = emptyMap(),
    val fonts: Map<String, String> = emptyMap(),
    val backgroundAsset: String = "",
    val backgroundDarken: Float = 0.56f,
    val backgroundScrim: Boolean = true,
    val logoAsset: String = "",
    val musicAsset: String = "",
    val musicVolume: Float = 0.62f,
    val musicLoop: Boolean = true,
    val intro: PresentationIntroSpec = PresentationIntroSpec(),
)

data class SectionItem(
    val title: String = "",
    val body: String = "",
    val label: String = "",
    val value: String = "",
    val asset: String = "",
    val actionId: String = "",
    val tone: String = "",
)

data class SectionComponent(
    val type: String = "text",
    val title: String = "",
    val text: String = "",
    val label: String = "",
    val value: String = "",
    val tone: String = "",
    val level: Int = 1,
    val asset: String = "",
    val actionId: String = "",
    val actionIds: List<String> = emptyList(),
    val items: List<SectionItem> = emptyList(),
)

data class PresentationSection(
    val id: String = "",
    val title: String = "",
    val type: String = "",
    val icon: String = "",
    val order: Int = 100,
    val enabled: Boolean = true,
    val components: List<SectionComponent> = emptyList(),
) {
    val effectiveType: String
        get() = type.ifBlank { id }.lowercase()
    val label: String
        get() = title.ifBlank { id.replaceFirstChar { it.uppercase() } }
}

data class PresentationSpec(
    val id: String = "origens",
    val name: String = "Origens",
    val version: String = "1.0.0",
    val theme: PresentationThemeSpec = PresentationThemeSpec(),
    val sections: List<PresentationSection> = defaultOrigensSections(),
    val assets: List<PresentationAssetSpec> = emptyList(),
) {
    val enabledSections: List<PresentationSection>
        get() = sections.filter { it.enabled }.sortedBy { it.order }.ifEmpty { defaultOrigensSections() }

    companion object {
        fun defaultOrigensSections(): List<PresentationSection> = listOf(
            PresentationSection(id = "map", title = "Map", type = "map", icon = "map", order = 10),
            PresentationSection(id = "overview", title = "Overview", type = "overview", icon = "overview", order = 20),
            PresentationSection(id = "actions", title = "Actions", type = "actions", icon = "actions", order = 30),
            PresentationSection(id = "server", title = "Server", type = "server", icon = "server", order = 40),
        )

        fun origens(): PresentationSpec = PresentationSpec(
            id = "origens",
            name = "Origens",
            version = "1.0.0",
            sections = defaultOrigensSections(),
        )

        fun parse(source: JSONObject?): PresentationSpec {
            if (source == null) return origens()
            val id = source.str("id", "origens").ifBlank { "origens" }
            val name = source.str("name", "Origens").ifBlank { "Origens" }
            val version = source.str("version", "1.0.0").ifBlank { "1.0.0" }
            val themeObj = source.obj("theme")
            val colors = LinkedHashMap<String, String>()
            themeObj?.obj("colors")?.let { obj ->
                val keys = obj.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    if (!obj.isNull(key)) {
                        val value = obj.optString(key, "").trim()
                        if (value.isNotBlank()) colors[key] = value
                    }
                }
            }
            val fonts = LinkedHashMap<String, String>()
            themeObj?.opt("fonts")?.let { rawFonts ->
                when (rawFonts) {
                    is JSONObject -> {
                        val keys = rawFonts.keys()
                        while (keys.hasNext()) {
                            val key = keys.next()
                            val value = rawFonts.opt(key)
                            val path = when (value) {
                                is String -> value
                                is JSONObject -> value.str("asset").ifBlank {
                                    value.str("path").ifBlank { value.str("url") }
                                }
                                else -> ""
                            }
                            if (path.isNotBlank()) fonts[key] = path.trim()
                        }
                    }
                }
            }
            val backgroundObj = themeObj?.opt("background")
            val background = when (backgroundObj) {
                is String -> backgroundObj
                is JSONObject -> backgroundObj.str("asset").ifBlank { backgroundObj.str("path") }
                else -> ""
            }
            val backgroundDarken = (backgroundObj as? JSONObject)?.doubleOrNull("darken")?.toFloat() ?: 0.56f
            val backgroundScrim = (backgroundObj as? JSONObject)?.boolOrNull("scrim") ?: true
            val logoObj = themeObj?.opt("logo")
            val logo = when (logoObj) {
                is String -> logoObj
                is JSONObject -> logoObj.str("asset").ifBlank { logoObj.str("path") }
                else -> ""
            }
            val musicObj = themeObj?.obj("music")
            val musicAsset = musicObj?.str("asset").orEmpty().ifBlank { musicObj?.str("path").orEmpty() }
            val musicVolume = musicObj?.doubleOrNull("volume")?.toFloat() ?: 0.62f
            val musicLoop = musicObj?.boolOrNull("loop") ?: true
            val introObj = themeObj?.obj("intro")
            val intro = if (introObj == null) PresentationIntroSpec() else PresentationIntroSpec(
                asset = introObj.str("asset").ifBlank { introObj.str("path") },
                type = introObj.str("type"),
                title = introObj.str("title"),
                subtitle = introObj.str("subtitle"),
                durationMs = introObj.doubleOrNull("durationMs")?.toLong() ?: 0L,
                skippable = introObj.boolOrNull("skippable") ?: true,
            )
            val theme = PresentationThemeSpec(
                colors = colors,
                fonts = fonts,
                backgroundAsset = background,
                backgroundDarken = backgroundDarken.coerceIn(0f, 1f),
                backgroundScrim = backgroundScrim,
                logoAsset = logo,
                musicAsset = musicAsset,
                musicVolume = musicVolume.coerceIn(0f, 1f),
                musicLoop = musicLoop,
                intro = intro,
            )
            val sections = mutableListOf<PresentationSection>()
            source.arr("sections")?.objects()?.forEachIndexed { index, obj ->
                val sectionId = obj.str("id").ifBlank { "section_$index" }
                val components = mutableListOf<SectionComponent>()
                obj.arr("components")?.objects()?.forEach { component ->
                    components += parseComponent(component)
                }
                sections += PresentationSection(
                    id = sectionId,
                    title = obj.str("title").ifBlank { obj.str("label") },
                    type = obj.str("type"),
                    icon = obj.str("icon"),
                    order = obj.optInt("order", (index + 1) * 10),
                    enabled = obj.boolOrNull("enabled") ?: true,
                    components = components,
                )
            }
            val assets = mutableListOf<PresentationAssetSpec>()
            source.arr("assets")?.objects()?.forEach { obj ->
                val path = obj.str("path").ifBlank { obj.str("url") }
                if (path.isNotBlank()) {
                    assets += PresentationAssetSpec(
                        path = path,
                        url = obj.str("url"),
                        size = obj.long("size"),
                        sha256 = obj.str("sha256").lowercase(),
                    )
                }
            }
            return PresentationSpec(
                id = id,
                name = name,
                version = version,
                theme = theme,
                sections = sections.ifEmpty { defaultOrigensSections() },
                assets = assets,
            )
        }

        private fun parseComponent(obj: JSONObject): SectionComponent {
            val items = mutableListOf<SectionItem>()
            obj.arr("items")?.let { array ->
                for (i in 0 until array.length()) {
                    when (val raw = array.opt(i)) {
                        is String -> if (raw.isNotBlank()) items += SectionItem(title = raw)
                        is JSONObject -> items += SectionItem(
                            title = raw.str("title").ifBlank { raw.str("name") },
                            body = raw.str("body").ifBlank { raw.str("description") },
                            label = raw.str("label"),
                            value = raw.str("value"),
                            asset = raw.str("asset").ifBlank { raw.str("image") },
                            actionId = raw.str("actionId").ifBlank { raw.str("action") },
                            tone = raw.str("tone"),
                        )
                    }
                }
            }
            val actionIds = mutableListOf<String>()
            obj.arr("actionIds")?.strings()?.forEach { if (it.isNotBlank()) actionIds += it }
            obj.str("actionId").takeIf { it.isNotBlank() }?.let { actionIds.add(it) }
            return SectionComponent(
                type = obj.str("type", "text").ifBlank { "text" }.lowercase(),
                title = obj.str("title").ifBlank { obj.str("label") },
                text = obj.str("text").ifBlank { obj.str("body") },
                label = obj.str("label"),
                value = obj.str("value"),
                tone = obj.str("tone"),
                level = obj.optInt("level", 1).coerceIn(1, 4),
                asset = obj.str("asset").ifBlank { obj.str("image") },
                actionId = obj.str("actionId").ifBlank { obj.str("action") },
                actionIds = actionIds,
                items = items,
            )
        }
    }
}

private fun JSONObject.doubleOrNull(key: String): Double? =
    if (!has(key) || isNull(key)) null else runCatching { optDouble(key) }.getOrNull()

private fun JSONObject.boolOrNull(key: String): Boolean? =
    if (!has(key) || isNull(key)) null else runCatching { optBoolean(key) }.getOrNull()
