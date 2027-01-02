package com.malines.app.ui

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.MalinesViewModel
import com.malines.app.data.*
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.sqrt

private val LIVOCIA_SECTIONS = listOf(
    "map" to "The Map",
    "messages" to "Messages",
    "companies" to "Companies",
    "management" to "Management and Decisions",
    "statements" to "Statements",
    "army" to "The Army",
    "innovations" to "Innovations",
    "intelligence" to "Intelligence",
    "commerce" to "Commerce",
    "characters" to "Character",
)

@Composable
fun LivociaGameHost(vm: MalinesViewModel) {
    val session = vm.gameSessionState.session
    val liv = session?.livocia
    if (vm.gameSessionState.loading && session == null) {
        Box(Modifier.fillMaxSize().background(MlnColors.BgDeep), contentAlignment = Alignment.Center) {
            LoadingState("Connecting to the world of 1900…")
        }
        return
    }
    if (session == null || liv == null) {
        Box(Modifier.fillMaxSize().background(MlnColors.BgDeep), contentAlignment = Alignment.Center) {
            EmptyState(
                icon = androidx.compose.material.icons.Icons.Rounded.Settings,
                title = "Session unavailable",
                body = vm.gameSessionState.error ?: "The server session could not be loaded.",
                actionLabel = "Return to main menu",
                onAction = { vm.leaveGame() },
            )
        }
        return
    }
    if (liv.needsCountry) {
        LivociaCountrySelection(vm)
        return
    }
    LivociaGame(vm, session, liv)
}

/* ===================== Main game shell ===================== */

@Composable
private fun LivociaGame(vm: MalinesViewModel, session: GameSession, liv: LivociaSessionData) {
    val context = LocalContext.current
    var section by remember { mutableStateOf("map") }
    var cardProvinceId by remember { mutableStateOf<String?>(null) }
    var cardData by remember { mutableStateOf<JSONObject?>(null) }
    var cardLoading by remember { mutableStateOf(false) }
    var battleId by remember { mutableStateOf<String?>(null) }
    var showSettings by remember { mutableStateOf(false) }
    var attackProvinceId by remember { mutableStateOf<String?>(null) }
    var messageTarget by remember { mutableStateOf("") }
    var espionageTarget by remember { mutableStateOf("") }
    var tick by remember { mutableIntStateOf(0) }
    var clock by remember { mutableStateOf(System.currentTimeMillis()) }
    var battery by remember { mutableIntStateOf(-1) }
    var networkLabel by remember { mutableStateOf("Online") }
    val map = rememberPackMap(vm)

    LaunchedEffect(Unit) {
        while (true) {
            delay(15_000)
            clock = System.currentTimeMillis()
            battery = readBattery(context)
            networkLabel = readNetwork(context)
        }
    }
    LaunchedEffect(Unit) {
        while (true) {
            delay(40_000)
            vm.refreshLivociaSession()
            tick++
        }
    }
    battery = remember { readBattery(context) }
    networkLabel = readNetwork(context)

    val gameDate = session.world.time.take(10).ifBlank { "1900-01-01" }
    val country = liv.country

    Box(Modifier.fillMaxSize().background(Color(0xFF07141F))) {
        /* Map layer */
        Box(Modifier.fillMaxSize().padding(top = 46.dp, bottom = 54.dp)) {
            if (map != null) {
                LivociaWorldCanvas(
                    map = map,
                    myCapital = country?.capitalCoord,
                    highlightProvinceId = cardProvinceId,
                    modifier = Modifier.fillMaxSize(),
                    onProvinceTap = { id ->
                        cardProvinceId = id
                        cardLoading = true
                        cardData = null
                        vm.livociaGet("province/$id") { data -> cardData = data; cardLoading = false }
                    },
                )
            } else {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    LoadingState("Loading the 1900 map from the server pack…")
                }
            }
        }

        /* HUD top bar */
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(46.dp)
                .background(Brush.horizontalGradient(listOf(Color(0xF2071420), Color(0xE6122436), Color(0xF2071420))))
                .border(1.dp, MlnColors.Gold.copy(alpha = 0.25f))
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            RoundIconButton(
                icon = Icons.Rounded.Settings,
                contentDescription = "Settings",
                onClick = { showSettings = true },
                size = 32.dp,
            )
            RoundIconButton(
                icon = if (vm.audioEnabled) Icons.Rounded.VolumeUp else Icons.Rounded.VolumeOff,
                contentDescription = "Sound",
                onClick = { vm.toggleMusic() },
                size = 32.dp,
            )
            HudPill("${country?.flag ?: ""} ${country?.name ?: "—"}")
            HudPill("${liv.onlinePlayers}/${liv.maxPlayers} players")
            HudPill("Battery ${if (battery >= 0) "$battery%" else "—"}")
            HudPill("Net: $networkLabel")
            Spacer(Modifier.weight(1f))
            if (liv.activeBattles.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(7.dp))
                        .background(MlnColors.Red.copy(alpha = 0.85f))
                        .clickable { battleId = liv.activeBattles.first().id }
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("● LIVE BATTLE", color = Color.White, fontFamily = CapsFont, fontSize = 8.sp, fontWeight = FontWeight.Bold)
                }
            }
            Text(
                text = gameDate,
                color = MlnColors.GoldHi,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 10.sp,
                letterSpacing = 0.8.sp,
            )
            val liveClock = remember(clock, session.world.ratio) { formatGameClock(gameDate, session.world.ratio) }
            Text(liveClock, color = MlnColors.InkSoft, fontFamily = QuoteFont, fontSize = 10.5.sp)
        }

        /* Bottom navigation */
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .height(54.dp)
                .background(Brush.horizontalGradient(listOf(Color(0xF2071420), Color(0xEE132738), Color(0xF2071420))))
                .border(1.dp, MlnColors.Gold.copy(alpha = 0.3f))
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            LIVOCIA_SECTIONS.forEach { (id, label) ->
                val active = section == id
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (active) MlnColors.Gold.copy(alpha = 0.85f) else MlnColors.Panel.copy(alpha = 0.7f))
                        .border(1.dp, if (active) MlnColors.GoldHi else MlnColors.Line, RoundedCornerShape(8.dp))
                        .clickable { section = id }
                        .padding(horizontal = 9.dp, vertical = 6.dp),
                ) {
                    Text(
                        text = label,
                        color = if (active) MlnColors.OnAccent else MlnColors.Ink,
                        fontFamily = CapsFont,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        fontSize = 8.5.sp,
                        letterSpacing = 0.4.sp,
                        maxLines = 1,
                    )
                }
            }
        }

        /* Province card */
        val showCard = cardProvinceId != null && section == "map"
        if (showCard) {
            ProvinceCard(
                vm = vm,
                provinceId = cardProvinceId.orEmpty(),
                data = cardData,
                loading = cardLoading,
                onDismiss = { cardProvinceId = null; cardData = null },
                onMessage = { target ->
                    messageTarget = target
                    cardProvinceId = null
                    section = "messages"
                },
                onEspionage = { target ->
                    espionageTarget = target
                    cardProvinceId = null
                    section = "intelligence"
                },
                onAttack = { id ->
                    cardProvinceId = null
                    attackProvinceId = id
                },
                onRefresh = {
                    vm.livociaGet("province/${cardProvinceId.orEmpty()}") { data -> cardData = data; cardLoading = false }
                },
            )
        }

        /* Section overlay */
        if (section != "map") {
            LivociaSectionOverlay(
                vm = vm,
                section = section,
                session = session,
                liv = liv,
                messageTarget = messageTarget,
                espionageTarget = espionageTarget,
                tick = tick,
                onClose = { section = "map" },
                onWatchBattle = { id -> battleId = id },
                onAttackProvince = { id -> attackProvinceId = id },
            )
        }

        if (showSettings) {
            LivociaModal(onDismiss = { showSettings = false }) {
                LivociaSettingsContent(vm, onClose = { showSettings = false })
            }
        }
        attackProvinceId?.let { pid ->
            LivociaAttackDialog(
                vm = vm,
                provinceId = pid,
                onDismiss = { attackProvinceId = null },
            )
        }
        battleId?.let { bid ->
            LivociaBattleDialog(
                vm = vm,
                battleId = bid,
                onDismiss = { battleId = null },
            )
        }
        /* keep unused state referenced */
        if (clock < 0) Text("$tick", color = Color.Transparent)
    }
}

@Composable
private fun HudPill(text: String) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(MlnColors.Panel.copy(alpha = 0.72f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(6.dp))
            .padding(horizontal = 7.dp, vertical = 3.dp),
    ) {
        Text(text, color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 8.5.sp, maxLines = 1)
    }
}

private fun readBattery(context: Context): Int = runCatching {
    val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
    bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1
}.getOrDefault(-1)

private fun readNetwork(context: Context): String = runCatching {
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
    val net = cm?.activeNetwork ?: return "Offline"
    val caps = cm.getNetworkCapabilities(net) ?: return "Offline"
    when {
        caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) &&
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi good"
        caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) -> "Mobile good"
        caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) -> "Weak"
        else -> "Offline"
    }
}.getOrDefault("Unknown")

private fun formatGameClock(gameDate: String, ratio: Int): String {
    val day = gameDate.takeLast(2).toIntOrNull() ?: 1
    val minutesIntoDay = ((day * 1440) % 1440) / 1
    return "· Day $day · 6 mo/real day"
}

/* ===================== Settings ===================== */

@Composable
private fun LivociaSettingsContent(vm: MalinesViewModel, onClose: () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Kicker("Settings", color = MlnColors.Gold, fontSize = 9.sp)
        Text("OPTIONS", color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        SettingsToggleRow("Sound", vm.soundOn) { vm.toggleSound() }
        SettingsToggleRow("Music", vm.musicOn) { vm.toggleMusic() }
        Text("LANGUAGE", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
            listOf("English", "العربية", "日本語", "Русский", "Français").forEach { lang ->
                Chip(lang, vm.language == lang) { vm.changeLanguage(lang) }
            }
        }
        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.align(Alignment.End)) {
            GhostButton("Close", onClick = onClose, height = 38.dp)
            PrimaryButton("Return to main menu", onClick = {
                onClose()
                vm.leaveGame()
            }, height = 38.dp)
        }
    }
}

@Composable
private fun SettingsToggleRow(label: String, value: Boolean, onToggle: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
            .clickable { onToggle() }
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 12.sp, modifier = Modifier.weight(1f))
        Text(if (value) "ON" else "OFF", color = if (value) MlnColors.Green else MlnColors.InkDim, fontFamily = CapsFont, fontSize = 11.sp)
    }
}

/* ===================== World map ===================== */

@Composable
private fun LivociaWorldCanvas(
    map: LivociaWorldMap,
    myCapital: List<Double>?,
    highlightProvinceId: String?,
    onProvinceTap: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var scale by remember { mutableStateOf(2.1f) }
    var pan by remember { mutableStateOf(Offset.Zero) }
    var viewport by remember { mutableStateOf(IntSize.Zero) }
    val minScale = 1.35f
    val maxScale = 5.5f

    // Initial center on player capital when possible.
    var centeredUsually by remember { mutableStateOf(false) }
    LaunchedEffect(viewport, myCapital?.getOrNull(0), myCapital?.getOrNull(1)) {
        if (!centeredUsually && viewport.width > 0 && viewport.height > 0 &&
            myCapital != null && myCapital.size >= 2
        ) {
            val nx = ((myCapital[0] + 180.0) / 360.0).toFloat()
            val ny = ((90.0 - myCapital[1]) / 180.0).toFloat()
            pan = Offset(
                -(nx - 0.5f) * viewport.width * scale,
                -(ny - 0.5f) * viewport.height * scale,
            )
            centeredUsually = true
        }
    }

    fun clampPan(value: Offset, s: Float, size: IntSize): Offset {
        val maxX = ((s - 1f) * size.width / 2f).coerceAtLeast(0f)
        val maxY = ((s - 1f) * size.height / 2f).coerceAtLeast(0f)
        return Offset(value.x.coerceIn(-maxX, maxX), value.y.coerceIn(-maxY, maxY))
    }

    val scaleState = remember { mutableStateOf(scale) }
    val panState = remember { mutableStateOf(pan) }
    scaleState.value = scale
    panState.value = pan

    Box(modifier = modifier.clip(RoundedCornerShape(0.dp))) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .onSizeChanged { viewport = it }
                .pointerInput(Unit) {
                    detectTransformGestures { centroid, panChange, zoomChange, _ ->
                        val old = scaleState.value
                        val newScale = (old * zoomChange).coerceIn(minScale, maxScale)
                        val currentPan = panState.value
                        // Zoom around centroid.
                        val ratio = newScale / old
                        val adjusted = Offset(
                            (currentPan.x - centroid.x) * ratio + centroid.x + panChange.x,
                            (currentPan.y - centroid.y) * ratio + centroid.y + panChange.y,
                        )
                        scaleState.value = newScale
                        val clamped = clampPan(adjusted, newScale, viewport)
                        panState.value = clamped
                        scale = newScale
                        pan = clamped
                    }
                }
                .pointerInput(map.provinces.size) {
                    detectTapGestures { tap ->
                        val s = scaleState.value
                        val p = panState.value
                        val w = size.width.toFloat().coerceAtLeast(1f)
                        val h = size.height.toFloat().coerceAtLeast(1f)
                        val nx = ((tap.x - w / 2f - p.x) / (w * s)) + 0.5f
                        val ny = ((tap.y - h / 2f - p.y) / (h * s)) + 0.5f
                        val lon = nx * 360f - 180f
                        val lat = 90f - ny * 180f
                        val degPerPxX = 360f / (w * s)
                        val degPerPxY = 180f / (h * s)
                        var best: String? = null
                        var bestDist = Float.MAX_VALUE
                        map.provinces.forEach { prov ->
                            if (prov.isSea) return@forEach
                            var dLon = prov.lon - lon
                            if (dLon > 180f) dLon -= 360f
                            if (dLon < -180f) dLon += 360f
                            val dxPx = dLon / degPerPxX
                            val dyPx = (prov.lat - lat) / degPerPxY
                            val d = dxPx * dxPx + dyPx * dyPx
                            if (d < bestDist) {
                                bestDist = d
                                best = prov.id
                            }
                        }
                        if (best != null && bestDist <= 16f * 16f) onProvinceTap(best!!)
                    }
                },
        ) {
            val w = size.width
            val h = size.height
            val s = scale
            val p = pan
            drawRect(Color(0xFF0A1B2B))
            // subtle ocean gradient bands
            drawRect(
                brush = Brush.verticalGradient(listOf(Color(0xFF0C2134), Color(0xFF07131F))),
                size = Size(w, h),
            )
            // graticule
            for (lon in -180..180 step 30) {
                val x = ((lon + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                drawLine(Color(0x14FFFFFF), Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
            }
            for (lat in -60..60 step 30) {
                val y = ((90f - lat) / 180f - 0.5f) * h * s + h / 2f + p.y
                drawLine(Color(0x14FFFFFF), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
            }
            val radius = (2.4f * (s / 2.1f)).coerceIn(1.6f, 5f)
            map.provinces.forEach { prov ->
                if (prov.isSea) return@forEach
                val x = ((prov.lon + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                val y = ((90f - prov.lat) / 180f - 0.5f) * h * s + h / 2f + p.y
                if (x < -8f || x > w + 8f || y < -8f || y > h + 8f) return@forEach
                val ownerColor = map.ownerColor(prov.ownerId)
                val base = parseHexColor(ownerColor, Color(0xFF3D5A73))
                val col = if (prov.ownerId.isBlank()) Color(0xFF2A3F52) else base.copy(alpha = 0.92f)
                drawCircle(col, radius = radius, center = Offset(x, y))
                if (prov.id == highlightProvinceId) {
                    drawCircle(Color.White, radius = radius + 4f, center = Offset(x, y), style = Stroke(2f))
                }
                // Port icons on coastal land provinces
                if (prov.coastal) {
                    val anchor = Offset(x - radius * 0.2f, y - radius * 1.5f)
                    drawLine(Color(0xFFF2D48A), Offset(anchor.x, anchor.y), Offset(anchor.x, anchor.y + radius * 1.2f), strokeWidth = 1.4f)
                    drawLine(Color(0xFFF2D48A), Offset(anchor.x - radius * 0.6f, anchor.y + radius * 0.35f), Offset(anchor.x + radius * 0.6f, anchor.y + radius * 0.35f), strokeWidth = 1.4f)
                }
            }
            // capital star
            if (myCapital != null && myCapital.size >= 2) {
                val x = ((myCapital[0].toFloat() + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                val y = ((90f - myCapital[1].toFloat()) / 180f - 0.5f) * h * s + h / 2f + p.y
                drawCircle(Color.White, radius = 6f, center = Offset(x, y))
                drawCircle(MlnColors.GoldHi, radius = 3.5f, center = Offset(x, y))
            }
        }
        // Map controls hint + zoom buttons
        Column(
            modifier = Modifier.align(Alignment.CenterEnd).padding(end = 10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            MapZoomButton("+") {
                val ns = (scale * 1.25f).coerceAtMost(maxScale)
                scale = ns
                pan = clampPan(pan, ns, viewport)
            }
            MapZoomButton("−") {
                val ns = (scale / 1.25f).coerceAtLeast(minScale)
                scale = ns
                pan = clampPan(pan, ns, viewport)
            }
        }
        Text(
            text = "Drag to pan · pinch to zoom · tap a province",
            color = MlnColors.InkSoft.copy(alpha = 0.8f),
            fontSize = 10.sp,
            modifier = Modifier.align(Alignment.BottomStart).padding(10.dp),
        )
    }
}

@Composable
private fun MapZoomButton(label: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(CircleShape)
            .background(MlnColors.Panel.copy(alpha = 0.85f))
            .border(1.dp, MlnColors.Gold.copy(alpha = 0.55f), CircleShape)
            .clickable { onClick() },
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = MlnColors.GoldHi, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    }
}

/* ===================== Province card ===================== */

@Composable
private fun ProvinceCard(
    vm: MalinesViewModel,
    provinceId: String,
    data: JSONObject?,
    loading: Boolean,
    onDismiss: () -> Unit,
    onMessage: (String) -> Unit,
    onEspionage: (String) -> Unit,
    onAttack: (String) -> Unit,
    onRefresh: () -> Unit,
) {
    val card = data?.obj("province")
    val owner = data?.obj("owner")
    val relation = data?.obj("relation")
    val ownerId = owner?.str("id").orEmpty()
    val isSelf = owner?.bool("isSelf") == true
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(top = 52.dp, bottom = 60.dp),
        contentAlignment = Alignment.CenterEnd,
    ) {
        GlassPanel(
            modifier = Modifier.width(340.dp).padding(end = 10.dp).heightIn(max = 540.dp),
            corner = 16.dp,
            borderColor = MlnColors.Gold.copy(alpha = 0.45f),
        ) {
            Column(Modifier.padding(14.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = if (loading) "Loading…" else (card?.str("nameAr").orEmpty().ifBlank { card?.str("name").orEmpty().ifBlank { provinceId } }),
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp,
                        modifier = Modifier.weight(1f),
                    )
                    GhostButton("Close", onClick = onDismiss, height = 30.dp, fontSize = 8.5.sp)
                }
                if (loading) {
                    LoadingState("Opening the province dossier…")
                } else if (card != null) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(owner?.str("flag").orEmpty().ifBlank { "🏳" }, fontSize = 26.sp)
                        Column(Modifier.weight(1f)) {
                            Text(owner?.str("name").orEmpty(), color = MlnColors.Gold, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            if (owner?.str("nameAr").orEmpty().isNotBlank()) {
                                Text(owner?.str("nameAr").orEmpty(), color = MlnColors.InkSoft, fontFamily = QuoteFont, fontSize = 12.sp)
                            }
                            Text("Ruler: ${owner?.str("rulerName").orEmpty().ifBlank { "—" }}", color = MlnColors.InkDim, fontSize = 10.5.sp)
                        }
                    }
                    InfoLine("Province", card.str("nameAr").ifBlank { card.str("name") })
                    InfoLine("Terrain", "${card.str("terrain")} · ${card.str("climate")}")
                    InfoLine("Population", card.optInt("population", 0).toString())
                    InfoLine("Distance", "${data.optInt("distanceKm", 0)} km from your capital")
                    InfoLine("Relation", "${relation?.str("status").orEmpty().ifBlank { "peace" }} · ${relation?.optInt("relation", 0)}")
                    if (!isSelf && ownerId.isNotBlank()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                            GhostButton("Message", onClick = { onMessage(ownerId) }, height = 32.dp, fontSize = 8.5.sp)
                            GhostButton("Espionage", onClick = { onEspionage(ownerId) }, height = 32.dp, fontSize = 8.5.sp)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                            GhostButton("Alliance", onClick = {
                                vm.livociaPost("diplomacy/propose", JSONObject().put("targetCountryId", ownerId).put("kind", "alliance")) { _ -> onRefresh() }
                            }, height = 32.dp, fontSize = 8.5.sp)
                            GhostButton("Treaty", onClick = {
                                vm.livociaPost("diplomacy/propose", JSONObject().put("targetCountryId", ownerId).put("kind", "treaty")) { _ -> onRefresh() }
                            }, height = 32.dp, fontSize = 8.5.sp)
                            GhostButton("Declare War", onClick = {
                                vm.livociaPost("diplomacy/propose", JSONObject().put("targetCountryId", ownerId).put("kind", "war").put("announced", true)) { _ -> onRefresh() }
                            }, height = 32.dp, fontSize = 8.5.sp)
                        }
                        PrimaryButton(
                            text = "Plan Attack",
                            onClick = { onAttack(card.str("id").ifBlank { provinceId }) },
                            height = 36.dp,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    } else {
                        BodyText("This is your own territory.", color = MlnColors.InkSoft, fontSize = 12.sp)
                    }
                } else {
                    BodyText("Could not load this province.", color = MlnColors.Red, fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
private fun InfoLine(label: String, value: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(label.uppercase(), color = MlnColors.InkDim, fontFamily = CapsFont, fontSize = 8.sp, letterSpacing = 0.8.sp, modifier = Modifier.width(86.dp))
        Text(value, color = MlnColors.Ink, fontFamily = QuoteFont, fontSize = 12.5.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

/* ===================== Section overlay dispatch ===================== */

@Composable
private fun LivociaSectionOverlay(
    vm: MalinesViewModel,
    section: String,
    session: GameSession,
    liv: LivociaSessionData,
    messageTarget: String,
    espionageTarget: String,
    tick: Int,
    onClose: () -> Unit,
    onWatchBattle: (String) -> Unit,
    onAttackProvince: (String) -> Unit,
) {
    val title = LIVOCIA_SECTIONS.firstOrNull { it.first == section }?.second ?: section
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xC4050F18))
            .padding(top = 52.dp, bottom = 60.dp, start = 14.dp, end = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        GlassPanel(
            modifier = Modifier.fillMaxSize(),
            corner = 16.dp,
            borderColor = MlnColors.Gold.copy(alpha = 0.35f),
        ) {
            Column(Modifier.fillMaxSize().padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(title.uppercase(), color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.Bold, fontSize = 19.sp, letterSpacing = 1.2.sp, modifier = Modifier.weight(1f))
                    GhostButton("Close", onClick = onClose, height = 32.dp, fontSize = 9.sp)
                }
                Spacer(Modifier.height(8.dp))
                Box(Modifier.fillMaxSize()) {
                    when (section) {
                        "messages" -> MessagesSection(vm, liv, messageTarget)
                        "companies" -> CompaniesSection(vm)
                        "management" -> ManagementSection(vm)
                        "statements" -> StatementsSection(vm, liv, session, onWatchBattle)
                        "army" -> ArmySection(vm, onWatchBattle, onAttackProvince)
                        "innovations" -> InnovationsSection(vm)
                        "intelligence" -> IntelligenceSection(vm, liv, espionageTarget)
                        "commerce" -> CommerceSection(vm, liv)
                        "characters" -> CharactersSection(vm)
                    }
                }
            }
        }
    }
}

/* ===================== Shared section helpers ===================== */

@Composable
private fun Chip(label: String, selected: Boolean, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(if (selected) MlnColors.Gold.copy(alpha = 0.85f) else MlnColors.PanelSoft.copy(alpha = 0.55f))
            .border(1.dp, if (selected) MlnColors.GoldHi else MlnColors.LineSoft, RoundedCornerShape(8.dp))
            .clickable { onClick() }
            .padding(horizontal = 9.dp, vertical = 5.dp),
    ) {
        Text(label, color = if (selected) MlnColors.OnAccent else MlnColors.Ink, fontFamily = CapsFont, fontSize = 9.sp, maxLines = 1)
    }
}

@Composable
private fun LabeledField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    MlnTextField(value = value, onValueChange = onChange, label = label, modifier = modifier)
}

@Composable
private fun ChatPanel(
    messages: List<JSONObject>,
    pending: JSONObject?,
    onSend: (String) -> Unit,
    onConfirm: () -> Unit,
    placeholder: String,
    confirmLabel: String = "Confirm",
    extra: @Composable (() -> Unit)? = null,
) {
    var input by remember { mutableStateOf("") }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 170.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(MlnColors.BgDeep.copy(alpha = 0.6f))
                .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
                .verticalScroll(rememberScrollState())
                .padding(8.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            if (messages.isEmpty()) {
                Text("Describe what you want; the AI assistant will draft a proposal for your confirmation.", color = MlnColors.InkDim, fontFamily = QuoteFont, fontSize = 12.sp)
            }
            messages.forEach { msg ->
                val mine = msg.str("role") == "user"
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (mine) MlnColors.Gold.copy(alpha = 0.14f) else MlnColors.PanelSoft.copy(alpha = 0.55f))
                        .padding(horizontal = 8.dp, vertical = 5.dp),
                ) {
                    Text(if (mine) "YOU" else "AI", color = if (mine) MlnColors.GoldHi else MlnColors.Blue, fontFamily = CapsFont, fontSize = 7.5.sp)
                    Text(msg.str("content"), color = MlnColors.Ink, fontFamily = QuoteFont, fontSize = 12.sp)
                }
            }
        }
        if (pending != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(MlnColors.Green.copy(alpha = 0.12f))
                    .border(1.dp, MlnColors.Green.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp),
            ) {
                Text("AWAITING CONFIRMATION", color = MlnColors.Green, fontFamily = CapsFont, fontSize = 8.sp, letterSpacing = 0.8.sp)
                val keys = pending.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    if (key == "effects" || key == "tactics" || key == "validation" || key == "units" || key == "logistics") continue
                    val value = pending.opt(key)?.toString().orEmpty()
                    if (value.isNotBlank() && value != "null") {
                        Text("$key: $value", color = MlnColors.InkSoft, fontFamily = QuoteFont, fontSize = 11.sp, maxLines = 3, overflow = TextOverflow.Ellipsis)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PrimaryButton(confirmLabel, onClick = onConfirm, height = 32.dp, fontSize = 9.sp)
                }
            }
        }
        extra?.invoke()
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MlnTextField(
                value = input,
                onValueChange = { input = it },
                placeholder = placeholder,
                modifier = Modifier.weight(1f),
            )
            PrimaryButton("Send", onClick = {
                val text = input.trim()
                if (text.isNotBlank()) {
                    input = ""
                    onSend(text)
                }
            }, height = 38.dp, fontSize = 9.5.sp)
        }
    }
}

/* ===================== Messages ===================== */

@Composable
private fun MessagesSection(vm: MalinesViewModel, liv: LivociaSessionData, openTarget: String) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var selected by remember { mutableStateOf(if (openTarget.isNotBlank()) openTarget else "") }
    var thread by remember { mutableStateOf<JSONObject?>(null) }
    var draft by remember { mutableStateOf("") }
    LaunchedEffect(reload) { vm.livociaGet("messages") { data = it } }
    LaunchedEffect(selected, reload) {
        if (selected.isNotBlank()) {
            thread = null
            vm.livociaGet("messages/$selected") { thread = it }
        }
    }
    val threads = data?.arr("threads")?.objects().orEmpty()
    val npcs = data?.arr("npcLeaders")?.objects().orEmpty()

    if (selected.isNotBlank()) {
        val messages = thread?.arr("messages")?.objects().orEmpty()
        val other = threads.firstOrNull { it.str("countryId") == selected }
        Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                GhostButton("← Threads", onClick = { selected = "" }, height = 32.dp, fontSize = 9.sp)
                Spacer(Modifier.width(8.dp))
                Text("${other?.str("flag").orEmpty()} ${other?.str("name").orEmpty().ifBlank { selected }} · ${other?.str("rulerName").orEmpty()}", color = MlnColors.GoldHi, fontFamily = CapsFont, fontSize = 12.sp)
            }
            LazyColumn(Modifier.fillMaxWidth().weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(messages) { msg ->
                    val mine = msg.bool("fromMe") || msg.str("fromCountryId") == liv.country?.id
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(9.dp))
                            .background(if (mine) MlnColors.Gold.copy(alpha = 0.15f) else MlnColors.PanelSoft.copy(alpha = 0.6f))
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    ) {
                        Text(if (mine) "YOUR GOVERNMENT" else msg.str("senderType").uppercase(), color = MlnColors.InkDim, fontFamily = CapsFont, fontSize = 7.5.sp)
                        Text(msg.str("body"), color = MlnColors.Ink, fontFamily = QuoteFont, fontSize = 12.5.sp)
                    }
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MlnTextField(draft, { draft = it }, placeholder = "Write a diplomatic message…", modifier = Modifier.weight(1f))
                PrimaryButton("Send", onClick = {
                    val text = draft.trim()
                    if (text.isNotBlank()) {
                        draft = ""
                        vm.livociaPost("messages", JSONObject().put("toCountryId", selected).put("body", text)) {
                            reload++
                        }
                    }
                }, height = 38.dp, fontSize = 9.5.sp)
            }
        }
    } else {
        Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Column(Modifier.weight(1f).fillMaxHeight()) {
                Text("THREADS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                Spacer(Modifier.height(5.dp))
                LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    items(threads) { t ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(9.dp))
                                .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                                .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(9.dp))
                                .clickable { selected = t.str("countryId") }
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(t.str("flag").ifBlank { "🏳" }, fontSize = 18.sp)
                            Spacer(Modifier.width(8.dp))
                            Column(Modifier.weight(1f)) {
                                Text(t.str("name"), color = MlnColors.Ink, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                Text(t.str("lastMessage"), color = MlnColors.InkDim, fontFamily = QuoteFont, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
            }
            Column(Modifier.width(230.dp).fillMaxHeight()) {
                Text("START A THREAD", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                Spacer(Modifier.height(5.dp))
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    npcs.forEach { n ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(MlnColors.PanelSoft.copy(alpha = 0.4f))
                                .clickable { selected = n.str("countryId") }
                                .padding(horizontal = 8.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(n.str("flag"), fontSize = 14.sp)
                            Spacer(Modifier.width(6.dp))
                            Text("${n.str("name")} · ${n.str("rulerName")}", color = MlnColors.InkSoft, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }
    }
}

/* ===================== Companies ===================== */

@Composable
private fun CompaniesSection(vm: MalinesViewModel) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(reload) { vm.livociaGet("companies") { data = it } }
    val companies = data?.arr("companies")?.objects().orEmpty()
    val chat = data?.arr("chat")?.objects().orEmpty()
    val pending = data?.obj("pendingProposal")
    Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f).fillMaxHeight()) {
            Text("NATIONAL COMPANIES", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(5.dp))
            LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(companies) { c ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
                            .padding(10.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(c.str("name"), color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, modifier = Modifier.weight(1f))
                            StatusBadge(c.str("status").ifBlank { "active" }, compact = true)
                        }
                        Text("Sector: ${c.str("sector")} · Capital ${c.optInt("capital", 0)} · Budget ${c.optInt("budget", 0)} · Revenue ${c.optInt("revenue", 0)}", color = MlnColors.InkSoft, fontSize = 11.sp)
                        val desc = c.obj("details")?.str("description").orEmpty()
                        if (desc.isNotBlank()) BodyText(desc, color = MlnColors.InkDim, fontSize = 11.sp)
                    }
                }
            }
        }
        Column(Modifier.weight(1.1f).fillMaxHeight()) {
            Text("AI CHARTER OFFICE", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(5.dp))
            ChatPanel(
                messages = chat,
                pending = pending,
                onSend = { text ->
                    vm.livociaPost("companies/chat", JSONObject().put("message", text)) { data = it }
                },
                onConfirm = {
                    vm.livociaPost("companies/chat", JSONObject().put("confirm", true)) { data = it }
                },
                placeholder = "Found a company, e.g. a steel mill in Osaka…",
                confirmLabel = "Found Company",
            )
        }
    }
}

/* ===================== Management and Decisions ===================== */

@Composable
private fun ManagementSection(vm: MalinesViewModel) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(reload) { vm.livociaGet("management") { data = it } }
    val budget = data?.obj("budget")
    val economy = data?.obj("economy")
    val production = data?.obj("production")
    val assignments = data?.arr("assignments")?.objects().orEmpty()
    val chat = data?.arr("chat")?.objects().orEmpty()
    val pending = data?.obj("pendingProposal")
    Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            MiniStat("Treasury", String.format("%.0f", budget?.optDouble("treasury", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
            MiniStat("Revenue", String.format("%.0f", budget?.optDouble("revenue", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
            MiniStat("Expenses", String.format("%.0f", budget?.optDouble("expenses", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
            MiniStat("Balance", String.format("%.0f", budget?.optDouble("balance", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
            MiniStat("Food", String.format("%.0f", economy?.optDouble("food", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
            MiniStat("Industry", String.format("%.1f", economy?.optDouble("industry", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
            MiniStat("Stability", String.format("%.0f", economy?.optDouble("stability", 0.0) ?: 0.0), modifier = Modifier.weight(1f))
        }
        Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("ECONOMY & PRODUCTION", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                val resources = economy?.obj("resources")
                if (resources != null) {
                    val keys = resources.keys()
                    val rows = mutableListOf<Pair<String, String>>()
                    while (keys.hasNext()) {
                        val k = keys.next()
                        rows += k to resources.opt(k).toString()
                    }
                    rows.chunked(3).forEach { chunk ->
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                            chunk.forEach { (k, v) ->
                                MiniStat(k.replaceFirstChar { it.uppercase() }, v, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
                if (production != null) {
                    BodyText(
                        "Provinces ${production.optInt("provinces", 0)} · Population ${production.optInt("population", 0)} · Factories ${production.optInt("factories", 0)} · Farms ${production.optInt("farms", 0)} · Food/game month ${production.optInt("foodPerGameMonth", 0)} · Goods/game month ${production.optInt("goodsPerGameMonth", 0)}",
                        color = MlnColors.InkSoft,
                        fontSize = 11.sp,
                    )
                }
                Text("ASSIGNMENTS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                if (assignments.isEmpty()) {
                    BodyText("No active administrative assignments. Ask the AI cabinet to create one.", color = MlnColors.InkDim, fontSize = 11.sp)
                }
                assignments.forEach { a ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(9.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .padding(8.dp),
                    ) {
                        Text("${a.str("title")} · ${a.str("area")}", color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 11.5.sp)
                        Text("${a.str("assignee")} · ${a.str("priority")} · ${a.str("status")}", color = MlnColors.InkDim, fontSize = 10.sp)
                        if (a.str("details").isNotBlank()) BodyText(a.str("details"), color = MlnColors.InkSoft, fontSize = 10.5.sp)
                    }
                }
            }
            Column(Modifier.weight(1.15f).fillMaxHeight()) {
                Text("AI CABINET · BUDGET · ECONOMY · PRODUCTION · ASSIGNMENTS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 0.8.sp)
                Spacer(Modifier.height(5.dp))
                ChatPanel(
                    messages = chat,
                    pending = pending,
                    onSend = { text ->
                        vm.livociaPost("management/chat", JSONObject().put("message", text)) { data = it }
                    },
                    onConfirm = {
                        vm.livociaPost("management/chat", JSONObject().put("confirm", true)) { data = it }
                    },
                    placeholder = "Approve a budget, set production, assign a ministry…",
                    confirmLabel = "Approve Decision",
                )
            }
        }
    }
}

/* ===================== Statements ===================== */

@Composable
private fun StatementsSection(vm: MalinesViewModel, liv: LivociaSessionData, session: GameSession, onWatchBattle: (String) -> Unit) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var battles by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var kind by remember { mutableStateOf("statement") }
    LaunchedEffect(reload) {
        vm.livociaGet("statements") { data = it }
        vm.livociaGet("battles") { battles = it }
    }
    val statements = data?.arr("statements")?.objects().orEmpty()
    val battleList = battles?.arr("battles")?.objects().orEmpty()
    Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1.2f).fillMaxHeight()) {
            Text("WORLD STATEMENTS & BROADCASTS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(5.dp))
            LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(statements) { s ->
                    val kindStr = s.str("kind")
                    val isBattle = kindStr.startsWith("battle")
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isBattle) MlnColors.Red.copy(alpha = 0.08f) else MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .border(1.dp, if (isBattle) MlnColors.Gold.copy(alpha = 0.35f) else MlnColors.LineSoft, RoundedCornerShape(10.dp))
                            .padding(9.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("${s.str("countryFlag")} ${s.str("countryName")}", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 10.sp, modifier = Modifier.weight(1f))
                            Text(kindStr.uppercase(), color = if (isBattle) MlnColors.Red else MlnColors.InkDim, fontFamily = CapsFont, fontSize = 7.5.sp)
                        }
                        Text(s.str("title"), color = MlnColors.Ink, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp)
                        BodyText(s.str("body"), color = MlnColors.InkSoft, fontSize = 11.5.sp)
                        val battleId = s.str("battleId")
                        if (battleId.isNotBlank()) {
                            PrimaryButton(if (isBattle && kindStr == "battle") "Watch Live Broadcast" else "Open Documentary", onClick = { onWatchBattle(battleId) }, height = 30.dp, fontSize = 8.5.sp)
                        }
                    }
                }
            }
        }
        Column(Modifier.weight(0.85f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("PUBLISH A STATEMENT", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                listOf("statement" to "Statement", "war" to "War Announcement", "treaty" to "Treaty", "alliance" to "Alliance").forEach { (id, label) ->
                    Chip(label, kind == id) { kind = id }
                }
            }
            LabeledField("Title", title, { title = it })
            androidx.compose.foundation.text.BasicTextField(
                value = body,
                onValueChange = { body = it },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(74.dp)
                    .clip(RoundedCornerShape(9.dp))
                    .background(MlnColors.BgDeep.copy(alpha = 0.6f))
                    .border(1.dp, MlnColors.Line, RoundedCornerShape(9.dp))
                    .padding(8.dp),
                textStyle = androidx.compose.ui.text.TextStyle(color = MlnColors.Ink, fontSize = 12.sp),
            )
            PrimaryButton("Publish", onClick = {
                if (body.isNotBlank()) {
                    vm.livociaPost("statements", JSONObject().put("kind", kind).put("title", title).put("body", body)) {
                        title = ""
                        body = ""
                        reload++
                    }
                }
            }, height = 36.dp, fontSize = 9.5.sp, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(4.dp))
            Text("BATTLE BROADCASTS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Column(Modifier.fillMaxWidth().weight(1f).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                if (battleList.isEmpty() && liv.activeBattles.isEmpty()) {
                    BodyText("No battles have been fought yet.", color = MlnColors.InkDim, fontSize = 11.sp)
                }
                battleList.forEach { b ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .clickable { onWatchBattle(b.str("id")) }
                            .padding(7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(b.str("name"), color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${b.str("attackerFlag")} ${b.str("attackerName")} vs ${b.str("defenderFlag")} ${b.str("defenderName")} · ${b.str("status")} · cycle ${b.optInt("cycle", 0)}/${b.optInt("maxCycles", 6)}", color = MlnColors.InkDim, fontSize = 9.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Text(if (b.str("status") == "active") "LIVE" else "REPLAY", color = if (b.str("status") == "active") MlnColors.Red else MlnColors.Gold, fontFamily = CapsFont, fontSize = 8.sp)
                    }
                }
            }
        }
    }
}

/* ===================== Army & attacks ===================== */

@Composable
private fun ArmySection(vm: MalinesViewModel, onWatchBattle: (String) -> Unit, onAttackProvince: (String) -> Unit) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var attacks by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var unitName by remember { mutableStateOf("") }
    var unitStrength by remember { mutableStateOf("2000") }
    var unitKind by remember { mutableStateOf("infantry") }
    var weaponName by remember { mutableStateOf("") }
    var weaponCategory by remember { mutableStateOf("rifle") }
    var weaponQty by remember { mutableStateOf("1000") }
    var attackingId by remember { mutableStateOf("") }
    var attackMessage by remember { mutableStateOf("") }
    var planData by remember { mutableStateOf<JSONObject?>(null) }
    var defenseAttack by remember { mutableStateOf<JSONObject?>(null) }
    var defenseStance by remember { mutableStateOf("hold") }
    var defenseNote by remember { mutableStateOf("") }
    LaunchedEffect(reload) {
        vm.livociaGet("army") { data = it }
        vm.livociaGet("attacks") { attacks = it }
    }
    val units = data?.arr("units")?.objects().orEmpty()
    val weapons = data?.arr("weapons")?.objects().orEmpty()
    val provinces = data?.arr("provinces")?.objects().orEmpty()
    val summary = data?.obj("summary")
    val attackList = attacks?.arr("attacks")?.objects().orEmpty()

    Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(11.dp)) {
        Column(Modifier.weight(1f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("ARMY · ${summary?.optInt("units", units.size) ?: units.size} units · ${summary?.optInt("totalStrength", 0) ?: 0} men", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            LazyColumn(Modifier.fillMaxWidth().heightIn(max = 190.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                items(units) { u ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(9.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(9.dp))
                            .padding(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(u.str("name"), color = MlnColors.Ink, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 11.5.sp)
                            Text("${u.str("kind")} · ${u.optInt("strength", 0)} men · morale ${u.optDouble("morale", 0.0).toInt()} · supply ${u.optDouble("supply", 0.0).toInt()} · ${u.str("provinceName")}", color = MlnColors.InkDim, fontSize = 9.5.sp)
                            if (u.str("weaponType").isNotBlank()) Text("Weapon: ${u.str("weaponType")}", color = MlnColors.Gold, fontSize = 9.sp)
                        }
                        GhostButton("Disband", onClick = {
                            vm.livociaPost("army/units", JSONObject().put("action", "delete").put("unitId", u.str("id"))) { res ->
                                if (res != null) data = res
                                reload++
                            }
                        }, height = 28.dp, fontSize = 8.sp)
                    }
                }
            }
            Text("RAISE A UNIT", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                LabeledField("Unit name", unitName, { unitName = it }, modifier = Modifier.weight(1f))
                LabeledField("Strength", unitStrength, { unitStrength = it.filter { c -> c.isDigit() } }, modifier = Modifier.width(90.dp))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("infantry", "cavalry", "artillery", "navy").forEach { k ->
                    Chip(k, unitKind == k) { unitKind = k }
                }
                Spacer(Modifier.weight(1f))
                PrimaryButton("Form Unit", onClick = {
                    if (unitName.isNotBlank()) {
                        val body = JSONObject()
                            .put("action", "create")
                            .put("name", unitName.trim())
                            .put("kind", unitKind)
                            .put("strength", unitStrength.toIntOrNull() ?: 2000)
                        if (provinces.isNotEmpty()) body.put("provinceId", provinces.first().str("id"))
                        vm.livociaPost("army/units", body) { res ->
                            if (res != null) data = res
                            unitName = ""
                            reload++
                        }
                    }
                }, height = 32.dp, fontSize = 8.5.sp)
            }
            Text("WEAPONS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            weapons.forEach { w ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(MlnColors.PanelSoft.copy(alpha = 0.4f))
                        .padding(horizontal = 8.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("${w.str("name")} · ${w.str("category")} · ×${w.optInt("quantity", 0)} · quality ${w.optInt("quality", 0)}", color = MlnColors.InkSoft, fontSize = 10.sp, modifier = Modifier.weight(1f))
                    Text("Remove", color = MlnColors.Red, fontSize = 9.sp, modifier = Modifier.clickable {
                        vm.livociaPost("army/weapons", JSONObject().put("action", "delete").put("weaponId", w.str("id"))) { res ->
                            if (res != null) data = res
                            reload++
                        }
                    })
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                LabeledField("Weapon name", weaponName, { weaponName = it }, modifier = Modifier.weight(1f))
                LabeledField("Qty", weaponQty, { weaponQty = it.filter { c -> c.isDigit() } }, modifier = Modifier.width(74.dp))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                listOf("rifle", "artillery", "naval", "other").forEach { c ->
                    Chip(c, weaponCategory == c) { weaponCategory = c }
                }
                Spacer(Modifier.weight(1f))
                PrimaryButton("Add Weapon", onClick = {
                    if (weaponName.isNotBlank()) {
                        vm.livociaPost("army/weapons", JSONObject()
                            .put("action", "create")
                            .put("name", weaponName.trim())
                            .put("category", weaponCategory)
                            .put("quantity", weaponQty.toIntOrNull() ?: 1000)
                            .put("quality", 55)) { res ->
                            if (res != null) data = res
                            weaponName = ""
                            reload++
                        }
                    }
                }, height = 32.dp, fontSize = 8.5.sp)
            }
        }

        Column(Modifier.weight(0.95f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("ATTACKS & DEFENSE", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            if (attackList.isEmpty()) {
                BodyText("No attacks or approaches in progress. Tap a foreign province on the map to plan one.", color = MlnColors.InkDim, fontSize = 11.sp)
            }
            attackList.forEach { a ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                        .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
                        .padding(8.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    Text("${a.str("targetProvinceName")} · ${a.str("status")} · ${a.str("role")}", color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 11.5.sp)
                    Text("${a.str("attackerName")} → ${a.str("defenderName")} · ${if (a.bool("announced")) "announced" else "surprise"}", color = MlnColors.InkSoft, fontSize = 10.5.sp)
                    if (a.str("role") == "defender" && a.str("status") == "approaching" && !a.bool("defenseSubmitted")) {
                        PrimaryButton("Submit Defense Plan", onClick = { defenseAttack = a }, height = 30.dp, fontSize = 8.5.sp)
                    }
                }
            }
            if (attackingId.isNotBlank()) {
                Text("ATTACK PLANNING · PRESELECTED TARGET", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                var pending = planData?.obj("pendingProposal")
                ChatPanel(
                    messages = planData?.arr("chat")?.objects().orEmpty(),
                    pending = pending,
                    onSend = { text ->
                        vm.livociaPost("attacks/plan", JSONObject().put("targetProvinceId", attackingId).put("message", text)) {
                            planData = it
                            reload++
                        }
                    },
                    onConfirm = {
                        vm.livociaPost("attacks/plan", JSONObject().put("targetProvinceId", attackingId).put("confirm", true)) {
                            planData = it
                            attackingId = ""
                            reload++
                        }
                    },
                    placeholder = "Describe your attack plan…",
                    confirmLabel = "Confirm Attack",
                )
                GhostButton("Cancel target", onClick = { attackingId = "" }, height = 28.dp, fontSize = 8.sp)
            }
            if (defenseAttack != null) {
                Text("DEFENSE PLAN · ${defenseAttack?.str("targetProvinceName")}", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                LabeledField("Stance", defenseStance, { defenseStance = it })
                LabeledField("Orders / note", defenseNote, { defenseNote = it })
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    GhostButton("Cancel", onClick = { defenseAttack = null }, height = 32.dp, fontSize = 8.5.sp)
                    PrimaryButton("Submit Defense", onClick = {
                        val id = defenseAttack?.str("id").orEmpty()
                        vm.livociaPost("attacks/$id/defense", JSONObject()
                            .put("stance", defenseStance.ifBlank { "hold" })
                            .put("objective", "Defend ${defenseAttack?.str("targetProvinceName")}")
                            .put("dugIn", true)
                            .put("note", defenseNote)) {
                            defenseAttack = null
                            reload++
                        }
                    }, height = 32.dp, fontSize = 8.5.sp)
                }
            }
            Spacer(Modifier.height(4.dp))
            Text("BATTLE RECORDS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            BodyText("Open Statements to watch live battle broadcasts or replay documentaries.", color = MlnColors.InkDim, fontSize = 11.sp)
            if (attackingId.isBlank() && attacks != null) {
                // keep onAttackProvince reachable for map-driven flow hint; no-op reference
            }
        }
    }
    if (false) onAttackProvince("")
}

/* ===================== Innovations ===================== */

@Composable
private fun InnovationsSection(vm: MalinesViewModel) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(reload) { vm.livociaGet("innovations") { data = it } }
    val projects = data?.arr("projects")?.objects().orEmpty()
    Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f).fillMaxHeight()) {
            Text("RESEARCH & DEVELOPMENT", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(5.dp))
            LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(projects) { p ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
                            .padding(9.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(p.str("name"), color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, modifier = Modifier.weight(1f))
                            StatusBadge(p.str("status").ifBlank { "pending" }, compact = true)
                        }
                        BodyText(p.str("description"), color = MlnColors.InkSoft, fontSize = 11.sp)
                        Text("Duration ${p.optInt("durationGameDays", 0)} game days · completes ${p.str("completesGameAt").take(10)}", color = MlnColors.InkDim, fontSize = 10.sp)
                        val result = p.obj("result")
                        if (result != null) {
                            BodyText("Result: ${result.toString()}", color = MlnColors.Green, fontSize = 10.sp)
                        }
                    }
                }
            }
        }
        Column(Modifier.weight(1.1f).fillMaxHeight()) {
            Text("AI FEASIBILITY · APPROVAL · BUDGET · TIME", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(5.dp))
            ChatPanel(
                messages = data?.arr("chat")?.objects().orEmpty(),
                pending = data?.obj("pendingProposal"),
                onSend = { text ->
                    vm.livociaPost("innovations/chat", JSONObject().put("message", text)) { res ->
                        data = res
                        reload++
                    }
                },
                onConfirm = {
                    vm.livociaPost("innovations/chat", JSONObject().put("confirm", true)) { res ->
                        data = res
                        reload++
                    }
                },
                placeholder = "Propose a weapon or innovation for 1900…",
                confirmLabel = "Approve & Fund",
            )
        }
    }
}

/* ===================== Intelligence ===================== */

@Composable
private fun IntelligenceSection(vm: MalinesViewModel, liv: LivociaSessionData, openTarget: String) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var targetId by remember { mutableStateOf(openTarget) }
    var targetQuery by remember { mutableStateOf("") }
    var countries by remember {
        mutableStateOf(liv.countries.filter { it.id != liv.country?.id })
    }
    LaunchedEffect(reload) { vm.livociaGet("intelligence") { data = it } }
    LaunchedEffect(Unit) {
        if (countries.isEmpty()) {
            vm.livociaGet("countries") { payload ->
                countries = payload?.arr("countries")?.objects().orEmpty()
                    .map { LivociaCountry.parse(it) }
                    .filter { it.id != liv.country?.id }
            }
        }
    }
    val operations = data?.arr("operations")?.objects().orEmpty()
    val filtered = if (targetQuery.isBlank()) countries.take(40) else countries.filter {
        it.name.contains(targetQuery, true) || it.nameAr.contains(targetQuery, true)
    }.take(40)
    Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f).fillMaxHeight()) {
            Text("OPERATIONS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(5.dp))
            LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(operations) { op ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
                            .padding(9.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(op.str("name"), color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, modifier = Modifier.weight(1f))
                            StatusBadge(op.str("status").ifBlank { "running" }, compact = true)
                        }
                        Text("Target: ${op.str("targetName")} · ${op.str("method")}", color = MlnColors.InkSoft, fontSize = 10.5.sp)
                        Text("Completes ${op.str("completesGameAt").take(10)} · ${op.optInt("durationGameDays", 0)} game days", color = MlnColors.InkDim, fontSize = 10.sp)
                        if (op.str("report").isNotBlank()) BodyText(op.str("report"), color = MlnColors.Ink, fontSize = 11.sp)
                    }
                }
            }
        }
        Column(Modifier.weight(1.1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text("AI CHECK · CONFIRMATION · TIMED OPERATION", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            LabeledField("Filter target countries", targetQuery, { targetQuery = it })
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                filtered.forEach { c ->
                    Chip("${c.flag} ${c.name}", targetId == c.id) { targetId = c.id }
                }
            }
            Text("Target: ${countries.firstOrNull { it.id == targetId }?.name ?: "—"}", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 10.sp)
            ChatPanel(
                messages = data?.arr("chat")?.objects().orEmpty(),
                pending = data?.obj("pendingProposal"),
                onSend = { text ->
                    val body = JSONObject().put("message", text)
                    if (targetId.isNotBlank()) body.put("targetCountryId", targetId)
                    vm.livociaPost("intelligence/chat", body) { res ->
                        data = res
                        reload++
                    }
                },
                onConfirm = {
                    val body = JSONObject().put("confirm", true)
                    if (targetId.isNotBlank()) body.put("targetCountryId", targetId)
                    vm.livociaPost("intelligence/chat", body) { res ->
                        data = res
                        reload++
                    }
                },
                placeholder = "Check their resources and launch an operation…",
                confirmLabel = "Confirm Operation",
            )
        }
    }
}

/* ===================== Commerce ===================== */

@Composable
private fun CommerceSection(vm: MalinesViewModel, liv: LivociaSessionData) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var countryId by remember { mutableStateOf("") }
    var query by remember { mutableStateOf("") }
    var offerKind by remember { mutableStateOf("resource") }
    var offerItem by remember { mutableStateOf("grain") }
    var offerAmount by remember { mutableStateOf("50") }
    var requestKind by remember { mutableStateOf("resource") }
    var requestItem by remember { mutableStateOf("iron") }
    var requestAmount by remember { mutableStateOf("20") }
    var terms by remember { mutableStateOf("Standard bilateral exchange") }
    LaunchedEffect(reload) { vm.livociaGet("commerce") { data = it } }
    val offers = data?.arr("offers")?.objects().orEmpty()
    val countries = data?.arr("countries")?.objects().orEmpty()
    val resources = data?.obj("resources")
    val weapons = data?.arr("weapons")?.objects().orEmpty()
    val filtered = if (query.isBlank()) countries.take(30) else countries.filter {
        it.str("name").contains(query, true) || it.str("nameAr").contains(query, true)
    }.take(30)

    Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(11.dp)) {
        Column(Modifier.weight(1f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("YOUR STOCKPILES", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            if (resources != null) {
                val keys = resources.keys()
                val rows = mutableListOf<Pair<String, String>>()
                while (keys.hasNext()) {
                    val k = keys.next()
                    rows += k to resources.opt(k).toString()
                }
                rows.chunked(3).forEach { chunk ->
                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp), modifier = Modifier.fillMaxWidth()) {
                        chunk.forEach { (k, v) -> MiniStat(k.replaceFirstChar { it.uppercase() }, v, modifier = Modifier.weight(1f)) }
                    }
                }
            }
            weapons.forEach { w ->
                Text("⚔ ${w.str("name")} · ${w.str("category")} · ×${w.optInt("quantity", 0)} · q${w.optInt("quality", 0)}", color = MlnColors.InkSoft, fontSize = 10.sp)
            }
            Text("OFFERS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            offers.forEach { o ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(9.dp))
                        .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                        .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(9.dp))
                        .padding(8.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    val offer = o.obj("offer")
                    val request = o.obj("request")
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("${o.str("fromFlag")} ${o.str("fromName")} → ${o.str("toFlag")} ${o.str("toName")}", color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 10.5.sp, modifier = Modifier.weight(1f))
                        StatusBadge(o.str("status").ifBlank { "open" }, compact = true)
                    }
                    Text("Give ${offer?.optInt("amount", 0)} ${offer?.str("item")} (${offer?.str("kind")}) for ${request?.optInt("amount", 0)} ${request?.str("item")} (${request?.str("kind")})", color = MlnColors.InkSoft, fontSize = 10.5.sp)
                    if (o.str("terms").isNotBlank()) Text(o.str("terms"), color = MlnColors.InkDim, fontSize = 10.sp)
                    if (o.bool("canRespond")) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            PrimaryButton("Accept", onClick = {
                                vm.livociaPost("commerce/respond", JSONObject().put("offerId", o.str("id")).put("accept", true)) { res ->
                                    if (res != null) data = res
                                    reload++
                                }
                            }, height = 28.dp, fontSize = 8.sp)
                            GhostButton("Reject", onClick = {
                                vm.livociaPost("commerce/respond", JSONObject().put("offerId", o.str("id")).put("accept", false)) { res ->
                                    if (res != null) data = res
                                    reload++
                                }
                            }, height = 28.dp, fontSize = 8.sp)
                        }
                    }
                }
            }
        }
        Column(Modifier.weight(1.05f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("NEW TRADE OFFER · PLAYER OR NPC / UNCLAIMED", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
            LabeledField("Search country", query, { query = it })
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                filtered.forEach { c ->
                    Chip("${c.str("flag")} ${c.str("name")}${if (c.bool("isNpc")) " · NPC" else ""}", countryId == c.str("id")) { countryId = c.str("id") }
                }
            }
            Text("Partner: ${countries.firstOrNull { it.str("id") == countryId }?.str("name") ?: "—"}", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 10.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("resource", "weapon", "money").forEach { k -> Chip(k, offerKind == k) { offerKind = k } }
                LabeledField("Offer item", offerItem, { offerItem = it }, modifier = Modifier.weight(1f))
                LabeledField("Amt", offerAmount, { offerAmount = it.filter { c -> c.isDigit() } }, modifier = Modifier.width(62.dp))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("resource", "weapon", "money").forEach { k -> Chip(k, requestKind == k) { requestKind = k } }
                LabeledField("Request item", requestItem, { requestItem = it }, modifier = Modifier.weight(1f))
                LabeledField("Amt", requestAmount, { requestAmount = it.filter { c -> c.isDigit() } }, modifier = Modifier.width(62.dp))
            }
            LabeledField("Terms", terms, { terms = it })
            PrimaryButton("Send Offer", onClick = {
                if (countryId.isBlank()) return@PrimaryButton
                val body = JSONObject()
                    .put("toCountryId", countryId)
                    .put("offer", JSONObject().put("kind", offerKind).put("item", offerItem.trim()).put("amount", offerAmount.toIntOrNull() ?: 1))
                    .put("request", JSONObject().put("kind", requestKind).put("item", requestItem.trim()).put("amount", requestAmount.toIntOrNull() ?: 1))
                    .put("terms", terms)
                vm.livociaPost("commerce/offer", body) { res ->
                    if (res != null) data = res
                    reload++
                }
            }, height = 38.dp, fontSize = 9.5.sp, modifier = Modifier.fillMaxWidth())
        }
    }
}

/* ===================== Characters ===================== */

@Composable
private fun CharactersSection(vm: MalinesViewModel) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var panel by remember { mutableStateOf<JSONObject?>(null) }
    var tab by remember { mutableStateOf("my") }
    var filter by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        vm.livociaGet("characters") { data = it }
        vm.livociaGet("panel") { panel = it }
    }
    val all = data?.arr("characters")?.objects().orEmpty()
    val my = data?.obj("myCharacter")
    val counts = data?.obj("counts")
    val player = panel?.obj("player")
    val shown = when (tab) {
        "players" -> all.filter { it.str("kind") == "player" }
        "npcs" -> all.filter { it.str("kind") == "npc" || it.str("kind") == "leader" }
        "archive" -> all.filter { it.str("kind") == "archive" }
        else -> emptyList()
    }.filter {
        filter.isBlank() || it.str("name").contains(filter, true) || it.str("countryName").contains(filter, true) || it.str("role").contains(filter, true)
    }

    Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("my" to "My Panel", "players" to "Players (${counts?.optInt("players", 0) ?: 0})", "npcs" to "NPC Leaders (${counts?.optInt("npcLeaders", 0) ?: 0})", "archive" to "Archive (${counts?.optInt("archive", 0) ?: 0})").forEach { (id, label) ->
                Chip(label, tab == id) { tab = id }
            }
            if (tab != "my") {
                LabeledField("Filter", filter, { filter = it }, modifier = Modifier.width(180.dp))
            }
        }
        if (tab == "my") {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
                GlassPanel(modifier = Modifier.weight(1f), corner = 12.dp, borderColor = MlnColors.LineSoft) {
                    Column(Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("ACCOUNT", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                        Text(player?.str("accountName").orEmpty().ifBlank { my?.str("name").orEmpty() }, color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.Bold, fontSize = 19.sp)
                        InfoLine("Username", "@${player?.str("username").orEmpty().ifBlank { my?.str("username").orEmpty() }}")
                        InfoLine("Account", player?.str("accountName").orEmpty().ifBlank { "—" })
                        InfoLine("Country", "${player?.str("countryFlag").orEmpty()} ${player?.str("countryName").orEmpty().ifBlank { my?.str("countryName").orEmpty() }}")
                        InfoLine("Ruler", player?.str("rulerName").orEmpty().ifBlank { my?.str("role").orEmpty() })
                        InfoLine("Role", player?.str("role").orEmpty().ifBlank { "user" })
                        val profile = player?.obj("hostakaProfile")
                        InfoLine("Hostaka", profile?.str("displayName").orEmpty().ifBlank { my?.str("username").orEmpty() })
                        InfoLine("Profile", profile?.str("profileUrl").orEmpty().ifBlank { my?.str("hostakaProfileUrl").orEmpty() })
                        if (my?.str("work").orEmpty().isNotBlank()) BodyText(my?.str("work").orEmpty(), color = MlnColors.InkSoft, fontSize = 11.5.sp)
                        if (my?.str("details").orEmpty().isNotBlank()) BodyText(my?.str("details").orEmpty(), color = MlnColors.InkDim, fontSize = 11.sp)
                    }
                }
                GlassPanel(modifier = Modifier.weight(1f), corner = 12.dp, borderColor = MlnColors.LineSoft) {
                    Column(Modifier.padding(13.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text("CHARACTER DIRECTORY", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                        BodyText("Players, NPC rulers and historical figures sourced from the server archive and 1900 reference documents.", color = MlnColors.InkSoft, fontSize = 12.sp)
                        val sample = all.firstOrNull { it.str("kind") != "player" }
                        if (sample != null) {
                            Text("Featured archive entry", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 10.sp)
                            Text("${sample.str("name")} · ${sample.str("role")}", color = MlnColors.Ink, fontFamily = CapsFont, fontSize = 13.sp)
                            BodyText(sample.str("work"), color = MlnColors.InkSoft, fontSize = 11.5.sp)
                            BodyText(sample.str("details"), color = MlnColors.InkDim, fontSize = 11.sp)
                        }
                    }
                }
            }
        } else {
            LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                items(shown) { c ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(9.dp))
                            .background(MlnColors.PanelSoft.copy(alpha = 0.5f))
                            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(9.dp))
                            .padding(9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text("${c.str("countryFlag")} ${c.str("name")}${if (c.str("username").isNotBlank()) " (@${c.str("username")})" else ""}", color = MlnColors.Ink, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                            Text(c.str("role").ifBlank { c.str("kind") }, color = MlnColors.Gold, fontSize = 10.5.sp)
                            if (c.str("work").isNotBlank()) Text(c.str("work"), color = MlnColors.InkSoft, fontSize = 10.5.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            if (c.str("details").isNotBlank()) Text(c.str("details"), color = MlnColors.InkDim, fontSize = 10.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                        Text(c.str("kind").uppercase(), color = MlnColors.InkDim, fontFamily = CapsFont, fontSize = 7.5.sp)
                    }
                }
            }
        }
    }
}

/* ===================== Attack planning dialog ===================== */

@Composable
private fun LivociaAttackDialog(vm: MalinesViewModel, provinceId: String, onDismiss: () -> Unit) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(provinceId, reload) {
        vm.livociaGet("attacks/plan?targetProvinceId=$provinceId") { data = it }
    }
    val target = data?.obj("target")
    LivociaModal(onDismiss = onDismiss) {
        Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Kicker("Attack Planning · Target Preselected", color = MlnColors.Gold, fontSize = 9.sp)
            Text(
                text = "${target?.str("nameAr").orEmpty().ifBlank { target?.str("name").orEmpty().ifBlank { provinceId } }} · ${target?.str("ownerName").orEmpty()}",
                color = MlnColors.GoldHi,
                fontFamily = CapsFont,
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp,
            )
            if (data == null) {
                LoadingState("Loading attack options…")
            } else {
                Text("AI validates resources, logistics and risk. Confirmation is required; poor plans may still be accepted but can fail in simulation.", color = MlnColors.InkSoft, fontSize = 11.sp)
                ChatPanel(
                    messages = data?.arr("chat")?.objects().orEmpty(),
                    pending = data?.obj("pendingProposal"),
                    onSend = { text ->
                        vm.livociaPost("attacks/plan", JSONObject().put("targetProvinceId", provinceId).put("message", text)) { res ->
                            data = res
                        }
                    },
                    onConfirm = {
                        vm.livociaPost("attacks/plan", JSONObject().put("targetProvinceId", provinceId).put("confirm", true)) { res ->
                            data = res
                            if (res != null) onDismiss()
                        }
                    },
                    placeholder = "Plan the offensive; mention surprise or announcement…",
                    confirmLabel = "Confirm Attack",
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.align(Alignment.End)) {
                    GhostButton("Close", onClick = onDismiss, height = 34.dp, fontSize = 9.sp)
                }
            }
        }
    }
}

/* ===================== Battle view (2D documentary broadcast) ===================== */

@Composable
private fun LivociaBattleDialog(vm: MalinesViewModel, battleId: String, onDismiss: () -> Unit) {
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    var stance by remember { mutableStateOf("hold") }
    var objective by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var retreat by remember { mutableStateOf(false) }
    var ordersSent by remember { mutableStateOf(false) }
    val battle = data?.obj("battle")
    val status = battle?.str("status").orEmpty()
    LaunchedEffect(battleId, reload) {
        vm.livociaGet("battles/$battleId") { data = it }
    }
    LaunchedEffect(battleId, status) {
        if (status == "active") {
            while (true) {
                delay(12_000)
                reload++
            }
        }
    }
    val events = battle?.arr("events")?.objects().orEmpty()
    val lastSceneEvent = events.lastOrNull { it.obj("data")?.obj("scene") != null }
    val scene = lastSceneEvent?.obj("data")?.obj("scene") ?: events.lastOrNull()?.obj("data")?.obj("scene")
    val result = battle?.obj("result")

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xD9050F18))
            .padding(12.dp),
        contentAlignment = Alignment.Center,
    ) {
        GlassPanel(modifier = Modifier.fillMaxSize(), corner = 16.dp, borderColor = MlnColors.Gold.copy(alpha = 0.45f)) {
            Column(Modifier.fillMaxSize().padding(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = battle?.str("name").orEmpty().ifBlank { "Battle Broadcast" },
                            color = MlnColors.GoldHi,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                        )
                        Text(
                            text = "${battle?.str("attackerFlag").orEmpty()} ${battle?.str("attackerName").orEmpty()} vs ${battle?.str("defenderFlag").orEmpty()} ${battle?.str("defenderName").orEmpty()} · ${battle?.str("provinceName").orEmpty()} · ${status.uppercase()} · cycle ${battle?.optInt("cycle", 0) ?: 0}/${battle?.optInt("maxCycles", 6) ?: 6}",
                            color = MlnColors.InkSoft,
                            fontSize = 10.5.sp,
                        )
                    }
                    if (status == "active") {
                        Text("● LIVE", color = MlnColors.Red, fontFamily = CapsFont, fontWeight = FontWeight.Bold, fontSize = 11.sp, modifier = Modifier.padding(end = 10.dp))
                    }
                    GhostButton("Close", onClick = onDismiss, height = 32.dp, fontSize = 9.sp)
                }
                Spacer(Modifier.height(7.dp))
                if (data == null) {
                    LoadingState("Tuning into the front…")
                } else {
                    Row(Modifier.fillMaxWidth().weight(1f), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Column(Modifier.weight(1.25f).fillMaxHeight()) {
                            // Documentary 2D scene
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFF0A1824))
                                    .border(1.dp, MlnColors.Line, RoundedCornerShape(12.dp)),
                            ) {
                                if (scene != null) {
                                    BattleSceneCanvas(scene, Modifier.fillMaxSize())
                                } else {
                                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                        Text("Awaiting the first dispatch…", color = MlnColors.InkSoft, fontFamily = QuoteFont, fontSize = 13.sp)
                                    }
                                }
                                lastSceneEvent?.let { ev ->
                                    Column(
                                        Modifier
                                            .align(Alignment.BottomCenter)
                                            .fillMaxWidth()
                                            .background(Color(0xB8000000))
                                            .padding(horizontal = 10.dp, vertical = 6.dp),
                                    ) {
                                        Text("DAY ${ev.optInt("cycle", 0)} · ${ev.str("title")}", color = MlnColors.GoldHi, fontFamily = CapsFont, fontSize = 8.5.sp, letterSpacing = 0.8.sp)
                                        Text(ev.str("body"), color = MlnColors.Ink, fontFamily = QuoteFont, fontSize = 11.sp, maxLines = 3, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                            }
                            Spacer(Modifier.height(6.dp))
                            if (result != null) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(MlnColors.Gold.copy(alpha = 0.12f))
                                        .border(1.dp, MlnColors.Gold.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                                        .padding(8.dp)
                                        .verticalScroll(rememberScrollState()),
                                ) {
                                    Text("OUTCOME · Winner: ${result.str("winnerName")}", color = MlnColors.GoldHi, fontFamily = CapsFont, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                    Text("Attacker losses ${result.optInt("attackerLoss", 0)} · Defender losses ${result.optInt("defenderLoss", 0)} · Province transferred: ${result.bool("provinceTransferred")}", color = MlnColors.InkSoft, fontSize = 10.5.sp)
                                    BodyText(result.str("summary"), color = MlnColors.Ink, fontSize = 11.5.sp)
                                    val treaty = result.obj("treaty")
                                    if (treaty != null) {
                                        Text("Treaty: ${treaty.toString()}", color = MlnColors.InkSoft, fontSize = 10.sp)
                                    }
                                    if (result.str("documentary").isNotBlank()) {
                                        Text("DOCUMENTARY NARRATIVE", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 9.sp)
                                        BodyText(result.str("documentary"), color = MlnColors.InkSoft, fontSize = 11.sp)
                                    }
                                }
                            } else {
                                Text("Each cycle is one game day inside the simulation. Orders registered now apply to the next cycle.", color = MlnColors.InkDim, fontSize = 10.5.sp)
                            }
                        }
                        Column(Modifier.weight(0.85f).fillMaxHeight()) {
                            Text("DISPATCHES", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                            LazyColumn(Modifier.fillMaxWidth().weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                items(events.asReversed()) { ev ->
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(MlnColors.PanelSoft.copy(alpha = 0.45f))
                                            .padding(7.dp),
                                    ) {
                                        Text("CYCLE ${ev.optInt("cycle", 0)} · ${ev.str("kind").uppercase()}", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 7.5.sp)
                                        Text(ev.str("title"), color = MlnColors.Ink, fontFamily = CapsFont, fontWeight = FontWeight.SemiBold, fontSize = 10.5.sp)
                                        BodyText(ev.str("body"), color = MlnColors.InkSoft, fontSize = 10.sp)
                                    }
                                }
                            }
                            if (status == "active") {
                                Spacer(Modifier.height(5.dp))
                                Text("ADJUST ORDERS", color = MlnColors.InkSoft, fontFamily = CapsFont, fontSize = 9.sp, letterSpacing = 1.sp)
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                                    listOf("hold", "advance", "envelop", "withdraw").forEach { s -> Chip(s, stance == s) { stance = s } }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Chip("retreat", retreat) { retreat = !retreat }
                                    MlnTextField(value = objective, onValueChange = { objective = it }, placeholder = "Objective", modifier = Modifier.weight(1f))
                                }
                                MlnTextField(value = note, onValueChange = { note = it }, placeholder = "Orders note / surprise…")
                                PrimaryButton(if (ordersSent) "Orders registered" else "Send Orders", onClick = {
                                    val body = JSONObject()
                                        .put("stance", stance)
                                        .put("objective", objective)
                                        .put("note", note)
                                        .put("retreat", retreat)
                                    vm.livociaPost("battles/$battleId/orders", body) { res ->
                                        if (res != null) {
                                            ordersSent = true
                                            reload++
                                        }
                                    }
                                }, height = 34.dp, fontSize = 9.sp, modifier = Modifier.fillMaxWidth())
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BattleSceneCanvas(scene: JSONObject, modifier: Modifier = Modifier) {
    val terrain = scene.str("terrain").ifBlank { "plain" }
    val season = scene.str("season").ifBlank { "Summer" }
    val attacker = scene.obj("attacker")
    val defender = scene.obj("defender")
    Canvas(modifier) {
        val w = size.width
        val h = size.height
        val horizon = (scene.optDouble("horizon", 210.0).toFloat() / 560f) * h
        // Sky by season
        val skyTop = when (season.lowercase()) {
            "winter" -> Color(0xFF9AA9BC)
            "autumn" -> Color(0xFFD9A066)
            "spring" -> Color(0xFF9CC8E8)
            else -> Color(0xFF6FA8DC)
        }
        val skyBottom = when (season.lowercase()) {
            "winter" -> Color(0xFFE6EDF4)
            "autumn" -> Color(0xFFE9C38B)
            else -> Color(0xFFE8D7B0)
        }
        drawRect(Brush.verticalGradient(listOf(skyTop, skyBottom), endY = horizon), size = Size(w, horizon))
        val groundColor = when (terrain.lowercase()) {
            "desert" -> Color(0xFFC9A96A)
            "mountain", "hills" -> Color(0xFF7C8A73)
            "forest" -> Color(0xFF4D6B45)
            "steppe" -> Color(0xFFA8A56B)
            "sea" -> Color(0xFF3F6F8F)
            else -> Color(0xFF7B9150)
        }
        drawRect(groundColor, topLeft = Offset(0f, horizon), size = Size(w, h - horizon))
        // terrain silhouettes
        if (terrain.lowercase().contains("mountain") || terrain.lowercase().contains("hill")) {
            val path = androidx.compose.ui.graphics.Path().apply {
                moveTo(0f, horizon)
                lineTo(w * 0.18f, horizon - h * 0.16f)
                lineTo(w * 0.34f, horizon - h * 0.03f)
                lineTo(w * 0.52f, horizon - h * 0.2f)
                lineTo(w * 0.7f, horizon - h * 0.05f)
                lineTo(w * 0.86f, horizon - h * 0.14f)
                lineTo(w, horizon)
                close()
            }
            drawPath(path, Color(0xFF4E5B57).copy(alpha = 0.85f))
        }
        // snow line for winter
        if (season.equals("winter", true)) {
            drawRect(Color(0xFFF5F9FF).copy(alpha = 0.55f), topLeft = Offset(0f, horizon), size = Size(w, (h - horizon) * 0.28f))
        }
        fun drawArmy(army: JSONObject?, isAttacker: Boolean) {
            if (army == null) return
            val color = parseHexColor(army.str("color"), if (isAttacker) Color(0xFFC45B50) else Color(0xFF4E79A7))
            val lineX = (army.optDouble("lineX", if (isAttacker) 140.0 else 860.0).toFloat() / 1000f) * w
            val advance = army.optDouble("advance", 0.0).toFloat()
            val baseX = lineX + (if (isAttacker) advance else -advance) * w * 0.05f
            val baseY = horizon + (h - horizon) * 0.55f
            // line
            drawLine(color, Offset(baseX, horizon + (h - horizon) * 0.2f), Offset(baseX, h * 0.92f), strokeWidth = 3f)
            // flag label
            drawRect(color, topLeft = Offset(baseX - 14f, horizon - 28f), size = Size(28f, 16f))
            val units = army.arr("units")?.objects().orEmpty()
            units.forEachIndexed { i, u ->
                val ux = (u.optDouble("x", 0.0).toFloat() / 1000f) * w
                val uy = (u.optDouble("y", 0.0).toFloat() / 560f) * h
                val x = if (ux > 0f && ux < w) (ux + (baseX - lineX) * 0.3f) else baseX + (i - units.size / 2f) * 16f
                val y = if (uy > horizon) uy else baseY + (i % 3 - 1) * 14f
                val sizePx = (10f + u.optInt("strength", 1000).coerceAtMost(9000) / 900f).coerceIn(9f, 20f)
                drawRect(color.copy(alpha = 0.92f), topLeft = Offset(x - sizePx / 2f, y - sizePx / 2f), size = Size(sizePx, sizePx * 0.7f))
                drawLine(Color(0xFF1B1B1B), Offset(x, y - sizePx / 2f), Offset(x, y - sizePx), strokeWidth = 1.5f)
            }
            // strength bar
            val max = 12000f
            val strength = army.optInt("strength", 0)
            val barW = (strength / max).coerceIn(0f, 1f) * w * 0.3f
            val barX = if (isAttacker) 16f else w - 16f - w * 0.3f
            drawRect(Color(0x66000000), topLeft = Offset(barX, 16f), size = Size(w * 0.3f, 8f))
            drawRect(color, topLeft = Offset(barX, 16f), size = Size(barW, 8f))
        }
        drawArmy(attacker, true)
        drawArmy(defender, false)
        // smoke / dust puffs along the line
        val puffs = 12
        for (i in 0 until puffs) {
            val px = w * (0.32f + i * 0.03f)
            val py = horizon + (h - horizon) * (0.35f + (i % 4) * 0.1f)
            drawCircle(Color(0xBBE8E8E8), radius = 7f + (i % 3) * 3f, center = Offset(px, py))
        }
    }
}

/* ===================== JSON helpers ===================== */

private fun colorFromString(raw: String): Color = parseHexColor(raw, Color(0xFF3D5A73))
