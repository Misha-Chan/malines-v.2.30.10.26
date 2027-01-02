package com.malines.app.ui

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material.icons.rounded.Visibility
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
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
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
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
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

private fun sectionIcon(id: String) = when (id) {
    "map" -> Icons.Rounded.Public
    "messages" -> Icons.Rounded.Chat
    "companies" -> Icons.Rounded.Business
    "management" -> Icons.Rounded.AccountBalance
    "statements" -> Icons.Rounded.Campaign
    "army" -> Icons.Rounded.Shield
    "innovations" -> Icons.Rounded.Lightbulb
    "intelligence" -> Icons.Rounded.Visibility
    "commerce" -> Icons.Rounded.Storefront
    else -> Icons.Rounded.Groups
}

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
    val geometry = rememberPackGeometry(vm, map)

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

    Box(
        Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF050B12), Color(0xFF0A1A27), Color(0xFF04080D)),
                ),
            ),
    ) {
        /* Full-screen map layer */
        Box(Modifier.fillMaxSize()) {
            if (map != null) {
                LivociaWorldCanvas(
                    map = map,
                    geometry = geometry,
                    countries = liv.countries,
                    myOwnerId = country?.id,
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

        /* Floating HUD top bar */
        Row(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 8.dp)
                .height(48.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(
                    Brush.horizontalGradient(
                        listOf(Color(0xF20A121B), Color(0xF2142433), Color(0xF20A121B)),
                    ),
                )
                .border(1.dp, MlnColors.Gold.copy(alpha = 0.34f), RoundedCornerShape(16.dp))
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            HudIconButton(
                icon = Icons.Rounded.Settings,
                contentDescription = "Settings",
                onClick = { showSettings = true },
            )
            HudIconButton(
                icon = if (vm.audioEnabled) Icons.Rounded.VolumeUp else Icons.Rounded.VolumeOff,
                contentDescription = "Sound",
                onClick = { vm.toggleMusic() },
            )
            if (country != null) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(MlnColors.Gold.copy(alpha = 0.10f))
                        .border(1.dp, MlnColors.Gold.copy(alpha = 0.36f), RoundedCornerShape(10.dp))
                        .padding(horizontal = 9.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(country.flag.ifBlank { "🏳" }, fontSize = 15.sp)
                    Spacer(Modifier.width(7.dp))
                    Column {
                        Text(
                            text = country.name.ifBlank { "—" },
                            color = MlnColors.GoldHi,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.5.sp,
                            letterSpacing = 0.6.sp,
                            maxLines = 1,
                        )
                        Text(
                            text = "RULER · ${country.rulerLabel}",
                            color = MlnColors.InkDim,
                            fontFamily = CapsFont,
                            fontSize = 7.5.sp,
                            letterSpacing = 0.4.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
            Spacer(Modifier.weight(1f))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                HudStatusChip(
                    dotColor = MlnColors.Green,
                    text = "${liv.onlinePlayers}/${liv.maxPlayers} online",
                )
                HudStatusChip(
                    dotColor = when {
                        battery < 0 -> MlnColors.InkDim
                        battery <= 20 -> MlnColors.Red
                        battery <= 45 -> MlnColors.Amber
                        else -> MlnColors.Green
                    },
                    text = if (battery >= 0) "$battery%" else "—",
                )
                HudStatusChip(
                    dotColor = when {
                        networkLabel.contains("good", true) -> MlnColors.Green
                        networkLabel.contains("Weak", true) -> MlnColors.Amber
                        networkLabel.contains("Offline", true) -> MlnColors.Red
                        else -> MlnColors.InkDim
                    },
                    text = networkLabel,
                )
                if (liv.activeBattles.isNotEmpty()) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(MlnColors.Red.copy(alpha = 0.9f))
                            .border(1.dp, MlnColors.GoldHi.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                            .clickable { battleId = liv.activeBattles.first().id }
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            Modifier
                                .size(5.dp)
                                .clip(CircleShape)
                                .background(Color.White),
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            "LIVE BATTLE",
                            color = Color.White,
                            fontFamily = CapsFont,
                            fontSize = 7.5.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.6.sp,
                        )
                    }
                }
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = gameDate,
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    letterSpacing = 0.8.sp,
                )
                val liveClock = remember(clock, session.world.ratio) { formatGameClock(gameDate, session.world.ratio) }
                Text(liveClock, color = MlnColors.InkDim, fontFamily = QuoteFont, fontSize = 9.sp)
            }
        }

        /* Floating bottom navigation dock */
        Box(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 8.dp),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(58.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(
                        Brush.horizontalGradient(
                            listOf(Color(0xF70A121B), Color(0xF7152636), Color(0xF70A121B)),
                        ),
                    )
                    .border(1.dp, MlnColors.Gold.copy(alpha = 0.34f), RoundedCornerShape(18.dp))
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                LIVOCIA_SECTIONS.forEach { (id, label) ->
                    val active = section == id
                    val itemShape = RoundedCornerShape(12.dp)
                    Column(
                        modifier = Modifier
                            .clip(itemShape)
                            .background(
                                if (active) {
                                    Brush.verticalGradient(listOf(MlnColors.GoldHi, MlnColors.Gold))
                                } else {
                                    Brush.verticalGradient(
                                        listOf(Color(0x18FFFFFF), Color(0x06FFFFFF)),
                                    )
                                },
                            )
                            .border(
                                1.dp,
                                if (active) MlnColors.GoldHi.copy(alpha = 0.85f) else Color(0x14FFFFFF),
                                itemShape,
                            )
                            .clickable { section = id }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        Icon(
                            imageVector = sectionIcon(id),
                            contentDescription = null,
                            tint = if (active) MlnColors.OnAccent else MlnColors.InkSoft,
                            modifier = Modifier.size(16.dp),
                        )
                        Text(
                            text = label,
                            color = if (active) MlnColors.OnAccent else MlnColors.Ink,
                            fontFamily = CapsFont,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 8.sp,
                            letterSpacing = 0.3.sp,
                            maxLines = 1,
                        )
                    }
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
private fun HudIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(32.dp)
            .clip(CircleShape)
            .background(
                Brush.verticalGradient(listOf(Color(0xFF1A2B3A), Color(0xFF0D1822))),
            )
            .border(1.dp, MlnColors.Gold.copy(alpha = 0.42f), CircleShape)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = MlnColors.GoldHi,
            modifier = Modifier.size(16.dp),
        )
    }
}

@Composable
private fun HudStatusChip(dotColor: Color, text: String) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(Color(0x99203040).copy(alpha = 0.55f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(8.dp))
            .padding(horizontal = 7.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .size(5.dp)
                .clip(CircleShape)
                .background(dotColor),
        )
        Spacer(Modifier.width(5.dp))
        Text(
            text = text,
            color = MlnColors.Ink,
            fontFamily = CapsFont,
            fontSize = 8.sp,
            maxLines = 1,
        )
    }
}

@Composable
private fun HudPill(text: String) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(MlnColors.Panel.copy(alpha = 0.72f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(8.dp))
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
    return "Day $day · 1900"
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
    geometry: LivociaGeometry?,
    countries: List<LivociaCountry> = emptyList(),
    myOwnerId: String?,
    myCapital: List<Double>?,
    highlightProvinceId: String?,
    onProvinceTap: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var scale by remember { mutableStateOf(2.1f) }
    var pan by remember { mutableStateOf(Offset.Zero) }
    var viewport by remember { mutableStateOf(IntSize.Zero) }
    val minScale = 1.35f
    // Deep zoom for selecting small provinces by touch: 3x the old limit.
    val maxScale = 16.5f
    val zoomStep = 1.5f
    val pulse by rememberInfiniteTransition(label = "province-pulse").animateFloat(
        initialValue = 0.45f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1100), RepeatMode.Reverse),
        label = "pulse",
    )
    val scaleState = remember { mutableStateOf(scale) }
    val panState = remember { mutableStateOf(pan) }
    scaleState.value = scale
    panState.value = pan

    val capitalPoints = remember(map, countries) {
        // Live server countries are the source of truth for capitals, so a
        // server-side capital correction reaches every client immediately
        // without waiting for a local pack download.
        val live = countries.mapNotNull { country ->
            if (country.capitalCoord.size < 2) return@mapNotNull null
            Triple(
                country.capitalCoord[0].toFloat(),
                country.capitalCoord[1].toFloat(),
                country.id,
            )
        }
        if (live.isNotEmpty()) return@remember live
        val byId = map.provinces.associateBy { it.id }
        map.owners.values.mapNotNull { owner ->
            if (owner.capitalCoord.size >= 2) {
                Triple(
                    owner.capitalCoord[0].toFloat(),
                    owner.capitalCoord[1].toFloat(),
                    owner.id,
                )
            } else {
                val capital = byId[owner.capitalId] ?: return@mapNotNull null
                Triple(capital.lon, capital.lat, owner.id)
            }
        }
    }

    fun clampPan(value: Offset, s: Float, size: IntSize): Offset {
        val maxX = ((s - 1f) * size.width / 2f).coerceAtLeast(0f)
        val maxY = ((s - 1f) * size.height / 2f).coerceAtLeast(0f)
        return Offset(value.x.coerceIn(-maxX, maxX), value.y.coerceIn(-maxY, maxY))
    }

    fun applyCenter(targetScale: Float) {
        val s = targetScale.coerceIn(minScale, maxScale)
        val cap = myCapital
        if (viewport.width > 0 && viewport.height > 0 && cap != null && cap.size >= 2) {
            val nx = ((cap[0] + 180.0) / 360.0).toFloat()
            val ny = ((90.0 - cap[1]) / 180.0).toFloat()
            val targetPan = clampPan(
                Offset(
                    -(nx - 0.5f) * viewport.width * s,
                    -(ny - 0.5f) * viewport.height * s,
                ),
                s,
                viewport,
            )
            scale = s
            pan = targetPan
            scaleState.value = s
            panState.value = targetPan
        } else {
            scale = s
            pan = Offset.Zero
            scaleState.value = s
            panState.value = Offset.Zero
        }
    }

    // Initial center on the player's capital once the viewport and country are known.
    var centeredOnce by remember { mutableStateOf(false) }
    LaunchedEffect(viewport, myCapital?.getOrNull(0), myCapital?.getOrNull(1)) {
        if (!centeredOnce && viewport.width > 0 && viewport.height > 0 &&
            myCapital != null && myCapital.size >= 2
        ) {
            centeredOnce = true
            applyCenter(scale)
        }
    }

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
                .pointerInput(map.provinces.size, geometry) {
                    detectTapGestures { tap ->
                        val s = scaleState.value
                        val p = panState.value
                        val w = size.width.toFloat().coerceAtLeast(1f)
                        val h = size.height.toFloat().coerceAtLeast(1f)
                        val nx = ((tap.x - w / 2f - p.x) / (w * s)) + 0.5f
                        val ny = ((tap.y - h / 2f - p.y) / (h * s)) + 0.5f
                        val polygonHit = geometry?.hitTest(nx, ny)
                        if (polygonHit != null) {
                            onProvinceTap(polygonHit)
                            return@detectTapGestures
                        }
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
                        if (best != null && bestDist <= 18f * 18f) onProvinceTap(best!!)
                    }
                },
        ) {
            val w = size.width
            val h = size.height
            val s = scale
            val p = pan
            val density = this.density
            val px1 = 1.dp.toPx()

            // Deep ocean with a soft studio light.
            drawRect(
                brush = Brush.linearGradient(
                    colors = listOf(Color(0xFF0B2B40), Color(0xFF071C2B), Color(0xFF03101A)),
                    start = Offset(0f, 0f),
                    end = Offset(w, h),
                ),
            )
            drawRect(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0x30469ABD), Color.Transparent),
                    center = Offset(w * 0.58f, h * 0.40f),
                    radius = maxOf(w, h) * 0.72f,
                ),
            )

            // Graticule
            for (lon in -180..180 step 30) {
                val x = ((lon + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                if (x > -2f && x < w + 2f) {
                    drawLine(Color(0x16BFE4F4), Offset(x, 0f), Offset(x, h), strokeWidth = px1 * 0.7f)
                }
            }
            for (lat in -60..60 step 30) {
                val y = ((90f - lat) / 180f - 0.5f) * h * s + h / 2f + p.y
                if (y > -2f && y < h + 2f) {
                    drawLine(Color(0x16BFE4F4), Offset(0f, y), Offset(w, y), strokeWidth = px1 * 0.7f)
                }
            }
            // Equator
            run {
                val y = (0.5f - 0.5f) * h * s + h / 2f + p.y
                if (y > -2f && y < h + 2f) {
                    drawLine(Color(0x2CE9C77E), Offset(0f, y), Offset(w, y), strokeWidth = px1 * 0.8f)
                }
            }

            if (geometry != null) {
                val cx = w / 2f + p.x
                val cy = h / 2f + p.y
                val sx = w * s
                val sy = h * s
                val unit = px1 / ((sx + sy) * 0.5f)

                // Normalised geometry uses 0..1 map space, while the viewport is
                // centred on (0.5, 0.5). Offset the origin by half the scaled map
                // so polygons share the exact same projection as ports, capitals
                // and hit-testing.
                val originX = cx - sx * 0.5f
                val originY = cy - sy * 0.5f

                // Soft shadow under the landmasses for depth.
                withTransform({
                    translate(originX + px1 * 1.4f, originY + px1 * 2.4f)
                    scale(sx, sy, pivot = Offset.Zero)
                }) {
                    geometry.ownerPaths.values.forEach { path ->
                        drawPath(path, Color(0x7301050A))
                    }
                }

                withTransform({
                    translate(originX, originY)
                    scale(sx, sy, pivot = Offset.Zero)
                }) {
                    geometry.ownerPaths.forEach { (ownerId, path) ->
                        val base = parseHexColor(map.ownerColor(ownerId), Color(0xFF4E6A80))
                        val fill = if (ownerId.isNotBlank() && ownerId == myOwnerId) {
                            lerp(base, Color(0xFFF3E3BE), 0.18f)
                        } else {
                            lerp(base, Color(0xFF0A1620), 0.14f)
                        }
                        drawPath(path, fill)
                    }
                    geometry.ownerPaths.forEach { (ownerId, path) ->
                        val mine = ownerId.isNotBlank() && ownerId == myOwnerId
                        drawPath(
                            path,
                            if (mine) MlnColors.GoldHi.copy(alpha = 0.62f) else Color(0x7A030A11),
                            style = Stroke(width = if (mine) unit * 1.7f else unit * 0.9f),
                        )
                    }
                    highlightProvinceId?.let { id ->
                        geometry.provincePaths[id]?.let { path ->
                            drawPath(path, Color.White.copy(alpha = 0.10f + 0.12f * pulse))
                            drawPath(
                                path,
                                MlnColors.Gold.copy(alpha = 0.25f + 0.30f * pulse),
                                style = Stroke(width = unit * 7f),
                            )
                            drawPath(path, MlnColors.GoldHi, style = Stroke(width = unit * 2.2f))
                        }
                    }
                }
            } else {
                // Fallback until the polygon pack is loaded: layered province dots.
                val baseR = (2.2f * density * (s / 2.1f)).coerceIn(1.4f * density, 5.2f * density)
                map.provinces.forEach { prov ->
                    if (prov.isSea) return@forEach
                    val x = ((prov.lon + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                    val y = ((90f - prov.lat) / 180f - 0.5f) * h * s + h / 2f + p.y
                    if (x < -8f || x > w + 8f || y < -8f || y > h + 8f) return@forEach
                    val ownerColor = parseHexColor(map.ownerColor(prov.ownerId), Color(0xFF3D5A73))
                    val fill = if (prov.ownerId.isNotBlank() && prov.ownerId == myOwnerId) {
                        lerp(ownerColor, Color(0xFFF3E3BE), 0.18f)
                    } else {
                        lerp(ownerColor, Color(0xFF0A1620), 0.12f)
                    }
                    drawCircle(Color(0x5501050A), radius = baseR * 1.8f, center = Offset(x + 1.5f * density, y + 2.2f * density))
                    drawCircle(Color(0xFF22384A), radius = baseR * 1.42f, center = Offset(x, y))
                    drawCircle(fill, radius = baseR * 0.95f, center = Offset(x, y))
                    if (prov.id == highlightProvinceId) {
                        drawCircle(Color.White, radius = baseR * 1.7f, center = Offset(x, y), style = Stroke(2.2f * density))
                        drawCircle(
                            MlnColors.Gold.copy(alpha = 0.25f + 0.45f * pulse),
                            radius = baseR * 2.4f,
                            center = Offset(x, y),
                            style = Stroke(1.4f * density),
                        )
                    }
                }
            }

            // Coastal port medallions
            val portR = (1.15f * density * (0.75f + s * 0.18f)).coerceIn(1.0f * density, 2.3f * density)
            map.provinces.forEach { prov ->
                if (prov.isSea || !prov.coastal) return@forEach
                val x = ((prov.lon + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                val y = ((90f - prov.lat) / 180f - 0.5f) * h * s + h / 2f + p.y
                if (x < -6f || x > w + 6f || y < -6f || y > h + 6f) return@forEach
                val pos = Offset(x, y)
                drawCircle(Color(0xCC061019), radius = portR * 1.55f, center = pos)
                drawCircle(Color(0xFFE9C77E), radius = portR * 0.76f, center = pos)
                if (s >= 2.6f) {
                    val mast = portR * 0.52f
                    drawLine(
                        Color(0xFF0A1219),
                        Offset(pos.x, pos.y - mast),
                        Offset(pos.x, pos.y + mast),
                        strokeWidth = portR * 0.24f,
                    )
                    drawLine(
                        Color(0xFF0A1219),
                        Offset(pos.x - mast * 0.8f, pos.y - mast * 0.15f),
                        Offset(pos.x + mast * 0.8f, pos.y - mast * 0.15f),
                        strokeWidth = portR * 0.22f,
                    )
                }
            }

            // Other nations' capitals
            val capR = 1.55f * density * (0.82f + s * 0.09f)
            capitalPoints.forEach { (lon, lat, ownerId) ->
                if (ownerId == myOwnerId) return@forEach
                val x = ((lon + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                val y = ((90f - lat) / 180f - 0.5f) * h * s + h / 2f + p.y
                if (x < -6f || x > w + 6f || y < -6f || y > h + 6f) return@forEach
                val pos = Offset(x, y)
                drawCircle(Color(0xCC050C12), radius = capR * 2f, center = pos)
                drawCircle(Color(0xFFEADFC8), radius = capR * 0.78f, center = pos)
            }

            // Player capital star
            if (myCapital != null && myCapital.size >= 2) {
                val x = ((myCapital[0].toFloat() + 180f) / 360f - 0.5f) * w * s + w / 2f + p.x
                val y = ((90f - myCapital[1].toFloat()) / 180f - 0.5f) * h * s + h / 2f + p.y
                if (x > -24f && x < w + 24f && y > -24f && y < h + 24f) {
                    val pos = Offset(x, y)
                    val starR = 7.2f * density
                    drawCircle(
                        MlnColors.Gold.copy(alpha = 0.18f + 0.10f * pulse),
                        radius = starR * 2.1f,
                        center = pos,
                    )
                    val star = Path()
                    for (i in 0 until 10) {
                        val angle = -PI / 2 + i * PI / 5
                        val radius = if (i % 2 == 0) starR else starR * 0.44f
                        val px = pos.x + cos(angle).toFloat() * radius
                        val py = pos.y + sin(angle).toFloat() * radius
                        if (i == 0) star.moveTo(px, py) else star.lineTo(px, py)
                    }
                    star.close()
                    drawPath(star, Color(0xCC050B12))
                    drawPath(star, MlnColors.GoldHi)
                    drawPath(star, Color(0xCC050B12), style = Stroke(width = px1 * 0.8f))
                }
            }

            // Soft vignette over the whole plate.
            drawRect(
                brush = Brush.radialGradient(
                    colors = listOf(Color.Transparent, Color(0x7A02080E)),
                    center = Offset(w / 2f, h / 2f),
                    radius = maxOf(w, h) * 0.72f,
                ),
            )
            // Thin chart frame
            val inset = 6.dp.toPx()
            drawRect(
                color = Color(0x33E9C77E),
                topLeft = Offset(inset, inset),
                size = Size((w - inset * 2).coerceAtLeast(0f), (h - inset * 2).coerceAtLeast(0f)),
                style = Stroke(px1 * 0.8f),
            )
        }

        // Compass + zoom controls
        Column(
            modifier = Modifier.align(Alignment.CenterEnd).padding(end = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            LivociaCompass()
            MapZoomButton("+") {
                val ns = (scaleState.value * zoomStep).coerceAtMost(maxScale)
                scaleState.value = ns
                val clamped = clampPan(panState.value, ns, viewport)
                panState.value = clamped
                scale = ns
                pan = clamped
            }
            MapZoomButton("−") {
                val ns = (scaleState.value / zoomStep).coerceAtLeast(minScale)
                scaleState.value = ns
                val clamped = clampPan(panState.value, ns, viewport)
                panState.value = clamped
                scale = ns
                pan = clamped
            }
            MapZoomButton("◎", fontSize = 15) {
                applyCenter(2.4f)
            }
        }

        // Map legend
        Row(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(start = 14.dp, bottom = 84.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Color(0xB30A141D))
                .border(1.dp, MlnColors.Gold.copy(alpha = 0.22f), RoundedCornerShape(10.dp))
                .padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(5.dp).clip(CircleShape).background(Color(0xFFE9C77E)))
            Spacer(Modifier.width(5.dp))
            Text("PORTS", color = MlnColors.Gold, fontFamily = CapsFont, fontSize = 7.5.sp, letterSpacing = 0.6.sp)
            Spacer(Modifier.width(10.dp))
            Text(
                "DRAG TO PAN · PINCH TO ZOOM · TAP A PROVINCE",
                color = MlnColors.InkSoft.copy(alpha = 0.9f),
                fontFamily = CapsFont,
                fontSize = 7.5.sp,
                letterSpacing = 0.4.sp,
            )
        }
    }
}

@Composable
private fun LivociaCompass() {
    Box(
        modifier = Modifier
            .size(46.dp)
            .clip(CircleShape)
            .background(
                Brush.radialGradient(listOf(Color(0xF01A2C3D), Color(0xF008121B))),
            )
            .border(1.dp, MlnColors.Gold.copy(alpha = 0.48f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(Modifier.size(36.dp)) {
            val c = Offset(size.width / 2f, size.height / 2f)
            val r = minOf(size.width, size.height) / 2f
            drawLine(Color(0x33E9C77E), Offset(c.x, c.y - r), Offset(c.x, c.y + r), strokeWidth = 1f)
            drawLine(Color(0x33E9C77E), Offset(c.x - r, c.y), Offset(c.x + r, c.y), strokeWidth = 1f)
            val north = Path().apply {
                moveTo(c.x, c.y - r * 0.9f)
                lineTo(c.x - r * 0.22f, c.y)
                lineTo(c.x + r * 0.22f, c.y)
                close()
            }
            drawPath(north, MlnColors.GoldHi)
            val south = Path().apply {
                moveTo(c.x, c.y + r * 0.9f)
                lineTo(c.x - r * 0.22f, c.y)
                lineTo(c.x + r * 0.22f, c.y)
                close()
            }
            drawPath(south, Color(0x997FA8C9))
            val east = Path().apply {
                moveTo(c.x + r * 0.65f, c.y)
                lineTo(c.x, c.y - r * 0.15f)
                lineTo(c.x, c.y + r * 0.15f)
                close()
            }
            drawPath(east, Color(0x99E9C77E))
            val west = Path().apply {
                moveTo(c.x - r * 0.65f, c.y)
                lineTo(c.x, c.y - r * 0.15f)
                lineTo(c.x, c.y + r * 0.15f)
                close()
            }
            drawPath(west, Color(0x99E9C77E))
            drawCircle(MlnColors.GoldDeep, radius = 1.5f, center = c)
        }
        Text(
            "N",
            color = MlnColors.GoldHi,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            fontSize = 7.sp,
            modifier = Modifier.align(Alignment.TopCenter).padding(top = 1.dp),
        )
    }
}

@Composable
private fun MapZoomButton(label: String, fontSize: Int = 18, onClick: () -> Unit) {
    val shape = RoundedCornerShape(12.dp)
    Box(
        modifier = Modifier
            .size(36.dp)
            .clip(shape)
            .background(Brush.verticalGradient(listOf(Color(0xF21B2D3F), Color(0xF209131D))))
            .border(1.dp, MlnColors.Gold.copy(alpha = 0.52f), shape)
            .clickable { onClick() },
        contentAlignment = Alignment.Center,
    ) {
        Text(
            label,
            color = MlnColors.GoldHi,
            fontSize = fontSize.sp,
            fontWeight = FontWeight.Bold,
        )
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
    val provinceName = if (loading) "Loading…" else card?.str("nameAr").orEmpty().ifBlank {
        card?.str("name").orEmpty().ifBlank { provinceId }
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(top = 52.dp, bottom = 60.dp),
        contentAlignment = Alignment.CenterEnd,
    ) {
        GlassPanel(
            modifier = Modifier.width(352.dp).padding(end = 10.dp).heightIn(max = 560.dp),
            corner = 18.dp,
            borderColor = MlnColors.Gold.copy(alpha = 0.50f),
            background = Brush.verticalGradient(
                listOf(Color(0xF214202D), Color(0xF6080F17), Color(0xF4050A10)),
            ),
        ) {
            Column(
                Modifier.padding(16.dp).verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                Brush.verticalGradient(listOf(MlnColors.GoldHi, MlnColors.Gold)),
                            )
                            .border(1.dp, MlnColors.GoldHi.copy(alpha = 0.8f), RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Public,
                            contentDescription = null,
                            tint = MlnColors.OnAccent,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = provinceName,
                            color = MlnColors.GoldHi,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 17.sp,
                            letterSpacing = 0.5.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = "PROVINCE DOSSIER · ${provinceId.uppercase()}",
                            color = MlnColors.InkDim,
                            fontFamily = CapsFont,
                            fontSize = 7.5.sp,
                            letterSpacing = 1.1.sp,
                        )
                    }
                    GhostButton("Close", onClick = onDismiss, height = 30.dp, fontSize = 8.5.sp)
                }
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(
                            Brush.horizontalGradient(
                                listOf(Color.Transparent, MlnColors.Gold.copy(alpha = 0.55f), Color.Transparent),
                            ),
                        ),
                )
                if (loading) {
                    LoadingState("Opening the province dossier…")
                } else if (card != null) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0x66FFFFFF).copy(alpha = 0.06f))
                            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(12.dp))
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(CircleShape)
                                .background(MlnColors.Gold.copy(alpha = 0.12f))
                                .border(1.dp, MlnColors.Gold.copy(alpha = 0.42f), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(owner?.str("flag").orEmpty().ifBlank { "🏳" }, fontSize = 23.sp)
                        }
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = owner?.str("name").orEmpty(),
                                color = MlnColors.GoldHi,
                                fontFamily = CapsFont,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp,
                            )
                            if (owner?.str("nameAr").orEmpty().isNotBlank()) {
                                Text(
                                    text = owner?.str("nameAr").orEmpty(),
                                    color = MlnColors.InkSoft,
                                    fontFamily = QuoteFont,
                                    fontSize = 12.sp,
                                )
                            }
                            Text(
                                text = "Ruler · ${owner?.str("rulerName").orEmpty().ifBlank { "—" }}",
                                color = MlnColors.InkDim,
                                fontFamily = CapsFont,
                                fontSize = 9.sp,
                            )
                        }
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        DossierTile("Terrain", card.str("terrain").ifBlank { "—" }, Modifier.weight(1f))
                        DossierTile("Climate", card.str("climate").ifBlank { "—" }, Modifier.weight(1f))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                        DossierTile("Population", card.optInt("population", 0).toString(), Modifier.weight(1f))
                        DossierTile("Distance", "${data.optInt("distanceKm", 0)} km", Modifier.weight(1f))
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(MlnColors.Gold.copy(alpha = 0.07f))
                            .border(1.dp, MlnColors.Gold.copy(alpha = 0.24f), RoundedCornerShape(10.dp))
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(9.dp),
                    ) {
                        Text(
                            text = "RELATION",
                            color = MlnColors.Gold,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 8.sp,
                            letterSpacing = 1.sp,
                        )
                        Text(
                            text = relation?.str("status").orEmpty().ifBlank { "peace" },
                            color = MlnColors.Cream,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 10.5.sp,
                        )
                        Spacer(Modifier.weight(1f))
                        Text(
                            text = "${relation?.optInt("relation", 0)}",
                            color = MlnColors.GoldHi,
                            fontFamily = QuoteFont,
                            fontSize = 13.sp,
                        )
                    }
                    if (!isSelf && ownerId.isNotBlank()) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            GhostButton(
                                "Message",
                                onClick = { onMessage(ownerId) },
                                modifier = Modifier.weight(1f),
                                height = 34.dp,
                                fontSize = 8.5.sp,
                                icon = Icons.Rounded.Chat,
                            )
                            GhostButton(
                                "Espionage",
                                onClick = { onEspionage(ownerId) },
                                modifier = Modifier.weight(1f),
                                height = 34.dp,
                                fontSize = 8.5.sp,
                                icon = Icons.Rounded.Visibility,
                            )
                        }
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(7.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            GhostButton("Alliance", onClick = {
                                vm.livociaPost("diplomacy/propose", JSONObject().put("targetCountryId", ownerId).put("kind", "alliance")) { _ -> onRefresh() }
                            }, modifier = Modifier.weight(1f), height = 34.dp, fontSize = 8.5.sp)
                            GhostButton("Treaty", onClick = {
                                vm.livociaPost("diplomacy/propose", JSONObject().put("targetCountryId", ownerId).put("kind", "treaty")) { _ -> onRefresh() }
                            }, modifier = Modifier.weight(1f), height = 34.dp, fontSize = 8.5.sp)
                            GhostButton("War", onClick = {
                                vm.livociaPost("diplomacy/propose", JSONObject().put("targetCountryId", ownerId).put("kind", "war").put("announced", true)) { _ -> onRefresh() }
                            }, modifier = Modifier.weight(1f), height = 34.dp, fontSize = 8.5.sp)
                        }
                        PrimaryButton(
                            text = "Plan Attack",
                            onClick = { onAttack(card.str("id").ifBlank { provinceId }) },
                            icon = Icons.Rounded.Shield,
                            height = 40.dp,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    } else {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(MlnColors.Green.copy(alpha = 0.08f))
                                .border(1.dp, MlnColors.Green.copy(alpha = 0.30f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(Modifier.size(6.dp).clip(CircleShape).background(MlnColors.Green))
                            Spacer(Modifier.width(8.dp))
                            Text(
                                "This is your own territory.",
                                color = MlnColors.InkSoft,
                                fontFamily = QuoteFont,
                                fontSize = 12.sp,
                            )
                        }
                    }
                } else {
                    BodyText("Could not load this province.", color = MlnColors.Red, fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
private fun DossierTile(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0x66FFFFFF).copy(alpha = 0.045f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
            .padding(horizontal = 9.dp, vertical = 7.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(
            text = label.uppercase(),
            color = MlnColors.InkDim,
            fontFamily = CapsFont,
            fontSize = 7.5.sp,
            letterSpacing = 0.9.sp,
        )
        Text(
            text = value,
            color = MlnColors.Ink,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 10.5.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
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
            Column(Modifier.fillMaxSize().padding(16.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                Brush.verticalGradient(listOf(MlnColors.GoldHi, MlnColors.Gold)),
                            )
                            .border(1.dp, MlnColors.GoldHi.copy(alpha = 0.8f), RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = sectionIcon(section),
                            contentDescription = null,
                            tint = MlnColors.OnAccent,
                            modifier = Modifier.size(21.dp),
                        )
                    }
                    Spacer(Modifier.width(11.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            title.uppercase(),
                            color = MlnColors.GoldHi,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                            letterSpacing = 1.2.sp,
                        )
                        Text(
                            "MALINES LIVOCIA · 1900",
                            color = MlnColors.InkDim,
                            fontFamily = CapsFont,
                            fontSize = 7.5.sp,
                            letterSpacing = 1.3.sp,
                        )
                    }
                    GhostButton("Close", onClick = onClose, height = 32.dp, fontSize = 9.sp)
                }
                Spacer(Modifier.height(10.dp))
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(
                            Brush.horizontalGradient(
                                listOf(MlnColors.Gold.copy(alpha = 0.65f), MlnColors.Gold.copy(alpha = 0.15f), Color.Transparent),
                            ),
                        ),
                )
                Spacer(Modifier.height(10.dp))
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
