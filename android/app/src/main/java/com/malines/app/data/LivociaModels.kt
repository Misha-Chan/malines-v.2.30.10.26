package com.malines.app.data

import org.json.JSONObject

data class LivociaCountry(
    val id: String = "",
    val name: String = "",
    val nameAr: String = "",
    val color: String = "",
    val flag: String = "",
    val rulerName: String = "",
    val rulerDefault: String = "",
    val capitalId: String = "",
    val capitalName: String = "",
    val capitalCoord: List<Double> = emptyList(),
    val provinceCount: Int = 0,
    val ownerType: String = "npc",
    val treasury: Double = 0.0,
    val food: Double = 0.0,
    val industry: Double = 0.0,
    val agriculture: Double = 0.0,
    val stability: Double = 0.0,
    val legitimacy: Double = 0.0,
    val manpower: Double = 0.0,
    val isMine: Boolean = false,
    val isPlayer: Boolean = false,
    val canSelect: Boolean = true,
) {
    val label: String get() = if (nameAr.isNotBlank() && nameAr != name) "${flag} $name · $nameAr" else "${flag} $name".trim()
    val rulerLabel: String get() = rulerName.ifBlank { rulerDefault }.ifBlank { "Council of $name" }

    companion object {
        fun parse(o: JSONObject): LivociaCountry {
            val claimant = o.obj("claimedBy")
            val coord = o.arr("capitalCoord")
            val capitalCoord = if (coord != null && coord.length() >= 2) {
                listOf(coord.optDouble(0, 0.0), coord.optDouble(1, 0.0))
            } else emptyList()
            return LivociaCountry(
                id = o.str("id"),
                name = o.str("name"),
                nameAr = o.str("nameAr"),
                color = o.str("color"),
                flag = o.str("flag"),
                rulerName = o.str("rulerName").ifBlank { claimant?.str("displayName").orEmpty() },
                rulerDefault = o.str("rulerDefault"),
                capitalId = o.str("capitalId"),
                capitalName = o.str("capitalName"),
                capitalCoord = capitalCoord,
                provinceCount = o.optInt("provinceCount", 0),
                ownerType = o.str("ownerType", "npc").ifBlank { "npc" },
                treasury = o.double("treasury"),
                food = o.double("food"),
                industry = o.double("industry"),
                agriculture = o.double("agriculture"),
                stability = o.double("stability"),
                legitimacy = o.double("legitimacy"),
                manpower = o.double("manpower"),
                isMine = o.bool("isMine"),
                isPlayer = o.bool("isPlayer") || claimant != null,
                canSelect = o.bool("canSelect", true),
            )
        }
    }
}

data class LivociaStatement(
    val id: String = "",
    val countryId: String = "",
    val countryName: String = "",
    val countryFlag: String = "",
    val rulerName: String = "",
    val kind: String = "statement",
    val title: String = "",
    val body: String = "",
    val battleId: String = "",
    val gameDate: String = "",
    val createdAt: String = "",
) {
    companion object {
        fun parse(o: JSONObject): LivociaStatement = LivociaStatement(
            id = o.str("id"),
            countryId = o.str("countryId"),
            countryName = o.str("countryName"),
            countryFlag = o.str("countryFlag"),
            rulerName = o.str("rulerName"),
            kind = o.str("kind", "statement").ifBlank { "statement" },
            title = o.str("title"),
            body = o.str("body"),
            battleId = o.str("battleId"),
            gameDate = o.str("gameDate"),
            createdAt = o.str("createdAt"),
        )
    }
}

data class LivociaBattleSummary(
    val id: String = "",
    val name: String = "",
    val attackerCountry: String = "",
    val attackerName: String = "",
    val attackerFlag: String = "",
    val defenderCountry: String = "",
    val defenderName: String = "",
    val defenderFlag: String = "",
    val provinceId: String = "",
    val provinceName: String = "",
    val status: String = "",
    val cycle: Int = 0,
    val maxCycles: Int = 6,
    val nextCycleAt: String = "",
) {
    companion object {
        fun parse(o: JSONObject): LivociaBattleSummary = LivociaBattleSummary(
            id = o.str("id"),
            name = o.str("name"),
            attackerCountry = o.str("attackerCountry"),
            attackerName = o.str("attackerName"),
            attackerFlag = o.str("attackerFlag"),
            defenderCountry = o.str("defenderCountry"),
            defenderName = o.str("defenderName"),
            defenderFlag = o.str("defenderFlag"),
            provinceId = o.str("provinceId"),
            provinceName = o.str("provinceName"),
            status = o.str("status"),
            cycle = o.optInt("cycle", 0),
            maxCycles = o.optInt("maxCycles", 6),
            nextCycleAt = o.str("nextCycleAt"),
        )
    }
}

data class LivociaSessionData(
    val needsCountry: Boolean = true,
    val country: LivociaCountry? = null,
    val countries: List<LivociaCountry> = emptyList(),
    val activeBattles: List<LivociaBattleSummary> = emptyList(),
    val statements: List<LivociaStatement> = emptyList(),
    val onlinePlayers: Int = 0,
    val maxPlayers: Int = 64,
    val packDestination: String = "/Android/data/com.malines.app/data_server/ms.livocia.server/",
    val aiNvidia: Boolean = false,
    val aiOpencode: Boolean = false,
    val aiModels: Map<String, String> = emptyMap(),
) {
    companion object {
        fun parse(o: JSONObject): LivociaSessionData {
            val ai = o.obj("ai")
            val models = LinkedHashMap<String, String>()
            ai?.obj("models")?.let { obj ->
                val keys = obj.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    if (!obj.isNull(key)) models[key] = obj.optString(key, "")
                }
            }
            return LivociaSessionData(
                needsCountry = o.bool("needsCountry", true),
                country = o.obj("country")?.let { LivociaCountry.parse(it) },
                countries = o.arr("countries")?.objects().orEmpty().map { LivociaCountry.parse(it) },
                activeBattles = o.arr("activeBattles")?.objects().orEmpty().map { LivociaBattleSummary.parse(it) },
                statements = o.arr("statements")?.objects().orEmpty().map { LivociaStatement.parse(it) },
                onlinePlayers = o.optInt("onlinePlayers", 0),
                maxPlayers = o.optInt("maxPlayers", 64),
                packDestination = o.str("packDestination").ifBlank {
                    "/Android/data/com.malines.app/data_server/ms.livocia.server/"
                },
                aiNvidia = ai?.bool("nvidia") ?: false,
                aiOpencode = ai?.bool("opencode") ?: false,
                aiModels = models,
            )
        }
    }
}

data class LivociaProvince(
    val id: String = "",
    val ownerId: String = "",
    val name: String = "",
    val nameAr: String = "",
    val terrain: String = "",
    val population: Int = 0,
    val coastal: Boolean = false,
    val isSea: Boolean = false,
    val lon: Float = 0f,
    val lat: Float = 0f,
) {
    val shownName: String get() = nameAr.ifBlank { name }
}

data class LivociaOwner(
    val id: String = "",
    val name: String = "",
    val nameAr: String = "",
    val color: String = "",
    val flag: String = "",
    val rulerName: String = "",
    val capitalId: String = "",
    val capitalName: String = "",
    val capitalCoord: List<Double> = emptyList(),
    val provinceCount: Int = 0,
    val ownerType: String = "npc",
    val claimedBy: String = "",
) {
    companion object {
        fun parse(o: JSONObject): LivociaOwner {
            val coord = o.arr("capitalCoord")
            val capitalCoord = if (coord != null && coord.length() >= 2) {
                listOf(coord.optDouble(0, 0.0), coord.optDouble(1, 0.0))
            } else emptyList()
            return LivociaOwner(
                id = o.str("id"),
                name = o.str("name"),
                nameAr = o.str("nameAr"),
                color = o.str("color"),
                flag = o.str("flag"),
                rulerName = o.str("rulerName"),
                capitalId = o.str("capitalId"),
                capitalName = o.str("capitalName"),
                capitalCoord = capitalCoord,
                provinceCount = o.optInt("provinceCount", 0),
                ownerType = o.str("ownerType", "npc").ifBlank { "npc" },
                claimedBy = o.str("claimedBy"),
            )
        }
    }
}

data class LivociaWorldMap(
    val provinces: List<LivociaProvince> = emptyList(),
    val owners: Map<String, LivociaOwner> = emptyMap(),
) {
    fun ownerColor(ownerId: String): String = owners[ownerId]?.color.orEmpty()
    fun ownerName(ownerId: String): String = owners[ownerId]?.name.orEmpty().ifBlank { ownerId }
    fun ownerFlag(ownerId: String): String = owners[ownerId]?.flag.orEmpty()
    fun province(id: String): LivociaProvince? = provinces.firstOrNull { it.id == id }

    companion object {
        fun parse(raw: String): LivociaWorldMap {
            val root = JSONObject(raw)
            val owners = LinkedHashMap<String, LivociaOwner>()
            root.arr("owners")?.objects()?.forEach { owners[it.str("id")] = LivociaOwner.parse(it) }
            val provinces = root.arr("provinces")?.objects().orEmpty().map { o ->
                val coord = o.arr("centroid")
                LivociaProvince(
                    id = o.str("id"),
                    ownerId = o.str("ownerId"),
                    name = o.str("name"),
                    nameAr = o.str("nameAr"),
                    terrain = o.str("terrain"),
                    population = o.optInt("population", 0),
                    coastal = o.bool("coastal"),
                    isSea = o.bool("isSea") || o.bool("sea"),
                    lon = coord?.optDouble(0, 0.0)?.toFloat() ?: 0f,
                    lat = coord?.optDouble(1, 0.0)?.toFloat() ?: 0f,
                )
            }
            return LivociaWorldMap(provinces = provinces, owners = owners)
        }
    }
}

data class PackDownloadState(
    val serverId: String = "",
    val serverName: String = "",
    val promptVisible: Boolean = false,
    val running: Boolean = false,
    val done: Boolean = false,
    val restartRequired: Boolean = false,
    val progress: Float = 0f,
    val doneBytes: Long = 0L,
    val totalBytes: Long = 0L,
    val currentFile: String = "",
    val filesDone: Int = 0,
    val filesTotal: Int = 0,
    val destination: String = "",
    val error: String? = null,
)

fun String.isLivociaId(): Boolean = this == "ms.livocia.server" || this == "ms-livocia-server"

val ServerInfo.isLivociaServer: Boolean
    get() = worldId.isLivociaId() || id.isLivociaId() || name.contains("Livocia", ignoreCase = true)
