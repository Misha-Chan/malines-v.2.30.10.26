package com.malines.app.data

import org.json.JSONArray
import org.json.JSONObject

internal fun JSONObject.str(key: String, fallback: String = ""): String {
    if (!has(key) || isNull(key)) return fallback
    return optString(key, fallback)
}

internal fun JSONObject.obj(key: String): JSONObject? {
    if (!has(key) || isNull(key)) return null
    return optJSONObject(key)
}

internal fun JSONObject.arr(key: String): JSONArray? {
    if (!has(key) || isNull(key)) return null
    return optJSONArray(key)
}

internal fun JSONObject.long(key: String, fallback: Long = 0L): Long {
    if (!has(key) || isNull(key)) return fallback
    return optLong(key, fallback)
}

internal fun JSONObject.double(key: String, fallback: Double = 0.0): Double {
    if (!has(key) || isNull(key)) return fallback
    return optDouble(key, fallback)
}

internal fun JSONObject.bool(key: String, fallback: Boolean = false): Boolean {
    if (!has(key) || isNull(key)) return fallback
    return optBoolean(key, fallback)
}

fun JSONArray.objects(): List<JSONObject> =
    (0 until length()).mapNotNull { optJSONObject(it) }

fun JSONArray.strings(): List<String> =
    (0 until length()).mapNotNull { index ->
        if (isNull(index)) null else optString(index).takeIf { it.isNotBlank() }
    }

data class HostakaUser(
    val id: String = "",
    val username: String = "",
    val email: String = "",
    val displayName: String = "",
    val role: String = "user",
    val avatar: String = "",
) {
    val shownName: String
        get() = displayName.ifBlank { username.ifBlank { email.substringBefore('@') } }

    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("username", username)
        .put("email", email)
        .put("displayName", displayName)
        .put("role", role)
        .put("avatar", avatar)

    companion object {
        fun parse(source: JSONObject): HostakaUser {
            val nested = source.obj("user") ?: source.obj("data") ?: source
            return HostakaUser(
                id = nested.str("id"),
                username = nested.str("username"),
                email = nested.str("email"),
                displayName = nested.str("display_name").ifBlank { nested.str("displayName") },
                role = nested.str("role", "user").ifBlank { "user" },
                avatar = nested.str("avatar"),
            )
        }

        fun fromJson(raw: String?): HostakaUser? {
            if (raw.isNullOrBlank()) return null
            return try {
                parse(JSONObject(raw))
            } catch (_: Exception) {
                null
            }
        }
    }
}

data class ServerSection(
    val id: String = "",
    val name: String = "",
    val enabled: Boolean = true,
    val version: String = "",
)

data class ServerHealth(
    val ok: Boolean = false,
    val status: String = "unknown",
    val lastCheckedAt: String = "",
    val lastOnlineAt: String = "",
    val error: String = "",
    val latencyMs: Long = 0,
    val remoteVersion: String = "",
    val remoteWorldVersion: String = "",
    val playersOnline: Int = 0,
    val playersMax: Int = 0,
    val sections: List<ServerSection> = emptyList(),
)

data class ServerConnection(
    val api: String = "",
    val ws: String = "",
    val health: String = "",
)

data class ServerModule(
    val id: String = "",
    val name: String = "",
    val description: String = "",
    val required: Boolean = true,
    val version: String = "",
    val path: String = "",
    val size: Long = 0,
)

data class ServerAsset(
    val path: String = "",
    val size: Long = 0,
    val sha256: String = "",
)

data class ServerInfo(
    val id: String = "",
    val slug: String = "",
    val name: String = "",
    val description: String = "",
    val ownerUsername: String = "",
    val ownerDisplayName: String = "",
    val githubUrl: String = "",
    val repoOwner: String = "",
    val repoName: String = "",
    val repoBranch: String = "",
    val worldId: String = "",
    val worldName: String = "",
    val worldVersion: String = "",
    val specVersion: String = "",
    val coreMinVersion: String = "",
    val connection: ServerConnection = ServerConnection(),
    val modules: List<ServerModule> = emptyList(),
    val assets: List<ServerAsset> = emptyList(),
    val tags: List<String> = emptyList(),
    val releaseTag: String = "",
    val releaseUrl: String = "",
    val published: Boolean = false,
    val adminStatus: String = "active",
    val status: String = "unknown",
    val health: ServerHealth = ServerHealth(),
    val createdAt: String = "",
    val updatedAt: String = "",
    val raw: String = "{}",
) {
    val ownerLabel: String
        get() = when {
            ownerDisplayName.isNotBlank() -> ownerDisplayName
            ownerUsername.isNotBlank() -> "@$ownerUsername"
            else -> "Unknown owner"
        }

    val worldLabel: String
        get() = worldName.ifBlank { name }

    val moduleBytes: Long
        get() = modules.sumOf { it.size }

    val requiredModuleBytes: Long
        get() = modules.filter { it.required }.sumOf { it.size }

    val hasConnection: Boolean
        get() = connection.api.isNotBlank() || connection.ws.isNotBlank()

    fun toJson(): JSONObject = try {
        JSONObject(raw)
    } catch (_: Exception) {
        JSONObject().put("id", id).put("name", name)
    }

    companion object {
        fun parse(obj: JSONObject): ServerInfo {
            val owner = obj.obj("owner") ?: JSONObject()
            val repo = obj.obj("repo") ?: JSONObject()
            val world = obj.obj("world") ?: JSONObject()
            val core = obj.obj("core") ?: JSONObject()
            val connectionObj = obj.obj("connection") ?: JSONObject()
            val healthObj = obj.obj("health") ?: JSONObject()
            val release = obj.obj("release") ?: JSONObject()

            val modules = obj.arr("modules")?.objects().orEmpty().map { item ->
                ServerModule(
                    id = item.str("id"),
                    name = item.str("name").ifBlank { item.str("id") },
                    description = item.str("description"),
                    required = item.bool("required", true),
                    version = item.str("version"),
                    path = item.str("path"),
                    size = item.long("size"),
                )
            }
            val assets = obj.arr("assets")?.objects().orEmpty().map { item ->
                ServerAsset(
                    path = item.str("path"),
                    size = item.long("size"),
                    sha256 = item.str("sha256"),
                )
            }
            val sections = healthObj.arr("sections")?.objects().orEmpty().map { item ->
                ServerSection(
                    id = item.str("id"),
                    name = item.str("name").ifBlank { item.str("id") },
                    enabled = item.bool("enabled", true),
                    version = item.str("version"),
                )
            }

            return ServerInfo(
                id = obj.str("id"),
                slug = obj.str("slug"),
                name = obj.str("name").ifBlank { obj.str("slug").ifBlank { obj.str("id") } },
                description = obj.str("description"),
                ownerUsername = owner.str("username"),
                ownerDisplayName = owner.str("displayName").ifBlank { owner.str("display_name") },
                githubUrl = obj.str("githubUrl"),
                repoOwner = repo.str("owner"),
                repoName = repo.str("name"),
                repoBranch = repo.str("branch"),
                worldId = world.str("id"),
                worldName = world.str("name"),
                worldVersion = world.str("version"),
                specVersion = world.str("specVersion"),
                coreMinVersion = core.str("minVersion"),
                connection = ServerConnection(
                    api = connectionObj.str("api"),
                    ws = connectionObj.str("ws"),
                    health = connectionObj.str("health"),
                ),
                modules = modules,
                assets = assets,
                tags = obj.arr("tags")?.strings().orEmpty(),
                releaseTag = release.str("tag"),
                releaseUrl = release.str("url"),
                published = obj.bool("published"),
                adminStatus = obj.str("adminStatus", "active").ifBlank { "active" },
                status = obj.str("status", "unknown").ifBlank { "unknown" },
                health = ServerHealth(
                    ok = healthObj.bool("ok"),
                    status = healthObj.str("status", "unknown").ifBlank { "unknown" },
                    lastCheckedAt = healthObj.str("lastCheckedAt"),
                    lastOnlineAt = healthObj.str("lastOnlineAt"),
                    error = healthObj.str("error"),
                    latencyMs = healthObj.long("latencyMs"),
                    remoteVersion = healthObj.str("remoteVersion"),
                    remoteWorldVersion = healthObj.str("remoteWorldVersion"),
                    playersOnline = healthObj.optInt("playersOnline", 0),
                    playersMax = healthObj.optInt("playersMax", 0),
                    sections = sections,
                ),
                createdAt = obj.str("createdAt"),
                updatedAt = obj.str("updatedAt"),
                raw = obj.toString(),
            )
        }
    }
}

data class ServerListState(
    val loading: Boolean = false,
    val servers: List<ServerInfo> = emptyList(),
    val error: String? = null,
    val generatedAt: String = "",
    val loaded: Boolean = false,
)

data class ServerDetailState(
    val loading: Boolean = false,
    val server: ServerInfo? = null,
    val error: String? = null,
)

data class GameSessionState(
    val loading: Boolean = false,
    val session: GameSession? = null,
    val error: String? = null,
    val unsupported: Boolean = false,
    val offline: Boolean = false,
)

data class ToastEvent(
    val id: Long,
    val text: String,
)

data class SessionPlayer(
    val id: String = "",
    val name: String = "",
    val role: String = "",
    val stateId: String = "",
    val stateName: String = "",
) {
    val displayName: String
        get() = name.ifBlank { id.ifBlank { "Player" } }
}

data class SessionWorld(
    val time: String = "",
    val turn: Int = 0,
    val status: String = "",
    val nextTurnAt: String = "",
    val nextTurnInSeconds: Long = -1L,
    val totalProvinces: Int = 0,
    val aliveClans: Int = 0,
    val ratio: Int = 180,
)

data class MapProvince(
    val id: String = "",
    val name: String = "",
    val nameAr: String = "",
    val region: String = "",
    val clanId: String = "",
    val clanName: String = "",
    val clanNameAr: String = "",
    val daimyo: String = "",
    val crest: String = "",
    val color: String = "",
    val terrain: String = "",
    val coastal: Boolean = false,
    val population: Int = 0,
    val farms: Int = 0,
    val markets: Int = 0,
    val castle: Int = 0,
    val dojo: Int = 0,
    val port: Int = 0,
    val ashigaru: Int = 0,
    val samurai: Int = 0,
    val cavalry: Int = 0,
    val matchlock: Int = 0,
    val troops: Int = 0,
    val capital: Boolean = false,
    val adjacent: List<String> = emptyList(),
    val x: Float = 0f,
    val y: Float = 0f,
)

data class MapAsset(
    val path: String = "",
    val url: String = "",
    val version: String = "",
    val size: Long = 0,
    val sha256: String = "",
)

data class GameClan(
    val id: String = "",
    val name: String = "",
    val nameAr: String = "",
    val daimyo: String = "",
    val crest: String = "",
    val color: String = "",
    val capitalId: String = "",
    val isAi: Boolean = true,
    val provinces: Int = 0,
    val strength: Int = 0,
    val humanMembers: Int = 0,
)

data class ClanRelation(
    val clanId: String = "",
    val name: String = "",
    val status: String = "peace",
    val relation: Int = 0,
    val truceUntilTurn: Int = 0,
)

data class ResourceItem(
    val id: String = "",
    val label: String = "",
    val value: String = "",
)

data class NoticeItem(
    val id: String = "",
    val title: String = "",
    val body: String = "",
    val time: String = "",
)

data class ActionField(
    val key: String = "",
    val label: String = "",
    val type: String = "text",
    val required: Boolean = false,
    val placeholder: String = "",
    val options: List<String> = emptyList(),
)

data class GameAction(
    val id: String = "",
    val label: String = "",
    val sector: String = "",
    val description: String = "",
    val cost: String = "",
    val fields: List<ActionField> = emptyList(),
)

data class GameSession(
    val player: SessionPlayer = SessionPlayer(),
    val world: SessionWorld = SessionWorld(),
    val resources: List<ResourceItem> = emptyList(),
    val notices: List<NoticeItem> = emptyList(),
    val actions: List<GameAction> = emptyList(),
    val provinces: List<MapProvince> = emptyList(),
    val mapAsset: MapAsset? = null,
    val clans: List<GameClan> = emptyList(),
    val relations: List<ClanRelation> = emptyList(),
    val presentation: PresentationSpec = PresentationSpec.origens(),
    val livocia: LivociaSessionData? = null,
) {
    val isLivocia: Boolean
        get() = livocia != null || (presentation.id.contains("livocia", ignoreCase = true))
    companion object {
        fun parse(root: JSONObject): GameSession {
            val data = root.obj("data") ?: root
            val playerObj = data.obj("player") ?: JSONObject()
            val worldObj = data.obj("world") ?: JSONObject()
            val resources = data.arr("resources")?.objects().orEmpty().map { item ->
                ResourceItem(
                    id = item.str("id"),
                    label = item.str("label").ifBlank { item.str("name") },
                    value = if (item.has("value")) item.opt("value").toString() else item.str("value"),
                )
            }
            val notices = data.arr("notices")?.objects().orEmpty().map { item ->
                NoticeItem(
                    id = item.str("id"),
                    title = item.str("title"),
                    body = item.str("body").ifBlank { item.str("message") },
                    time = item.str("time").ifBlank { item.str("createdAt") },
                )
            }
            val actions = data.arr("actions")?.objects().orEmpty().map { item ->
                val fields = item.arr("fields")?.objects().orEmpty().map { field ->
                    ActionField(
                        key = field.str("key"),
                        label = field.str("label").ifBlank { field.str("key") },
                        type = field.str("type", "text").ifBlank { "text" }.lowercase(),
                        required = field.bool("required"),
                        placeholder = field.str("placeholder"),
                        options = field.arr("options")?.strings().orEmpty(),
                    )
                }
                GameAction(
                    id = item.str("id"),
                    label = item.str("label").ifBlank { item.str("name") }.ifBlank { item.str("id") },
                    sector = item.str("sector").ifBlank { item.str("category") },
                    description = item.str("description").ifBlank { item.str("detail") },
                    cost = item.str("cost"),
                    fields = fields,
                )
            }
            val mapObj = data.obj("map")
            val mapAsset = mapObj?.obj("asset")?.let { item ->
                MapAsset(
                    path = item.str("path"),
                    url = item.str("url"),
                    version = item.str("version"),
                    size = item.long("size"),
                    sha256 = item.str("sha256"),
                )
            }
            val provinces = mapObj?.arr("provinces")?.objects().orEmpty().map { item ->
                MapProvince(
                    id = item.str("id"),
                    name = item.str("name"),
                    nameAr = item.str("nameAr"),
                    region = item.str("region"),
                    clanId = item.str("clanId"),
                    clanName = item.str("clanName"),
                    clanNameAr = item.str("clanNameAr"),
                    daimyo = item.str("daimyo"),
                    crest = item.str("crest"),
                    color = item.str("color"),
                    terrain = item.str("terrain"),
                    coastal = item.bool("coastal"),
                    population = item.optInt("population", 0),
                    farms = item.optInt("farms", 0),
                    markets = item.optInt("markets", 0),
                    castle = item.optInt("castle", 0),
                    dojo = item.optInt("dojo", 0),
                    port = item.optInt("port", 0),
                    ashigaru = item.optInt("ashigaru", 0),
                    samurai = item.optInt("samurai", 0),
                    cavalry = item.optInt("cavalry", 0),
                    matchlock = item.optInt("matchlock", 0),
                    troops = item.optInt("troops", 0),
                    capital = item.bool("capital"),
                    adjacent = item.arr("adjacent")?.strings().orEmpty(),
                    x = item.double("x").toFloat(),
                    y = item.double("y").toFloat(),
                )
            }
            val clans = data.arr("clans")?.objects().orEmpty().map { item ->
                GameClan(
                    id = item.str("id"),
                    name = item.str("name"),
                    nameAr = item.str("nameAr"),
                    daimyo = item.str("daimyo"),
                    crest = item.str("crest"),
                    color = item.str("color"),
                    capitalId = item.str("capitalId"),
                    isAi = item.bool("isAi", true),
                    provinces = item.optInt("provinces", 0),
                    strength = item.optInt("strength", 0),
                    humanMembers = item.optInt("humanMembers", 0),
                )
            }
            val relations = data.obj("clan")?.arr("relations")?.objects().orEmpty().map { item ->
                ClanRelation(
                    clanId = item.str("clanId"),
                    name = item.str("name"),
                    status = item.str("status", "peace"),
                    relation = item.optInt("relation", 0),
                    truceUntilTurn = item.optInt("truceUntilTurn", 0),
                )
            }
            return GameSession(
                player = SessionPlayer(
                    id = playerObj.str("id"),
                    name = playerObj.str("name").ifBlank { playerObj.str("displayName") },
                    role = playerObj.str("role"),
                    stateId = playerObj.str("stateId"),
                    stateName = playerObj.str("stateName").ifBlank { playerObj.str("country") },
                ),
                world = SessionWorld(
                    time = worldObj.str("time").ifBlank { worldObj.str("gameTime") },
                    turn = worldObj.optInt("turn", 0),
                    status = worldObj.str("status"),
                    nextTurnAt = worldObj.str("nextTurnAt"),
                    nextTurnInSeconds = worldObj.optLong("nextTurnInSeconds", -1L),
                    totalProvinces = worldObj.optInt("totalProvinces", 0),
                    aliveClans = worldObj.optInt("aliveClans", 0),
                    ratio = worldObj.optInt("ratio", 180).coerceAtLeast(1),
                ),
                resources = resources,
                notices = notices,
                actions = actions.filter { it.id.isNotBlank() },
                provinces = provinces,
                mapAsset = mapAsset,
                clans = clans,
                relations = relations,
                presentation = PresentationSpec.parse(data.obj("presentation")),
                livocia = data.obj("livocia")?.let { LivociaSessionData.parse(it) },
            )
        }
    }
}

data class ActionReceipt(
    val id: String = "",
    val actionLabel: String = "",
    val status: String = "",
    val message: String = "",
    val ok: Boolean = true,
    val atMillis: Long = System.currentTimeMillis(),
)

fun buildActionPayload(action: GameAction, values: Map<String, String>): JSONObject {
    val payload = JSONObject()
    action.fields.forEach { field ->
        val raw = values[field.key]?.trim().orEmpty()
        if (raw.isEmpty()) return@forEach
        when (field.type) {
            "number", "integer", "int" -> {
                val number = raw.toDoubleOrNull()
                if (number != null) payload.put(field.key, number) else payload.put(field.key, raw)
            }
            "boolean", "bool" -> payload.put(field.key, raw.equals("true", ignoreCase = true))
            else -> payload.put(field.key, raw)
        }
    }
    return payload
}

fun formatBytes(bytes: Long): String {
    if (bytes <= 0) return "0 B"
    val units = arrayOf("B", "KB", "MB", "GB")
    var value = bytes.toDouble()
    var unit = 0
    while (value >= 1024 && unit < units.lastIndex) {
        value /= 1024
        unit++
    }
    return if (unit == 0) "${bytes} B" else String.format(java.util.Locale.US, "%.1f %s", value, units[unit])
}

fun formatRelativeTime(iso: String): String {
    if (iso.isBlank()) return "Never checked"
    return try {
        val instant = java.time.Instant.parse(iso)
        val minutes = java.time.Duration.between(instant, java.time.Instant.now()).toMinutes()
        when {
            minutes < 1 -> "just now"
            minutes < 60 -> "$minutes min ago"
            minutes < 1440 -> "${minutes / 60} h ago"
            else -> "${minutes / 1440} d ago"
        }
    } catch (_: Exception) {
        iso
    }
}
