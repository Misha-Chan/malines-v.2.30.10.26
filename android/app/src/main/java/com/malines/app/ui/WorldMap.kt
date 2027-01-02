package com.malines.app.ui

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Lan
import androidx.compose.material.icons.rounded.Map
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.MalinesViewModel
import com.malines.app.data.ClanRelation
import com.malines.app.data.GameClan
import com.malines.app.data.GameSession
import com.malines.app.data.MalinesApi
import com.malines.app.data.MapAssetStore
import com.malines.app.data.MapProvince
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

@Composable
fun GameMapTab(
    vm: MalinesViewModel,
    onOpenActions: () -> Unit,
    onOpenOverview: () -> Unit,
) {
    val state = vm.gameSessionState
    GameContentShell {
        when {
            state.loading && state.session == null -> LoadingState(
                text = "Unfurling the map of Japan…",
                modifier = Modifier.fillMaxSize(),
            )

            state.session == null -> Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                IconBadge(
                    icon = if (state.unsupported) Icons.Rounded.Lan else Icons.Rounded.Map,
                    size = 50.dp,
                )
                Spacer(Modifier.height(11.dp))
                Text(
                    text = if (state.unsupported) "Session endpoint unavailable" else "Map not loaded",
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 16.sp,
                    letterSpacing = 0.7.sp,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(6.dp))
                BodyText(
                    text = state.error
                        ?: "This server has not returned the world map for your Hostaka account yet.",
                    color = MlnColors.InkSoft,
                    fontSize = 13.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.width(430.dp),
                )
                Spacer(Modifier.height(13.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    GhostButton(
                        text = "Leave Session",
                        onClick = { vm.leaveGame() },
                        icon = Icons.AutoMirrored.Rounded.ArrowBack,
                        height = 38.dp,
                    )
                    PrimaryButton(
                        text = "Retry",
                        onClick = { vm.loadGameSession() },
                        icon = Icons.Rounded.Refresh,
                        height = 38.dp,
                        fontSize = 10.sp,
                    )
                }
            }

            state.session.provinces.isEmpty() -> EmptyState(
                icon = Icons.Rounded.Map,
                title = "Map data unavailable",
                body = "The server session loaded, but it did not include province coordinates. Deploy the latest Shogun 1560 server or refresh the session.",
                actionLabel = "Reload Session",
                onAction = { vm.loadGameSession() },
                modifier = Modifier.fillMaxSize(),
            )

            else -> WorldMapContent(
                session = state.session,
                apiBase = vm.activeServer?.connection?.api.orEmpty(),
                onOpenActions = onOpenActions,
                onOpenOverview = onOpenOverview,
            )
        }
    }
}

@Composable
private fun WorldMapContent(
    session: GameSession,
    apiBase: String,
    onOpenActions: () -> Unit,
    onOpenOverview: () -> Unit,
) {
    val hasCountdown = session.world.nextTurnInSeconds >= 0L
    val remaining = rememberTurnCountdown(
        key = "${session.world.turn}:${session.world.nextTurnInSeconds}",
        initialSeconds = session.world.nextTurnInSeconds,
    )
    val provinceById = remember(session.provinces) { session.provinces.associateBy { it.id } }
    var selectedId by remember {
        mutableStateOf(initialProvinceId(session))
    }
    LaunchedEffect(session.provinces) {
        if (provinceById[selectedId] == null) {
            selectedId = initialProvinceId(session)
        }
    }
    val selected = provinceById[selectedId] ?: session.provinces.firstOrNull()

    Row(
        modifier = Modifier.fillMaxSize().padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(
            modifier = Modifier.weight(1.58f).fillMaxHeight(),
        ) {
            MapCommandHeader(
                session = session,
                remainingSeconds = remaining,
                hasCountdown = hasCountdown,
            )
            Spacer(Modifier.height(9.dp))
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, MlnColors.Line, RoundedCornerShape(14.dp)),
            ) {
                JapanMap(
                    session = session,
                    apiBase = apiBase,
                    selectedId = selected?.id.orEmpty(),
                    onSelect = { selectedId = it },
                )
                MapInstructionChip(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(10.dp),
                )
            }
        }

        Column(
            modifier = Modifier
                .weight(0.94f)
                .fillMaxHeight()
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(9.dp),
        ) {
            if (selected != null) {
                SelectedProvincePanel(
                    session = session,
                    province = selected,
                    onOpenActions = onOpenActions,
                    onOpenOverview = onOpenOverview,
                )
            }
            ClanLedger(
                session = session,
                selectedProvince = selected,
                onSelectProvince = { selectedId = it },
            )
        }
    }
}

@Composable
private fun rememberTurnCountdown(key: String, initialSeconds: Long): Long {
    var remaining by remember(key) {
        mutableLongStateOf(initialSeconds.coerceAtLeast(0L))
    }
    LaunchedEffect(key) {
        remaining = initialSeconds.coerceAtLeast(0L)
        while (remaining > 0L) {
            delay(1000L)
            remaining = (remaining - 1L).coerceAtLeast(0L)
        }
    }
    return remaining
}

private fun initialProvinceId(session: GameSession): String {
    val own = session.provinces.filter { it.clanId == session.player.stateId }
    val preferred = own.firstOrNull { it.capital } ?: own.firstOrNull()
    if (preferred != null) return preferred.id
    val firstClanCapital = session.clans.firstOrNull()?.capitalId
    if (firstClanCapital != null && session.provinces.any { it.id == firstClanCapital }) {
        return firstClanCapital
    }
    return session.provinces.firstOrNull()?.id.orEmpty()
}

@Composable
private fun MapCommandHeader(
    session: GameSession,
    remainingSeconds: Long,
    hasCountdown: Boolean,
) {
    val playerClan = session.clans.firstOrNull { it.id == session.player.stateId }
    val clanColor = parseClanColor(playerClan?.color ?: session.provinces.firstOrNull { it.clanId == session.player.stateId }?.color ?: "")
    val crest = playerClan?.crest.orEmpty().ifBlank {
        session.provinces.firstOrNull { it.clanId == session.player.stateId }?.crest.orEmpty()
    }.ifBlank { session.player.stateName.take(1) }.ifBlank { "?" }
    val clanTitle = playerClan?.name ?: session.player.stateName.ifBlank { "No clan" }
    val subtitle = listOfNotNull(
        playerClan?.daimyo?.takeIf { it.isNotBlank() },
        playerClan?.provinces?.let { "$it provinces" },
        playerClan?.strength?.let { "Strength $it" },
        session.player.role.takeIf { it.isNotBlank() && it != "guest" }?.replaceFirstChar { it.uppercase() },
    ).joinToString(" · ").ifBlank {
        if (session.player.stateId.isBlank()) "Join a clan to command armies" else "Clan command"
    }

    GlassPanel(
        modifier = Modifier.fillMaxWidth(),
        corner = 13.dp,
        borderColor = MlnColors.Line,
        background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.85f), MlnColors.BgDeep.copy(alpha = 0.78f))),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(clanColor.copy(alpha = 0.22f))
                    .border(1.5.dp, clanColor.copy(alpha = 0.85f), RoundedCornerShape(11.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = crest,
                    color = lerp(clanColor, Color.White, 0.45f),
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 19.sp,
                )
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Kicker(
                    text = if (session.player.stateId.isNotBlank()) "Clan Command" else "Clan Required",
                    color = MlnColors.Gold,
                    fontSize = 8.sp,
                )
                Text(
                    text = clanTitle,
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp,
                    letterSpacing = 0.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                BodyText(
                    text = subtitle,
                    color = MlnColors.InkSoft,
                    fontSize = 11.sp,
                    maxLines = 1,
                )
            }
            MiniStat(
                label = "Season",
                value = session.world.time.ifBlank { "—" },
                modifier = Modifier.width(112.dp),
            )
            Spacer(Modifier.width(6.dp))
            MiniStat(
                label = "Next Turn",
                value = when {
                    !hasCountdown -> "—"
                    remainingSeconds <= 0L -> "Due now"
                    else -> formatCountdown(remainingSeconds)
                },
                valueColor = if (remainingSeconds in 1..300 && hasCountdown) MlnColors.Amber else MlnColors.Ink,
                modifier = Modifier.width(88.dp),
            )
            Spacer(Modifier.width(6.dp))
            MiniStat(
                label = "World",
                value = "${session.clans.size.coerceAtLeast(session.world.aliveClans)} clans",
                modifier = Modifier.width(82.dp),
            )
        }
    }
}

private fun formatCountdown(totalSeconds: Long): String {
    val safe = totalSeconds.coerceAtLeast(0L)
    val minutes = safe / 60L
    val seconds = safe % 60L
    return "%02d:%02d".format(minutes, seconds)
}

@Composable
private fun MapInstructionChip(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(MlnColors.Panel.copy(alpha = 0.8f))
            .border(1.dp, MlnColors.Line, RoundedCornerShape(50))
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = Icons.Rounded.Map,
            contentDescription = null,
            tint = MlnColors.Gold,
            modifier = Modifier.size(12.dp),
        )
        Spacer(Modifier.width(5.dp))
        Text(
            text = "Pinch to zoom · drag to pan · tap a province",
            color = MlnColors.InkSoft,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.sp,
            letterSpacing = 0.55.sp,
            maxLines = 1,
        )
    }
}

@Composable
private fun JapanMap(
    session: GameSession,
    apiBase: String,
    selectedId: String,
    onSelect: (String) -> Unit,
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val textMeasurer = rememberTextMeasurer()
    val assetStore = remember(context) { MapAssetStore(context, MalinesApi()) }
    val assetKey = "${session.mapAsset?.sha256.orEmpty()}|${session.mapAsset?.path.orEmpty()}|$apiBase"
    var geoData by remember(assetKey) { mutableStateOf<JapanGeoData?>(null) }
    var geoLoaded by remember(assetKey) { mutableStateOf(false) }
    LaunchedEffect(assetKey) {
        geoLoaded = false
        val raw = assetStore.loadGeometryJson(apiBase, session.mapAsset)
        geoData = raw?.let(::parseJapanGeoData)
        geoLoaded = true
    }
    val zoomState = remember { mutableFloatStateOf(MIN_MAP_ZOOM) }
    val offsetState = remember { mutableStateOf(Offset.Zero) }
    val tapTracker = remember { TapTracker() }
    val playerClanId = session.player.stateId

    val labelStyle = remember {
        TextStyle(
            color = Color(0xFFE4ECEF),
            fontSize = 7.4.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            shadow = Shadow(Color(0xD9000000), Offset(0f, 1.2f), 3.2f),
        )
    }
    val ownLabelStyle = remember {
        TextStyle(
            color = MlnColors.GoldHi,
            fontSize = 8.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            shadow = Shadow(Color(0xE6000000), Offset(0f, 1.2f), 3.5f),
        )
    }
    val selectedLabelStyle = remember {
        TextStyle(
            color = Color(0xFFFFF3DC),
            fontSize = 9.2.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.35.sp,
            shadow = Shadow(Color(0xE6000000), Offset(0f, 1.2f), 3.5f),
        )
    }
    val subLabelStyle = remember {
        TextStyle(
            color = Color(0xFFC8D3D9),
            fontSize = 6.4.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Medium,
            shadow = Shadow(Color(0xD9000000), Offset(0f, 1f), 2.5f),
        )
    }
    val selectedSubLabelStyle = remember {
        subLabelStyle.copy(color = MlnColors.GoldHi.copy(alpha = 0.92f))
    }
    val crestStyle = remember {
        TextStyle(
            color = Color.White,
            fontSize = 9.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.Center,
        )
    }
    val seaLabelStyle = remember {
        TextStyle(
            color = Color(0xFF8CB9D9).copy(alpha = 0.25f),
            fontSize = 8.4.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 2.4.sp,
            textAlign = TextAlign.Center,
        )
    }
    val compassStyle = remember {
        TextStyle(
            color = MlnColors.GoldHi,
            fontSize = 7.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
        )
    }
    val scaleStyle = remember {
        TextStyle(
            color = MlnColors.InkSoft.copy(alpha = 0.8f),
            fontSize = 6.5.sp,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.5.sp,
        )
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val widthPx = constraints.maxWidth.toFloat()
        val heightPx = constraints.maxHeight.toFloat()
        val paddingPx = with(density) { 17.dp.toPx() }
        val geometry = remember(geoData, session.provinces, widthPx, heightPx, paddingPx) {
            geoData?.let { buildMapGeometry(it, session.provinces, widthPx, heightPx, paddingPx) }
        }
        LaunchedEffect(geometry, widthPx, heightPx) {
            if (geometry != null) {
                offsetState.value = clampMapOffset(
                    offset = offsetState.value,
                    zoom = zoomState.floatValue,
                    width = widthPx,
                    height = heightPx,
                    bounds = geometry.baseBounds,
                )
            }
        }

        if (geometry == null || geoData == null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF07141C)),
                contentAlignment = Alignment.Center,
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = if (!geoLoaded) "Downloading world map asset…" else "Map asset unavailable",
                        color = if (geoLoaded) MlnColors.Amber else MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 11.sp,
                    )
                    if (geoLoaded) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "The server did not publish a valid map asset for this world.",
                            color = MlnColors.InkSoft,
                            fontFamily = CapsFont,
                            fontSize = 8.5.sp,
                        )
                    }
                }
            }
        } else {
            fun updateTransform(centroid: Offset, zoomChange: Float, pan: Offset) {
                val currentZoom = zoomState.floatValue
                val currentOffset = offsetState.value
                val targetZoom = (currentZoom * zoomChange).coerceIn(MIN_MAP_ZOOM, MAX_MAP_ZOOM)
                val center = Offset(widthPx / 2f, heightPx / 2f)
                val baseX = (centroid.x - currentOffset.x - center.x) / currentZoom + center.x
                val baseY = (centroid.y - currentOffset.y - center.y) / currentZoom + center.y
                val targetOffset = Offset(
                    centroid.x + pan.x - center.x - (baseX - center.x) * targetZoom,
                    centroid.y + pan.y - center.y - (baseY - center.y) * targetZoom,
                )
                zoomState.floatValue = targetZoom
                offsetState.value = clampMapOffset(targetOffset, targetZoom, widthPx, heightPx, geometry.baseBounds)
            }

            Canvas(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(geometry) {
                        awaitEachGesture {
                            val down = awaitFirstDown(requireUnconsumed = false)
                            var moved = false
                            var transforming = false
                            var totalPan = Offset.Zero
                            var lastUptime = down.uptimeMillis
                            while (true) {
                                val event = awaitPointerEvent()
                                event.changes.firstOrNull()?.let { lastUptime = it.uptimeMillis }
                                val pressed = event.changes.filter { it.pressed }
                                if (pressed.isEmpty()) break
                                if (pressed.size >= 2) {
                                    transforming = true
                                    moved = true
                                    val zoomChange = event.calculateZoom()
                                    val pan = event.calculatePan()
                                    val centroid = event.calculateCentroid(useCurrent = false)
                                    if (zoomChange != 1f || pan != Offset.Zero) {
                                        updateTransform(centroid, zoomChange, pan)
                                        event.changes.forEach { change ->
                                            if (change.position != change.previousPosition) change.consume()
                                        }
                                    }
                                } else {
                                    val change = pressed.first()
                                    val delta = change.position - change.previousPosition
                                    if (!transforming) {
                                        totalPan += delta
                                        if (!moved && totalPan.getDistance() > viewConfiguration.touchSlop) moved = true
                                    }
                                    if (moved && delta != Offset.Zero) {
                                        offsetState.value = clampMapOffset(
                                            offset = offsetState.value + delta,
                                            zoom = zoomState.floatValue,
                                            width = widthPx,
                                            height = heightPx,
                                            bounds = geometry.baseBounds,
                                        )
                                        change.consume()
                                    }
                                }
                            }
                            if (!moved && lastUptime - down.uptimeMillis < 550L) {
                                val now = System.currentTimeMillis()
                                val isDoubleTap = now - tapTracker.lastTime in 40L..340L &&
                                    (down.position - tapTracker.lastPosition).getDistance() <= 42.dp.toPx()
                                val hit = findProvinceAt(
                                    screenPoint = down.position,
                                    geometry = geometry,
                                    zoom = zoomState.floatValue,
                                    offset = offsetState.value,
                                    width = widthPx,
                                    height = heightPx,
                                    tolerancePx = 18.dp.toPx(),
                                )
                                if (hit != null) onSelect(hit)
                                if (isDoubleTap) {
                                    updateTransform(down.position, 1.85f, Offset.Zero)
                                    tapTracker.lastTime = 0L
                                } else {
                                    tapTracker.lastTime = now
                                    tapTracker.lastPosition = down.position
                                }
                            }
                        }
                    },
            ) {
                val zoom = zoomState.floatValue
                val panOffset = offsetState.value
                val center = Offset(size.width / 2f, size.height / 2f)
                val dp = 1.dp.toPx()
                val canvas = drawContext.canvas

                drawRect(
                    brush = Brush.linearGradient(
                        colors = listOf(
                            Color(0xFF06161F),
                            Color(0xFF0A2430),
                            Color(0xFF071923),
                            Color(0xFF05121A),
                        ),
                        start = Offset.Zero,
                        end = Offset(size.width, size.height),
                    ),
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0x334A8AA5), Color(0x00000000)),
                        center = Offset(size.width * 0.55f, size.height * 0.5f),
                        radius = size.maxDimension * 0.58f,
                    ),
                    radius = size.maxDimension * 0.58f,
                    center = Offset(size.width * 0.55f, size.height * 0.5f),
                )

                fun screenOf(base: Offset): Offset = Offset(
                    x = (base.x - center.x) * zoom + center.x + panOffset.x,
                    y = (base.y - center.y) * zoom + center.y + panOffset.y,
                )

                val tx = center.x + panOffset.x - center.x * zoom
                val ty = center.y + panOffset.y - center.y * zoom
                canvas.save()
                canvas.translate(tx, ty)
                canvas.scale(zoom, zoom)

                // Nautical graticule, rendered beneath the landmass.
                val gridColor = Color(0xFF8CB9D9).copy(alpha = 0.06f)
                geometry.graticule.forEach { (start, end) ->
                    drawLine(gridColor, start, end, strokeWidth = 0.8.dp.toPx() / zoom)
                }

                // Soft drop halo around the islands.
                drawPath(
                    path = geometry.coastPath,
                    color = Color(0x66010609),
                    style = Stroke(width = 7.dp.toPx() / zoom, join = StrokeJoin.Round),
                )

                // Ezo (Hokkaido) remains neutral in 1560.
                drawPath(geometry.neutralPath, color = Color(0xFF1B2B31))
                drawPath(
                    path = geometry.neutralPath,
                    color = Color(0xFF4C636C),
                    style = Stroke(width = 1.15.dp.toPx() / zoom, join = StrokeJoin.Round),
                )

                geometry.sites.forEach { site ->
                    val own = playerClanId.isNotBlank() && site.province.clanId == playerClanId
                    val selected = site.province.id == selectedId
                    val alpha = when {
                        selected -> 0.84f
                        own -> 0.70f
                        else -> 0.56f
                    }
                    drawPath(site.path, color = site.color.copy(alpha = alpha))
                }
                geometry.sites.forEach { site ->
                    val own = playerClanId.isNotBlank() && site.province.clanId == playerClanId
                    drawPath(
                        path = site.path,
                        color = if (own) Color(0xDD071014) else Color(0xC2071014),
                        style = Stroke(
                            width = (if (own) 1.25.dp else 1.dp).toPx() / zoom,
                            join = StrokeJoin.Round,
                        ),
                    )
                }

                // Neighbour routes from the selected province.
                val selectedSite = geometry.siteById[selectedId]
                if (selectedSite != null) {
                    val routeEffect = PathEffect.dashPathEffect(
                        floatArrayOf(5.dp.toPx() / zoom, 4.dp.toPx() / zoom),
                        0f,
                    )
                    selectedSite.province.adjacent.forEach { neighborId ->
                        val neighbor = geometry.siteById[neighborId] ?: return@forEach
                        drawLine(
                            color = Color(0xFFE7C98F).copy(alpha = 0.62f),
                            start = selectedSite.anchor,
                            end = neighbor.anchor,
                            strokeWidth = 1.35.dp.toPx() / zoom,
                            cap = StrokeCap.Round,
                            pathEffect = routeEffect,
                        )
                    }
                }

                // Crisp shoreline over the province partitions.
                drawPath(
                    path = geometry.coastPath,
                    color = Color(0xFFC9D6D8).copy(alpha = 0.85f),
                    style = Stroke(width = 1.35.dp.toPx() / zoom, join = StrokeJoin.Round),
                )

                if (selectedSite != null) {
                    drawPath(
                        path = selectedSite.path,
                        color = MlnColors.GoldHi.copy(alpha = 0.24f),
                        style = Stroke(width = 5.dp.toPx() / zoom, join = StrokeJoin.Round),
                    )
                    drawPath(
                        path = selectedSite.path,
                        color = MlnColors.GoldHi.copy(alpha = 0.96f),
                        style = Stroke(width = 2.2.dp.toPx() / zoom, join = StrokeJoin.Round),
                    )
                }

                canvas.restore()

                // Sea and land labels are supplied by the server map asset.
                geometry.seaLabels.forEach { label ->
                    val pos = screenOf(label.point)
                    if (pos.x in -140.dp.toPx()..(size.width + 140.dp.toPx()) &&
                        pos.y in -40.dp.toPx()..(size.height + 40.dp.toPx())
                    ) {
                        val style = if (label.kind == "land") {
                            seaLabelStyle.copy(
                                color = Color(0xFFC6D2D2).copy(alpha = 0.38f),
                                letterSpacing = 1.6.sp,
                            )
                        } else {
                            seaLabelStyle
                        }
                        val layout = textMeasurer.measure(label.text, style)
                        drawText(
                            textLayoutResult = layout,
                            topLeft = Offset(
                                pos.x - layout.size.width / 2f,
                                pos.y - layout.size.height / 2f,
                            ),
                        )
                    }
                }

                val hasClan = playerClanId.isNotBlank()
                geometry.sites.forEach { site ->
                    val p = screenOf(site.anchor)
                    if (p.x < -40 * dp || p.x > size.width + 40 * dp || p.y < -40 * dp || p.y > size.height + 40 * dp) {
                        return@forEach
                    }
                    val isSelected = site.province.id == selectedId
                    val capital = site.province.capital
                    if (isSelected) {
                        drawCircle(
                            color = MlnColors.GoldHi.copy(alpha = 0.18f),
                            radius = 14.dp.toPx(),
                            center = p,
                        )
                        drawCircle(
                            color = MlnColors.GoldHi.copy(alpha = 0.92f),
                            radius = 11.5.dp.toPx(),
                            center = p,
                            style = Stroke(width = 1.6.dp.toPx()),
                        )
                    }
                    if (capital) {
                        if (isSelected || zoom >= 1.65f) {
                            val badgeRadius = 8.dp.toPx()
                            drawCircle(
                                color = Color(0xFF091218),
                                radius = badgeRadius + 1.5.dp.toPx(),
                                center = p,
                            )
                            drawCircle(
                                color = site.color.copy(alpha = 0.22f),
                                radius = badgeRadius,
                                center = p,
                            )
                            drawCircle(
                                color = site.color,
                                radius = badgeRadius,
                                center = p,
                                style = Stroke(width = 1.5.dp.toPx()),
                            )
                            val crest = site.province.crest.ifBlank { site.province.name.take(1) }
                            val layout = textMeasurer.measure(
                                crest,
                                crestStyle.copy(color = lerp(site.color, Color.White, 0.55f)),
                            )
                            drawText(
                                textLayoutResult = layout,
                                topLeft = Offset(
                                    p.x - layout.size.width / 2f,
                                    p.y - layout.size.height / 2f,
                                ),
                            )
                        } else {
                            drawPath(
                                path = starPath(p, 6.6.dp.toPx(), 2.8.dp.toPx()),
                                color = Color.Black.copy(alpha = 0.62f),
                            )
                            drawPath(
                                path = starPath(p, 5.5.dp.toPx(), 2.2.dp.toPx()),
                                color = MlnColors.GoldHi,
                            )
                        }
                    } else {
                        drawCircle(
                            color = Color.Black.copy(alpha = 0.55f),
                            radius = 2.6.dp.toPx(),
                            center = p,
                        )
                        drawCircle(
                            color = lerp(site.color, Color.White, 0.55f),
                            radius = 1.9.dp.toPx(),
                            center = p,
                        )
                    }
                }

                // Province name plates, laid out by priority with collision avoidance.
                val placedLabels = ArrayList<Rect>()
                val sortedSites = geometry.sites.sortedWith(
                    compareByDescending<MapSite> { it.province.id == selectedId }
                        .thenByDescending { hasClan && it.province.clanId == playerClanId }
                        .thenByDescending { it.baseArea },
                )
                val horizontalPad = 3.dp.toPx()
                val verticalPad = 1.5.dp.toPx()
                val iconSize = 6.5.dp.toPx()
                val iconGap = 3.dp.toPx()
                val edgeGuard = 1.dp.toPx()

                for (site in sortedSites) {
                    val p = screenOf(site.anchor)
                    val isSelected = site.province.id == selectedId
                    val own = hasClan && site.province.clanId == playerClanId
                    val capital = site.province.capital
                    val showTroops = isSelected || own || zoom >= 1.7f
                    val name = site.province.name.ifBlank { site.province.id }
                    val nameStyle = when {
                        isSelected -> selectedLabelStyle
                        own -> ownLabelStyle
                        else -> labelStyle
                    }
                    val nameLayout = textMeasurer.measure(name, nameStyle)
                    val subText = if (showTroops) "${formatTroopsShort(site.province.troops)} troops" else ""
                    val subLayout = if (subText.isNotEmpty()) {
                        textMeasurer.measure(
                            subText,
                            if (isSelected) selectedSubLabelStyle else subLabelStyle,
                        )
                    } else {
                        null
                    }
                    val terrain = site.province.terrain.lowercase()
                    val hasTerrainIcon = terrain == "mountains" || terrain == "hills" || terrain == "plains"
                    val textWidth = maxOf(
                        nameLayout.size.width.toFloat(),
                        subLayout?.size?.width?.toFloat() ?: 0f,
                    )
                    val contentWidth = textWidth + if (hasTerrainIcon) iconSize + iconGap else 0f
                    val nameHeight = nameLayout.size.height.toFloat()
                    val subHeight = subLayout?.size?.height?.toFloat() ?: 0f
                    val contentHeight = nameHeight + subHeight
                    val markerReach = when {
                        isSelected -> 13.5.dp.toPx()
                        capital -> if (zoom >= 1.65f) 10.dp.toPx() else 7.dp.toPx()
                        else -> 4.dp.toPx()
                    }
                    val rawLeft = p.x - contentWidth / 2f - horizontalPad
                    val rawTop = p.y + markerReach + 2.dp.toPx()
                    val rect = Rect(
                        left = rawLeft,
                        top = rawTop - verticalPad,
                        right = rawLeft + contentWidth + horizontalPad * 2f,
                        bottom = rawTop + contentHeight + verticalPad,
                    )
                    if (!isSelected) {
                        if (rect.left < edgeGuard || rect.top < edgeGuard ||
                            rect.right > size.width - edgeGuard || rect.bottom > size.height - edgeGuard
                        ) {
                            continue
                        }
                        if (placedLabels.any { it.overlaps(rect) }) continue
                    } else if (rect.right < 0f || rect.left > size.width || rect.bottom < 0f || rect.top > size.height) {
                        continue
                    }
                    placedLabels.add(rect)

                    val pillColor = when {
                        isSelected -> Color(0xF0081218)
                        own -> Color(0xB30A151C)
                        else -> Color(0x8A060D12)
                    }
                    val corner = CornerRadius(4.dp.toPx(), 4.dp.toPx())
                    drawRoundRect(
                        color = pillColor,
                        topLeft = Offset(rect.left, rect.top),
                        size = Size(rect.width, rect.height),
                        cornerRadius = corner,
                    )
                    if (isSelected) {
                        drawRoundRect(
                            color = MlnColors.GoldHi.copy(alpha = 0.75f),
                            topLeft = Offset(rect.left, rect.top),
                            size = Size(rect.width, rect.height),
                            cornerRadius = corner,
                            style = Stroke(width = 1.dp.toPx()),
                        )
                    } else if (own) {
                        drawRoundRect(
                            color = site.color.copy(alpha = 0.6f),
                            topLeft = Offset(rect.left, rect.top),
                            size = Size(rect.width, rect.height),
                            cornerRadius = corner,
                            style = Stroke(width = 0.9.dp.toPx()),
                        )
                    }

                    val contentLeft = rect.left + horizontalPad
                    val contentTop = rawTop
                    val textLeft = contentLeft + if (hasTerrainIcon) iconSize + iconGap else 0f
                    val nameCenterY = contentTop + nameHeight / 2f
                    if (hasTerrainIcon) {
                        drawTerrainMark(
                            terrain = terrain,
                            center = Offset(contentLeft + iconSize / 2f, nameCenterY),
                            size = iconSize,
                            color = when {
                                isSelected -> MlnColors.GoldHi
                                own -> MlnColors.Gold
                                else -> Color(0xFFCBD7DE).copy(alpha = 0.9f)
                            },
                        )
                    }
                    drawText(
                        textLayoutResult = nameLayout,
                        topLeft = Offset(
                            textLeft + (textWidth - nameLayout.size.width) / 2f,
                            contentTop,
                        ),
                    )
                    if (subLayout != null) {
                        drawText(
                            textLayoutResult = subLayout,
                            topLeft = Offset(
                                textLeft + (textWidth - subLayout.size.width) / 2f,
                                contentTop + nameHeight,
                            ),
                        )
                    }
                }

                drawCompass(
                    center = Offset(30.dp.toPx(), 30.dp.toPx()),
                    radius = 12.5.dp.toPx(),
                    measurer = textMeasurer,
                    labelStyle = compassStyle,
                )
                val pixelsPerKm = geometry.pixelsPerWorldUnit * zoom / 111.32f
                drawScaleBar(
                    right = size.width - 16.dp.toPx(),
                    bottom = size.height - 16.dp.toPx(),
                    pixelsPerKm = pixelsPerKm,
                    measurer = textMeasurer,
                    labelStyle = scaleStyle,
                )
            }

            Column(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = String.format(java.util.Locale.US, "%.1f×", zoomState.floatValue),
                    color = MlnColors.GoldHi.copy(alpha = 0.9f),
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 7.sp,
                    letterSpacing = 0.4.sp,
                )
                MapZoomButton(
                    label = "+",
                    enabled = zoomState.floatValue < MAX_MAP_ZOOM - 0.01f,
                    onClick = {
                        updateTransform(
                            centroid = Offset(widthPx / 2f, heightPx / 2f),
                            zoomChange = 1.45f,
                            pan = Offset.Zero,
                        )
                    },
                )
                MapZoomButton(
                    label = "−",
                    enabled = zoomState.floatValue > MIN_MAP_ZOOM + 0.01f,
                    onClick = {
                        updateTransform(
                            centroid = Offset(widthPx / 2f, heightPx / 2f),
                            zoomChange = 1f / 1.45f,
                            pan = Offset.Zero,
                        )
                    },
                )
                MapZoomButton(
                    label = "FIT",
                    onClick = {
                        zoomState.floatValue = MIN_MAP_ZOOM
                        offsetState.value = clampMapOffset(
                            offset = Offset.Zero,
                            zoom = MIN_MAP_ZOOM,
                            width = widthPx,
                            height = heightPx,
                            bounds = geometry.baseBounds,
                        )
                    },
                )
            }
        }
    }
}

@Composable
private fun MapZoomButton(
    label: String,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(8.dp)
    Box(
        modifier = Modifier
            .size(29.dp)
            .clip(shape)
            .background(MlnColors.Panel.copy(alpha = 0.85f))
            .border(
                width = 1.dp,
                color = if (enabled) Color(0x4D8CA4AE) else Color(0x228CA4AE),
                shape = shape,
            )
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            color = if (enabled) MlnColors.GoldHi else MlnColors.InkDim.copy(alpha = 0.45f),
            fontFamily = CapsFont,
            fontWeight = FontWeight.Bold,
            fontSize = if (label.length > 1) 6.sp else 16.sp,
            letterSpacing = if (label.length > 1) 0.4.sp else 0.sp,
            maxLines = 1,
        )
    }
}

@Composable
private fun SelectedProvincePanel(
    session: GameSession,
    province: MapProvince,
    onOpenActions: () -> Unit,
    onOpenOverview: () -> Unit,
) {
    val own = session.player.stateId.isNotBlank() && province.clanId == session.player.stateId
    val relation = session.relations.firstOrNull { it.clanId == province.clanId }
    val clanColor = parseClanColor(province.color)
    val provinceById = remember(session.provinces) { session.provinces.associateBy { it.id } }
    val neighborNames = province.adjacent.mapNotNull { id ->
        val neighbor = provinceById[id] ?: return@mapNotNull null
        neighbor.name.ifBlank { neighbor.id }
    }
    val hasClan = session.player.stateId.isNotBlank()

    GlassPanel(
        modifier = Modifier.fillMaxWidth(),
        corner = 13.dp,
        borderColor = clanColor.copy(alpha = 0.35f),
        background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.85f), MlnColors.BgDeep.copy(alpha = 0.78f))),
    ) {
        Column(Modifier.fillMaxWidth().padding(13.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(clanColor.copy(alpha = 0.22f))
                        .border(1.5.dp, clanColor.copy(alpha = 0.85f), RoundedCornerShape(11.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = province.crest.ifBlank { province.clanName.take(1) },
                        color = lerp(clanColor, Color.White, 0.45f),
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 19.sp,
                    )
                }
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Kicker(
                        text = "${province.region} · ${province.terrain.replaceFirstChar { it.uppercase() }}" +
                            if (province.capital) " · Capital" else "",
                        color = MlnColors.Gold,
                        fontSize = 8.sp,
                    )
                    Text(
                        text = province.name,
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        letterSpacing = 0.5.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    BodyText(
                        text = listOfNotNull(
                            province.nameAr.takeIf { it.isNotBlank() },
                            if (province.coastal) "Coastal" else "Inland",
                            "${province.troops} troops",
                        ).joinToString(" · "),
                        color = MlnColors.InkSoft,
                        fontSize = 11.sp,
                        maxLines = 1,
                    )
                }
                ProvinceRelationPill(
                    own = own,
                    relation = relation,
                    hasClan = hasClan,
                )
            }

            Spacer(Modifier.height(9.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(clanColor),
                )
                Spacer(Modifier.width(6.dp))
                BodyText(
                    text = "${province.clanName.ifBlank { province.clanId }}  ·  ${province.daimyo}".trim(),
                    color = MlnColors.Ink,
                    fontSize = 12.sp,
                    maxLines = 1,
                    modifier = Modifier.weight(1f),
                )
                if (province.capital) {
                    Text(
                        text = "CAPITAL",
                        color = MlnColors.Gold,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 7.5.sp,
                        letterSpacing = 0.9.sp,
                    )
                }
            }

            Spacer(Modifier.height(9.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                MiniStat("Troops", province.troops.toString(), Modifier.weight(1f))
                MiniStat("Ashigaru", province.ashigaru.toString(), Modifier.weight(1f))
                MiniStat("Samurai", province.samurai.toString(), Modifier.weight(1f))
            }
            Spacer(Modifier.height(5.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                MiniStat("Cavalry", province.cavalry.toString(), Modifier.weight(1f))
                MiniStat("Matchlock", province.matchlock.toString(), Modifier.weight(1f))
                MiniStat("Population", province.population.toString(), Modifier.weight(1f))
            }

            Spacer(Modifier.height(9.dp))
            Kicker("Province Works", color = MlnColors.InkDim, fontSize = 8.sp)
            Spacer(Modifier.height(5.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                MiniStat("Farms", province.farms.toString(), Modifier.weight(1f))
                MiniStat("Markets", province.markets.toString(), Modifier.weight(1f))
                MiniStat("Castle", province.castle.toString(), Modifier.weight(1f))
                MiniStat("Dojo", province.dojo.toString(), Modifier.weight(1f))
                MiniStat("Port", province.port.toString(), Modifier.weight(1f))
            }

            Spacer(Modifier.height(9.dp))
            Kicker("Connected Provinces", color = MlnColors.InkDim, fontSize = 8.sp)
            Spacer(Modifier.height(3.dp))
            BodyText(
                text = neighborNames.take(8).joinToString(" · ").ifBlank { "No land or sea routes recorded." },
                color = MlnColors.InkSoft,
                fontSize = 11.5.sp,
                maxLines = 3,
            )

            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PrimaryButton(
                    text = when {
                        !hasClan -> "Join a Clan"
                        own -> "Issue Orders"
                        else -> "Open Orders"
                    },
                    onClick = onOpenActions,
                    icon = Icons.Rounded.Bolt,
                    height = 36.dp,
                    fontSize = 9.sp,
                    modifier = Modifier.weight(1f),
                )
                GhostButton(
                    text = "Overview",
                    onClick = onOpenOverview,
                    height = 36.dp,
                    fontSize = 9.sp,
                )
            }
        }
    }
}

@Composable
private fun ProvinceRelationPill(
    own: Boolean,
    relation: ClanRelation?,
    hasClan: Boolean,
) {
    val (label, color) = when {
        own -> "Your province" to MlnColors.Green
        !hasClan -> "Clan needed" to MlnColors.InkDim
        relation?.status == "war" -> "At war" to MlnColors.Red
        relation?.status == "alliance" -> "Allied" to MlnColors.Blue
        relation?.status == "truce" -> "Truce" to MlnColors.Amber
        else -> "At peace" to MlnColors.InkSoft
    }
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(color.copy(alpha = 0.12f))
            .border(1.dp, color.copy(alpha = 0.4f), RoundedCornerShape(50))
            .padding(horizontal = 8.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(5.dp).clip(CircleShape).background(color))
        Spacer(Modifier.width(5.dp))
        Text(
            text = label.uppercase(),
            color = color,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 7.5.sp,
            letterSpacing = 0.7.sp,
            maxLines = 1,
        )
    }
}

@Composable
private fun ClanLedger(
    session: GameSession,
    selectedProvince: MapProvince?,
    onSelectProvince: (String) -> Unit,
) {
    if (session.clans.isEmpty()) return
    GlassPanel(
        modifier = Modifier.fillMaxWidth(),
        corner = 13.dp,
        borderColor = MlnColors.Line,
        background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.7f))),
    ) {
        Column(Modifier.fillMaxWidth().padding(13.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Rounded.Groups,
                    contentDescription = null,
                    tint = MlnColors.Gold,
                    modifier = Modifier.size(14.dp),
                )
                Spacer(Modifier.width(6.dp))
                Kicker("Great Clans", color = MlnColors.Gold, fontSize = 8.5.sp)
                Spacer(Modifier.weight(1f))
                Text(
                    text = "${session.clans.size} houses",
                    color = MlnColors.InkDim,
                    fontFamily = CapsFont,
                    fontSize = 8.sp,
                    letterSpacing = 0.7.sp,
                )
            }
            Spacer(Modifier.height(7.dp))
            session.clans.forEach { clan ->
                ClanLedgerRow(
                    clan = clan,
                    isPlayer = clan.id == session.player.stateId,
                    isSelected = selectedProvince?.clanId == clan.id,
                    hasCapital = session.provinces.any { it.id == clan.capitalId },
                    onSelect = { onSelectProvince(clan.capitalId) },
                )
                Spacer(Modifier.height(4.dp))
            }
        }
    }
}

@Composable
private fun ClanLedgerRow(
    clan: GameClan,
    isPlayer: Boolean,
    isSelected: Boolean,
    hasCapital: Boolean,
    onSelect: () -> Unit,
) {
    val color = parseClanColor(clan.color)
    val shape = RoundedCornerShape(10.dp)
    val background = when {
        isPlayer -> color.copy(alpha = 0.15f)
        isSelected -> MlnColors.Panel.copy(alpha = 0.4f)
        else -> MlnColors.BgDeep.copy(alpha = 0.2f)
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(background)
            .border(
                width = 1.dp,
                color = if (isPlayer || isSelected) color.copy(alpha = 0.48f) else MlnColors.LineSoft,
                shape = shape,
            )
            .clickable(enabled = hasCapital, onClick = onSelect)
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(25.dp)
                .clip(RoundedCornerShape(7.dp))
                .background(color.copy(alpha = 0.24f))
                .border(1.dp, color.copy(alpha = 0.72f), RoundedCornerShape(7.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = clan.crest.ifBlank { clan.name.take(1) },
                color = lerp(color, Color.White, 0.45f),
                fontFamily = CapsFont,
                fontWeight = FontWeight.Bold,
                fontSize = 11.sp,
            )
        }
        Spacer(Modifier.width(8.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = clan.name,
                    color = if (isPlayer) MlnColors.GoldHi else MlnColors.Ink,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 11.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (isPlayer) {
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "YOU",
                        color = MlnColors.Gold,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 7.sp,
                        letterSpacing = 0.8.sp,
                    )
                } else if (clan.humanMembers > 0) {
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "HUMAN",
                        color = MlnColors.Blue,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 7.sp,
                        letterSpacing = 0.8.sp,
                    )
                }
            }
            BodyText(
                text = "${clan.daimyo.ifBlank { "Unknown daimyo" }} · ${clan.provinces} prov · ${clan.strength} str",
                color = MlnColors.InkDim,
                fontSize = 10.5.sp,
                maxLines = 1,
            )
        }
        if (hasCapital) {
            Icon(
                imageVector = Icons.Rounded.Flag,
                contentDescription = "Select capital",
                tint = MlnColors.InkDim,
                modifier = Modifier.size(13.dp),
            )
        }
    }
}

@Composable
private fun EmptyMapOverlay() {
    // Reserved for future map overlays (alliances, movement arrows, sieges).
}

/* ================= Map geometry ================= */

private const val MAP_COS_LAT = 0.809017f // cos(36°), equirectangular longitude compression
private const val MIN_MAP_ZOOM = 1f
private const val MAX_MAP_ZOOM = 6f

private class TapTracker(
    var lastTime: Long = 0L,
    var lastPosition: Offset = Offset.Zero,
)

private data class GeoPoint(val lon: Float, val lat: Float)

private data class JapanGeoData(
    val provinceRings: Map<String, List<List<GeoPoint>>>,
    val anchors: Map<String, GeoPoint>,
    val neutral: List<List<GeoPoint>>,
    val coast: List<List<GeoPoint>>,
    val labels: List<MapOverlayLabel>,
)

private data class MapOverlayLabel(
    val text: String,
    val lon: Float,
    val lat: Float,
    val kind: String,
)

private data class MapLabelPosition(
    val point: Offset,
    val text: String,
    val kind: String,
)

private data class MapSite(
    val province: MapProvince,
    val anchor: Offset,
    val polygons: List<List<Offset>>,
    val path: Path,
    val color: Color,
    val baseArea: Float,
)

private data class MapGeometry(
    val sites: List<MapSite>,
    val siteById: Map<String, MapSite>,
    val neutralPath: Path,
    val coastPath: Path,
    val graticule: List<Pair<Offset, Offset>>,
    val seaLabels: List<MapLabelPosition>,
    val baseBounds: Rect,
    val pixelsPerWorldUnit: Float,
)

/**
 * Parses the world map asset published by the server. Schema v2 stores
 * geometry under `geometry` (`provinces` rings map, `neutral`, `coast`,
 * `anchors`, `labels`); the legacy flat shape is accepted for older assets.
 */
private fun parseJapanGeoData(raw: String): JapanGeoData? = runCatching {
    val root = JSONObject(raw)
    val geometryObj = root.optJSONObject("geometry") ?: root

    fun parseRing(array: JSONArray): List<GeoPoint> {
        val points = ArrayList<GeoPoint>(array.length())
        for (i in 0 until array.length()) {
            val pair = array.optJSONArray(i) ?: continue
            if (pair.length() >= 2) {
                points.add(GeoPoint(pair.getDouble(0).toFloat(), pair.getDouble(1).toFloat()))
            }
        }
        return points
    }

    fun parseRings(array: JSONArray?): List<List<GeoPoint>> {
        if (array == null) return emptyList()
        val rings = ArrayList<List<GeoPoint>>(array.length())
        for (i in 0 until array.length()) {
            val ringArray = array.optJSONArray(i) ?: continue
            val ring = parseRing(ringArray)
            if (ring.size >= 3) rings.add(ring)
        }
        return rings
    }

    val provincesObj = geometryObj.optJSONObject("provinces") ?: JSONObject()
    val provinceRings = HashMap<String, List<List<GeoPoint>>>()
    val provinceKeys = provincesObj.keys()
    while (provinceKeys.hasNext()) {
        val id = provinceKeys.next()
        provinceRings[id] = parseRings(provincesObj.optJSONArray(id))
    }

    val anchorsObj = geometryObj.optJSONObject("anchors") ?: JSONObject()
    val anchors = HashMap<String, GeoPoint>()
    val anchorKeys = anchorsObj.keys()
    while (anchorKeys.hasNext()) {
        val id = anchorKeys.next()
        val pair = anchorsObj.optJSONArray(id) ?: continue
        if (pair.length() >= 2) {
            anchors[id] = GeoPoint(pair.getDouble(0).toFloat(), pair.getDouble(1).toFloat())
        }
    }

    val labels = ArrayList<MapOverlayLabel>()
    val labelsArray = geometryObj.optJSONArray("labels")
    if (labelsArray != null) {
        for (i in 0 until labelsArray.length()) {
            val item = labelsArray.optJSONObject(i) ?: continue
            val text = item.optString("text").trim()
            if (text.isEmpty()) continue
            val lon = item.optDouble("lon", Double.NaN).toFloat()
            val lat = item.optDouble("lat", Double.NaN).toFloat()
            if (!lon.isFinite() || !lat.isFinite()) continue
            labels.add(
                MapOverlayLabel(
                    text = text,
                    lon = lon,
                    lat = lat,
                    kind = item.optString("kind", "sea").ifBlank { "sea" },
                ),
            )
        }
    }

    JapanGeoData(
        provinceRings = provinceRings,
        anchors = anchors,
        neutral = parseRings(geometryObj.optJSONArray("neutral")),
        coast = parseRings(geometryObj.optJSONArray("coast")),
        labels = labels,
    )
}.getOrNull()

private fun buildMapGeometry(
    geo: JapanGeoData,
    provinces: List<MapProvince>,
    width: Float,
    height: Float,
    padding: Float,
): MapGeometry? {
    if (provinces.isEmpty() || width <= 1f || height <= 1f) return null
    val allRings = ArrayList<List<GeoPoint>>()
    allRings.addAll(geo.coast)
    allRings.addAll(geo.neutral)
    geo.provinceRings.values.forEach { allRings.addAll(it) }
    if (allRings.isEmpty()) return null

    var minLon = Float.POSITIVE_INFINITY
    var maxLon = Float.NEGATIVE_INFINITY
    var minLat = Float.POSITIVE_INFINITY
    var maxLat = Float.NEGATIVE_INFINITY
    allRings.forEach { ring ->
        ring.forEach { point ->
            minLon = minOf(minLon, point.lon)
            maxLon = maxOf(maxLon, point.lon)
            minLat = minOf(minLat, point.lat)
            maxLat = maxOf(maxLat, point.lat)
        }
    }
    if (!minLon.isFinite() || !minLat.isFinite()) return null

    val minWx = minLon * MAP_COS_LAT
    val maxWx = maxLon * MAP_COS_LAT
    val worldW = (maxWx - minWx).coerceAtLeast(0.001f)
    val worldH = (maxLat - minLat).coerceAtLeast(0.001f)
    val usableW = (width - padding * 2f).coerceAtLeast(1f)
    val usableH = (height - padding * 2f).coerceAtLeast(1f)
    val scale = min(usableW / worldW, usableH / worldH)
    if (scale <= 0f) return null
    val midWx = (minWx + maxWx) / 2f
    val midWy = (minLat + maxLat) / 2f

    fun baseOf(lon: Float, lat: Float): Offset = Offset(
        x = width / 2f + (lon * MAP_COS_LAT - midWx) * scale,
        y = height / 2f - (lat - midWy) * scale,
    )

    fun ringToOffsets(ring: List<GeoPoint>): List<Offset> = ring.map { point ->
        baseOf(point.lon, point.lat)
    }

    val coastPath = buildPath(geo.coast.map(::ringToOffsets))
    val neutralPath = buildPath(geo.neutral.map(::ringToOffsets))
    val baseBounds = Rect(
        left = width / 2f + (minWx - midWx) * scale,
        top = height / 2f - (maxLat - midWy) * scale,
        right = width / 2f + (maxWx - midWx) * scale,
        bottom = height / 2f - (minLat - midWy) * scale,
    )

    val sites = provinces.mapNotNull { province ->
        val rings = geo.provinceRings[province.id]?.takeIf { it.isNotEmpty() }
            ?: fallbackProvinceRings(province)
        val offsets = rings.map(::ringToOffsets).filter { it.size >= 3 }
        if (offsets.isEmpty()) return@mapNotNull null
        val anchorPoint = geo.anchors[province.id]
        val anchor = if (anchorPoint != null) {
            baseOf(anchorPoint.lon, anchorPoint.lat)
        } else {
            baseOf(province.x, province.y)
        }
        var area = 0f
        offsets.forEach { area += ringArea(it) }
        MapSite(
            province = province,
            anchor = anchor,
            polygons = offsets,
            path = buildPath(offsets),
            color = parseClanColor(province.color),
            baseArea = area,
        )
    }
    if (sites.isEmpty()) return null
    val siteById = sites.associateBy { it.province.id }

    val graticule = ArrayList<Pair<Offset, Offset>>()
    val lonStart = minLon.toInt() - 1
    val lonEnd = maxLon.toInt() + 1
    for (lon in lonStart..lonEnd) {
        val x = width / 2f + (lon * MAP_COS_LAT - midWx) * scale
        if (x in baseBounds.left..baseBounds.right) {
            graticule.add(Offset(x, baseBounds.top) to Offset(x, baseBounds.bottom))
        }
    }
    val latStart = minLat.toInt() - 1
    val latEnd = maxLat.toInt() + 1
    for (lat in latStart..latEnd) {
        val y = height / 2f - (lat - midWy) * scale
        if (y in baseBounds.top..baseBounds.bottom) {
            graticule.add(Offset(baseBounds.left, y) to Offset(baseBounds.right, y))
        }
    }

    val labelSource = geo.labels.ifEmpty {
        listOf(
            MapOverlayLabel("SEA OF JAPAN", 134.7f, 38.6f, "sea"),
            MapOverlayLabel("PACIFIC OCEAN", 142.2f, 34.0f, "sea"),
        )
    }
    val seaLabels = labelSource.map { label ->
        MapLabelPosition(
            point = baseOf(label.lon, label.lat),
            text = label.text,
            kind = label.kind,
        )
    }

    return MapGeometry(
        sites = sites,
        siteById = siteById,
        neutralPath = neutralPath,
        coastPath = coastPath,
        graticule = graticule,
        seaLabels = seaLabels,
        baseBounds = baseBounds,
        pixelsPerWorldUnit = scale,
    )
}

private fun fallbackProvinceRings(province: MapProvince): List<List<GeoPoint>> {
    if (province.x == 0f && province.y == 0f) return emptyList()
    val x = province.x
    val y = province.y
    val r = 0.22f
    return listOf(
        listOf(
            GeoPoint(x - r, y),
            GeoPoint(x, y + r),
            GeoPoint(x + r, y),
            GeoPoint(x, y - r),
        ),
    )
}

private fun buildPath(rings: List<List<Offset>>): Path {
    val path = Path()
    rings.forEach { ring ->
        if (ring.size >= 3) {
            path.moveTo(ring[0].x, ring[0].y)
            for (index in 1 until ring.size) {
                path.lineTo(ring[index].x, ring[index].y)
            }
            path.close()
        }
    }
    return path
}

private fun ringArea(ring: List<Offset>): Float {
    if (ring.size < 3) return 0f
    var sum = 0f
    for (i in ring.indices) {
        val a = ring[i]
        val b = ring[(i + 1) % ring.size]
        sum += a.x * b.y - b.x * a.y
    }
    return kotlin.math.abs(sum) / 2f
}

private fun clampMapOffset(
    offset: Offset,
    zoom: Float,
    width: Float,
    height: Float,
    bounds: Rect,
): Offset {
    if (width <= 1f || height <= 1f) return Offset.Zero
    fun clampAxis(value: Float, minBase: Float, maxBase: Float, length: Float): Float {
        val center = length / 2f
        val contentMin = center + (minBase - center) * zoom
        val contentMax = center + (maxBase - center) * zoom
        val contentSize = contentMax - contentMin
        return if (contentSize <= length) {
            (length - contentSize) / 2f - contentMin
        } else {
            value.coerceIn(length - contentMax, -contentMin)
        }
    }
    return Offset(
        x = clampAxis(offset.x, bounds.left, bounds.right, width),
        y = clampAxis(offset.y, bounds.top, bounds.bottom, height),
    )
}

private fun findProvinceAt(
    screenPoint: Offset,
    geometry: MapGeometry,
    zoom: Float,
    offset: Offset,
    width: Float,
    height: Float,
    tolerancePx: Float,
): String? {
    if (zoom <= 0f) return null
    val center = Offset(width / 2f, height / 2f)
    val basePoint = Offset(
        x = (screenPoint.x - offset.x - center.x) / zoom + center.x,
        y = (screenPoint.y - offset.y - center.y) / zoom + center.y,
    )
    val direct = geometry.sites.firstOrNull { site ->
        site.polygons.any { ring -> pointInPolygon(basePoint, ring) }
    }
    if (direct != null) return direct.province.id
    val toleranceBase = tolerancePx / zoom
    return geometry.sites
        .minByOrNull { (it.anchor - basePoint).getDistance() }
        ?.takeIf { (it.anchor - basePoint).getDistance() <= toleranceBase }
        ?.province
        ?.id
}

private fun pointInPolygon(point: Offset, polygon: List<Offset>): Boolean {
    if (polygon.size < 3) return false
    var inside = false
    var j = polygon.size - 1
    for (i in polygon.indices) {
        val a = polygon[i]
        val b = polygon[j]
        val intersects = ((a.y > point.y) != (b.y > point.y)) &&
            (point.x < (b.x - a.x) * (point.y - a.y) / ((b.y - a.y).takeIf { it != 0f } ?: 0.00001f) + a.x)
        if (intersects) inside = !inside
        j = i
    }
    return inside
}

private fun formatTroopsShort(count: Int): String {
    return if (count >= 1000) {
        val value = String.format(java.util.Locale.US, "%.1f", count / 1000f).removeSuffix(".0")
        "${value}k"
    } else {
        count.toString()
    }
}

private fun starPath(center: Offset, outer: Float, inner: Float, points: Int = 5): Path {
    val path = Path()
    for (i in 0 until points * 2) {
        val angle = -Math.PI / 2.0 + i * Math.PI / points
        val radius = if (i % 2 == 0) outer else inner
        val x = center.x + (cos(angle) * radius).toFloat()
        val y = center.y + (sin(angle) * radius).toFloat()
        if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    path.close()
    return path
}

private fun DrawScope.drawTerrainMark(
    terrain: String,
    center: Offset,
    size: Float,
    color: Color,
) {
    val half = size / 2f
    val stroke = (size * 0.16f).coerceAtLeast(1f)
    when (terrain.lowercase()) {
        "mountains" -> {
            val path = Path().apply {
                moveTo(center.x - half, center.y + half * 0.55f)
                lineTo(center.x - half * 0.25f, center.y - half * 0.65f)
                lineTo(center.x + half * 0.25f, center.y + half * 0.05f)
                lineTo(center.x + half * 0.7f, center.y - half * 0.45f)
                lineTo(center.x + half, center.y + half * 0.55f)
            }
            drawPath(
                path = path,
                color = color,
                style = Stroke(width = stroke, join = StrokeJoin.Round, cap = StrokeCap.Round),
            )
        }
        "hills" -> {
            val path = Path().apply {
                moveTo(center.x - half, center.y + half * 0.4f)
                cubicTo(
                    center.x - half * 0.5f,
                    center.y - half * 0.8f,
                    center.x - half * 0.15f,
                    center.y - half * 0.8f,
                    center.x,
                    center.y + half * 0.1f,
                )
                cubicTo(
                    center.x + half * 0.2f,
                    center.y - half * 0.65f,
                    center.x + half * 0.55f,
                    center.y - half * 0.65f,
                    center.x + half,
                    center.y + half * 0.4f,
                )
            }
            drawPath(
                path = path,
                color = color,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
        }
        else -> {
            drawLine(
                color = color,
                start = Offset(center.x - half, center.y - half * 0.35f),
                end = Offset(center.x + half, center.y - half * 0.35f),
                strokeWidth = stroke,
                cap = StrokeCap.Round,
            )
            drawLine(
                color = color,
                start = Offset(center.x - half * 0.7f, center.y + half * 0.35f),
                end = Offset(center.x + half * 0.7f, center.y + half * 0.35f),
                strokeWidth = stroke * 0.8f,
                cap = StrokeCap.Round,
            )
        }
    }
}

private fun DrawScope.drawCompass(
    center: Offset,
    radius: Float,
    measurer: TextMeasurer,
    labelStyle: TextStyle,
) {
    val ring = Color(0xFFD9C08A).copy(alpha = 0.42f)
    drawCircle(color = Color(0x80070F14), radius = radius, center = center)
    drawCircle(
        color = ring,
        radius = radius,
        center = center,
        style = Stroke(width = 1.1.dp.toPx()),
    )
    drawCircle(
        color = ring.copy(alpha = 0.55f),
        radius = radius * 0.62f,
        center = center,
        style = Stroke(width = 0.8.dp.toPx()),
    )
    val north = Path().apply {
        moveTo(center.x, center.y - radius * 0.9f)
        lineTo(center.x - radius * 0.17f, center.y)
        lineTo(center.x + radius * 0.17f, center.y)
        close()
    }
    drawPath(north, color = MlnColors.GoldHi)
    val south = Path().apply {
        moveTo(center.x, center.y + radius * 0.9f)
        lineTo(center.x - radius * 0.17f, center.y)
        lineTo(center.x + radius * 0.17f, center.y)
        close()
    }
    drawPath(south, color = MlnColors.InkDim.copy(alpha = 0.65f))
    drawLine(
        color = ring,
        start = Offset(center.x - radius * 0.8f, center.y),
        end = Offset(center.x + radius * 0.8f, center.y),
        strokeWidth = 1.dp.toPx(),
    )
    val layout = measurer.measure("N", labelStyle)
    drawText(
        textLayoutResult = layout,
        topLeft = Offset(
            center.x - layout.size.width / 2f,
            center.y - radius - layout.size.height - 1.dp.toPx(),
        ),
    )
}

private fun DrawScope.drawScaleBar(
    right: Float,
    bottom: Float,
    pixelsPerKm: Float,
    measurer: TextMeasurer,
    labelStyle: TextStyle,
) {
    if (pixelsPerKm <= 0f) return
    val target = 44.dp.toPx()
    val candidates = intArrayOf(25, 50, 100, 200, 300, 500, 1000)
    val km = candidates.firstOrNull { it * pixelsPerKm >= target } ?: candidates.last()
    val barWidth = (km * pixelsPerKm).coerceAtMost(130.dp.toPx())
    val xEnd = right
    val xStart = right - barWidth
    val lineColor = Color(0xFFD7C18C).copy(alpha = 0.8f)
    val tickHeight = 3.5.dp.toPx()
    drawLine(
        color = Color.Black.copy(alpha = 0.5f),
        start = Offset(xStart, bottom),
        end = Offset(xEnd, bottom),
        strokeWidth = 3.dp.toPx(),
        cap = StrokeCap.Round,
    )
    drawLine(
        color = lineColor,
        start = Offset(xStart, bottom),
        end = Offset(xEnd, bottom),
        strokeWidth = 1.2.dp.toPx(),
        cap = StrokeCap.Round,
    )
    drawLine(lineColor, Offset(xStart, bottom - tickHeight), Offset(xStart, bottom + tickHeight), 1.1.dp.toPx())
    drawLine(lineColor, Offset(xEnd, bottom - tickHeight), Offset(xEnd, bottom + tickHeight), 1.1.dp.toPx())
    drawLine(
        color = lineColor.copy(alpha = 0.7f),
        start = Offset((xStart + xEnd) / 2f, bottom - tickHeight * 0.6f),
        end = Offset((xStart + xEnd) / 2f, bottom + tickHeight * 0.6f),
        strokeWidth = 1.dp.toPx(),
    )
    val layout = measurer.measure("$km km", labelStyle)
    drawText(
        textLayoutResult = layout,
        topLeft = Offset(
            (xStart + xEnd) / 2f - layout.size.width / 2f,
            bottom - layout.size.height - tickHeight - 1.dp.toPx(),
        ),
    )
}

private fun parseClanColor(hex: String, fallback: Color = MlnColors.Gold): Color {
    return try {
        if (hex.isBlank()) fallback else Color(android.graphics.Color.parseColor(hex))
    } catch (_: Exception) {
        fallback
    }
}

