package com.malines.app.ui

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Paint
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import com.malines.app.MalinesViewModel
import com.malines.app.data.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/* ===================== Modal shell ===================== */

@Composable
fun LivociaModal(onDismiss: (() -> Unit)? = null, content: @Composable () -> Unit) {
    Dialog(
        onDismissRequest = { onDismiss?.invoke() },
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xB8000000))
                .clickable(enabled = onDismiss != null) { onDismiss?.invoke() },
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .width(560.dp)
                    .heightIn(max = 620.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(Brush.verticalGradient(listOf(MlnColors.Panel, MlnColors.BgDeep)))
                    .border(1.dp, MlnColors.Gold.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                    .clickable(enabled = false) {}
                    .padding(20.dp),
            ) {
                content()
            }
        }
    }
}

/* ===================== Pack download dialogs ===================== */

@Composable
fun LivociaPackDialog(vm: MalinesViewModel) {
    val state = vm.packDownload ?: return
    val context = LocalContext.current
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { _ ->
        vm.beginPackDownload()
    }
    fun requestPermissionThenStart() {
        val needsLegacyPermission = Build.VERSION.SDK_INT <= Build.VERSION_CODES.P &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        if (needsLegacyPermission) {
            permissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        } else {
            vm.beginPackDownload()
        }
    }

    when {
        state.running || state.done -> {
            LivociaModal {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Kicker("Server Pack", color = MlnColors.Gold, fontSize = 9.sp)
                    Text(
                        text = if (state.done) "Restart required" else "Downloading external files",
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 21.sp,
                        letterSpacing = 0.7.sp,
                    )
                    Text(
                        text = state.serverName.ifBlank { "Malines Livocia Server" },
                        color = MlnColors.InkSoft,
                        fontFamily = QuoteFont,
                        fontSize = 14.sp,
                    )
                    if (!state.done) {
                        val percent = (state.progress.coerceIn(0f, 1f) * 100).toInt()
                        Text(
                            text = "$percent%",
                            color = MlnColors.GoldHi,
                            fontFamily = DisplayFont,
                            fontSize = 42.sp,
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(10.dp)
                                .clip(RoundedCornerShape(6.dp))
                                .background(MlnColors.PanelSoft),
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(state.progress.coerceIn(0f, 1f))
                                    .fillMaxHeight()
                                    .background(Brush.horizontalGradient(listOf(MlnColors.GoldDeep, MlnColors.Gold, MlnColors.GoldHi))),
                            )
                        }
                        Text(
                            text = "${formatBytes(state.doneBytes)} / ${formatBytes(state.totalBytes)}  ·  ${state.filesDone}/${state.filesTotal} files",
                            color = MlnColors.InkSoft,
                            fontFamily = CapsFont,
                            fontSize = 9.sp,
                            letterSpacing = 0.8.sp,
                        )
                        Text(
                            text = state.currentFile,
                            color = MlnColors.InkDim,
                            fontFamily = QuoteFont,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = "Installing to ${state.destination}",
                            color = MlnColors.InkDim,
                            fontSize = 11.sp,
                            maxLines = 2,
                        )
                    } else {
                        BodyText(
                            text = "The external server files were downloaded to ${state.destination} and the local offline cache database is ready. Restart the app to finish installation.",
                            color = MlnColors.InkSoft,
                            fontSize = 13.sp,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.align(Alignment.End)) {
                            PrimaryButton(
                                text = "Restart",
                                onClick = {
                                    vm.finishPackDownloadRestart()
                                    (context as? Activity)?.recreate()
                                },
                                height = 40.dp,
                            )
                        }
                    }
                }
            }
        }
        state.error != null -> {
            LivociaModal(onDismiss = { vm.declinePackDownload() }) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Download failed",
                        color = MlnColors.Red,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 19.sp,
                    )
                    BodyText(text = state.error, color = MlnColors.InkSoft, fontSize = 13.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.align(Alignment.End)) {
                        GhostButton(text = "Close", onClick = { vm.declinePackDownload() }, height = 38.dp)
                        PrimaryButton(text = "Retry", onClick = { vm.retryPackDownload() }, height = 38.dp)
                    }
                }
            }
        }
        state.promptVisible -> {
            LivociaModal(onDismiss = { vm.declinePackDownload() }) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Kicker("External Files Required", color = MlnColors.Gold, fontSize = 9.sp)
                    Text(
                        text = "Requires downloading external files",
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        letterSpacing = 0.6.sp,
                    )
                    BodyText(
                        text = "${state.serverName.ifBlank { "This server" }} needs its map, character images, local scripts, theme, music and intro stored under ${state.destination} together with a temporary offline cache database.",
                        color = MlnColors.InkSoft,
                        fontSize = 13.5.sp,
                    )
                    BodyText(
                        text = "Storage permission may be requested so the pack can be written to the external data directory. If the system blocks that path, the client falls back to the app's private external storage.",
                        color = MlnColors.InkDim,
                        fontSize = 12.sp,
                    )
                    Spacer(Modifier.height(4.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.align(Alignment.End)) {
                        GhostButton(text = "Disagree", onClick = { vm.declinePackDownload() }, height = 40.dp)
                        PrimaryButton(text = "Agreed", onClick = { requestPermissionThenStart() }, height = 40.dp)
                    }
                }
            }
        }
    }
}

/* ===================== Continue -> Play as a character / country ===================== */

@Composable
fun LivociaPlayChoiceDialog(vm: MalinesViewModel) {
    if (!vm.showPlayChoice) return
    LivociaModal(onDismiss = { vm.dismissPlayChoice() }) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Kicker("Continue", color = MlnColors.Gold, fontSize = 9.sp)
            Text(
                text = vm.lastServer?.name ?: "Malines Livocia Server",
                color = MlnColors.GoldHi,
                fontFamily = CapsFont,
                fontWeight = FontWeight.Bold,
                fontSize = 21.sp,
            )
            Spacer(Modifier.height(2.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(MlnColors.PanelSoft.copy(alpha = 0.55f))
                    .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(12.dp))
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Text(
                    text = "PLAY AS A CHARACTER",
                    color = MlnColors.InkDim,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    letterSpacing = 1.sp,
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    text = "This option is currently not enabled.",
                    color = MlnColors.InkDim.copy(alpha = 0.85f),
                    fontFamily = QuoteFont,
                    fontSize = 13.sp,
                )
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(MlnColors.Gold.copy(alpha = 0.16f))
                    .border(1.dp, MlnColors.Gold.copy(alpha = 0.55f), RoundedCornerShape(12.dp))
                    .clickable { vm.playAsCountry() }
                    .padding(horizontal = 14.dp, vertical = 13.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        text = "PLAY AS A COUNTRY",
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        letterSpacing = 1.sp,
                    )
                    Text(
                        text = "Choose a country and direct its government in the world of 1900.",
                        color = MlnColors.InkSoft,
                        fontFamily = QuoteFont,
                        fontSize = 12.5.sp,
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.align(Alignment.End)) {
                GhostButton(text = "Back", onClick = { vm.dismissPlayChoice() }, height = 38.dp)
            }
        }
    }
}

/* ===================== Country selection ===================== */

@Composable
fun LivociaCountrySelection(vm: MalinesViewModel) {
    val session = vm.gameSessionState.session
    val livocia = session?.livocia
    var countries by remember { mutableStateOf(livocia?.countries.orEmpty().ifEmpty { rememberCountriesCache() }) }
    var loading by remember { mutableStateOf(countries.isEmpty()) }
    var query by remember { mutableStateOf("") }
    var selectedId by remember { mutableStateOf(countries.firstOrNull { it.canSelect }?.id.orEmpty()) }
    var rulerName by remember { mutableStateOf("") }
    var dropdownOpen by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        if (countries.isEmpty()) {
            vm.livociaGet("countries") { data ->
                val list = data?.arr("countries")?.objects()?.map { LivociaCountry.parse(it) }.orEmpty()
                if (list.isNotEmpty()) {
                    countries = list
                    rememberCountriesCache(list)
                    selectedId = list.firstOrNull { it.canSelect }?.id.orEmpty()
                }
                loading = false
            }
        } else {
            loading = false
        }
    }

    val selected = countries.firstOrNull { it.id == selectedId }
    LaunchedEffect(selectedId, selected?.id) {
        if (selected != null) {
            rulerName = selected.rulerDefault.ifBlank { selected.rulerName }.ifBlank { "Council of ${selected.name}" }
        }
    }
    val filtered = countries.filter {
        query.isBlank() || it.name.contains(query.trim(), ignoreCase = true) ||
            it.nameAr.contains(query.trim()) || it.rulerDefault.contains(query.trim(), ignoreCase = true)
    }
    val packMap = rememberPackMap(vm)
    val packGeometry = rememberPackGeometry(vm, packMap)

    SceneBackground(modifier = Modifier.fillMaxSize(), darken = 0.62f, leftScrim = false) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 22.dp, vertical = 14.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RoundIconButton(
                    icon = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = "Back",
                    onClick = { vm.leaveGame() },
                    size = 34.dp,
                )
                Spacer(Modifier.width(11.dp))
                Column(Modifier.weight(1f)) {
                    Kicker("Malines Livocia Server  ·  1900", color = MlnColors.Gold, fontSize = 8.5.sp)
                    Text(
                        text = "PLAY AS A COUNTRY",
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 21.sp,
                        letterSpacing = 1.2.sp,
                    )
                }
                Text(
                    text = "${countries.count { it.canSelect }} / ${countries.size} AVAILABLE",
                    color = MlnColors.InkSoft,
                    fontFamily = CapsFont,
                    fontSize = 9.sp,
                    letterSpacing = 1.sp,
                )
            }
            Spacer(Modifier.height(10.dp))
            if (loading) {
                LoadingState(text = "Loading the nations of 1900…", modifier = Modifier.weight(1f))
                return@Column
            }
            Row(
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // List column
                GlassPanel(
                    modifier = Modifier.weight(0.95f).fillMaxHeight(),
                    corner = 16.dp,
                    borderColor = MlnColors.LineSoft,
                ) {
                    Column(Modifier.fillMaxSize().padding(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MlnTextField(
                                value = query,
                                onValueChange = { query = it },
                                placeholder = "Search country or ruler…",
                                modifier = Modifier.weight(1f),
                            )
                            GhostButton(
                                text = if (dropdownOpen) "Hide list" else "Dropdown",
                                onClick = { dropdownOpen = !dropdownOpen },
                                height = 36.dp,
                                fontSize = 9.sp,
                            )
                        }
                        if (dropdownOpen) {
                            Spacer(Modifier.height(6.dp))
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(max = 150.dp)
                                    .verticalScroll(rememberScrollState())
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(MlnColors.Panel.copy(alpha = 0.85f))
                                    .border(1.dp, MlnColors.Line, RoundedCornerShape(10.dp))
                                    .padding(4.dp),
                            ) {
                                countries.forEach { country ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(7.dp))
                                            .background(if (country.id == selectedId) MlnColors.Gold.copy(alpha = 0.18f) else Color.Transparent)
                                            .clickable(enabled = country.canSelect) {
                                                selectedId = country.id
                                                dropdownOpen = false
                                            }
                                            .padding(horizontal = 8.dp, vertical = 5.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = country.label,
                                            color = if (country.canSelect) MlnColors.Ink else MlnColors.InkDim,
                                            fontSize = 12.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f),
                                        )
                                        if (!country.canSelect) {
                                            Text("Claimed", color = MlnColors.Red, fontSize = 9.sp)
                                        }
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(7.dp))
                        LazyColumn(
                            modifier = Modifier.fillMaxWidth().weight(1f),
                            verticalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            items(filtered, key = { it.id }) { country ->
                                val chosen = country.id == selectedId
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(
                                            if (chosen) MlnColors.Gold.copy(alpha = 0.17f) else MlnColors.Panel.copy(alpha = 0.45f),
                                        )
                                        .border(
                                            1.dp,
                                            if (chosen) MlnColors.Gold.copy(alpha = 0.6f) else MlnColors.LineSoft,
                                            RoundedCornerShape(10.dp),
                                        )
                                        .clickable(enabled = country.canSelect) {
                                            selectedId = country.id
                                        }
                                        .padding(horizontal = 10.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(country.flag.ifBlank { "🏳" }, fontSize = 17.sp)
                                    Spacer(Modifier.width(8.dp))
                                    Column(Modifier.weight(1f)) {
                                        Text(
                                            text = country.name,
                                            color = if (country.canSelect) MlnColors.Ink else MlnColors.InkDim,
                                            fontFamily = CapsFont,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 13.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = "${country.rulerDefault}  ·  ${country.provinceCount} provinces",
                                            color = MlnColors.InkDim,
                                            fontFamily = QuoteFont,
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    if (country.isPlayer) {
                                        Text(
                                            text = if (country.isMine) "YOURS" else "PLAYER",
                                            color = if (country.isMine) MlnColors.Green else MlnColors.Amber,
                                            fontFamily = CapsFont,
                                            fontSize = 8.sp,
                                            letterSpacing = 0.8.sp,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Preview + ruler
                GlassPanel(
                    modifier = Modifier.weight(1.15f).fillMaxHeight(),
                    corner = 16.dp,
                    borderColor = MlnColors.LineSoft,
                ) {
                    Column(Modifier.fillMaxSize().padding(14.dp)) {
                        if (selected == null) {
                            EmptyState(
                                icon = Icons.Rounded.Public,
                                title = "Select a Country",
                                body = "Pick a nation from the list to preview its territory and ruler.",
                                modifier = Modifier.fillMaxSize(),
                            )
                            return@Column
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(selected.flag.ifBlank { "🏳" }, fontSize = 30.sp)
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(
                                    text = selected.name,
                                    color = MlnColors.GoldHi,
                                    fontFamily = CapsFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 23.sp,
                                    letterSpacing = 0.6.sp,
                                )
                                Text(
                                    text = selected.nameAr,
                                    color = MlnColors.InkSoft,
                                    fontFamily = QuoteFont,
                                    fontSize = 14.sp,
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text(
                                    text = selected.ownerType.uppercase(),
                                    color = if (selected.isPlayer) MlnColors.Amber else MlnColors.Green,
                                    fontFamily = CapsFont,
                                    fontSize = 8.5.sp,
                                    letterSpacing = 1.sp,
                                )
                                Text(
                                    text = "${selected.provinceCount} provinces",
                                    color = MlnColors.InkDim,
                                    fontSize = 11.sp,
                                )
                            }
                        }
                        Spacer(Modifier.height(9.dp))
                        // Preview map
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color(0xFF0B1A26))
                                .border(1.dp, MlnColors.Line, RoundedCornerShape(12.dp)),
                        ) {
                            Canvas(Modifier.fillMaxSize()) {
                                val map = packMap
                                val w = size.width
                                val h = size.height
                                // Simple equirectangular projection.
                                fun project(lon: Float, lat: Float): Offset {
                                    val x = (lon + 180f) / 360f * w
                                    val y = (90f - lat) / 180f * h
                                    return Offset(x, y)
                                }
                                if (map != null) {
                                    drawRect(
                                        brush = Brush.linearGradient(
                                            listOf(Color(0xFF0E2A3F), Color(0xFF071926), Color(0xFF040E18)),
                                            start = Offset(0f, 0f),
                                            end = Offset(w, h),
                                        ),
                                    )
                                    // Latitude/longitude guide
                                    for (lon in -180..180 step 30) {
                                        val x = (lon + 180f) / 360f * w
                                        drawLine(Color(0x12FFFFFF), Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
                                    }
                                    for (lat in -60..60 step 30) {
                                        val y = (90f - lat) / 180f * h
                                        drawLine(Color(0x12FFFFFF), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
                                    }
                                    if (packGeometry != null) {
                                        withTransform({
                                            scale(w, h, pivot = Offset.Zero)
                                        }) {
                                            val unit = 1.4f / minOf(w, h)
                                            packGeometry.ownerPaths.forEach { (ownerId, path) ->
                                                if (ownerId == selected.id) return@forEach
                                                val base = parseHexColor(map.ownerColor(ownerId), Color(0xFF33506A))
                                                drawPath(path, base.copy(alpha = 0.42f))
                                                drawPath(
                                                    path,
                                                    Color(0x55040B12),
                                                    style = androidx.compose.ui.graphics.drawscope.Stroke(unit),
                                                )
                                            }
                                            val selectedColor = parseHexColor(selected.color, MlnColors.Gold)
                                            // Soft glow around the selected nation.
                                            packGeometry.ownerPaths[selected.id]?.let { path ->
                                                drawPath(
                                                    path,
                                                    selectedColor.copy(alpha = 0.35f),
                                                    style = androidx.compose.ui.graphics.drawscope.Stroke(unit * 3.2f),
                                                )
                                                drawPath(path, selectedColor)
                                                drawPath(
                                                    path,
                                                    MlnColors.GoldHi,
                                                    style = androidx.compose.ui.graphics.drawscope.Stroke(unit * 1.2f),
                                                )
                                            }
                                        }
                                    } else {
                                        map.provinces.forEach { prov ->
                                            val color = if (prov.ownerId == selected.id) {
                                                parseHexColor(selected.color, MlnColors.Gold)
                                            } else if (prov.isSea) {
                                                Color(0xFF10283A)
                                            } else {
                                                parseHexColor(map.ownerColor(prov.ownerId), Color(0xFF33506A)).copy(alpha = 0.72f)
                                            }
                                            val pos = project(prov.lon, prov.lat)
                                            drawCircle(
                                                color = color,
                                                radius = if (prov.ownerId == selected.id) 3.4f else 1.9f,
                                                center = pos,
                                            )
                                        }
                                    }
                                    // Capital marker
                                    if (selected.capitalCoord.size >= 2) {
                                        val cap = project(selected.capitalCoord[0].toFloat(), selected.capitalCoord[1].toFloat())
                                        drawCircle(Color(0x66000000), radius = 6.5f, center = cap)
                                        drawCircle(MlnColors.GoldHi, radius = 4.5f, center = cap)
                                        drawCircle(Color.White, radius = 2.1f, center = cap)
                                    }
                                } else {
                                    // Fallback: plot country capitals from the loaded countries list
                                    countries.forEach { c ->
                                        if (c.capitalCoord.size >= 2) {
                                            val p = project(c.capitalCoord[0].toFloat(), c.capitalCoord[1].toFloat())
                                            val col = if (c.id == selectedId) MlnColors.GoldHi else parseHexColor(c.color, MlnColors.Blue)
                                            drawCircle(col.copy(alpha = if (c.id == selectedId) 1f else 0.5f), radius = if (c.id == selectedId) 5f else 2f, center = p)
                                        }
                                    }
                                }
                            }
                            Text(
                                text = "PREVIEW MAP",
                                color = MlnColors.Gold.copy(alpha = 0.85f),
                                fontFamily = CapsFont,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 8.5.sp,
                                letterSpacing = 1.2.sp,
                                modifier = Modifier.align(Alignment.TopStart).padding(8.dp),
                            )
                            if (selected.capitalCoord.size >= 2) {
                                Text(
                                    text = "Capital: ${selected.capitalName.ifBlank { "—" }}  ·  ${String.format("%.1f", selected.capitalCoord[1])}°, ${String.format("%.1f", selected.capitalCoord[0])}°",
                                    color = MlnColors.InkSoft,
                                    fontSize = 10.5.sp,
                                    modifier = Modifier.align(Alignment.BottomStart).padding(8.dp),
                                )
                            }
                        }
                        Spacer(Modifier.height(9.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            MiniStat("Treasury", String.format("%.0f", selected.treasury), modifier = Modifier.weight(1f))
                            MiniStat("Food", String.format("%.0f", selected.food), modifier = Modifier.weight(1f))
                            MiniStat("Industry", String.format("%.0f", selected.industry), modifier = Modifier.weight(1f))
                            MiniStat("Stability", String.format("%.0f", selected.stability), modifier = Modifier.weight(1f))
                            MiniStat("Manpower", String.format("%.0f", selected.manpower), modifier = Modifier.weight(1.1f))
                        }
                        Spacer(Modifier.height(9.dp))
                        MlnTextField(
                            value = rulerName,
                            onValueChange = { rulerName = it },
                            label = "Ruler name",
                            placeholder = selected.rulerDefault.ifBlank { "Ruler name" },
                            enabled = selected.canSelect,
                        )
                        Spacer(Modifier.height(8.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            BodyText(
                                text = if (selected.canSelect) "You will direct ${selected.name} in real time. Each real day carries six in-game months."
                                else "This country is already controlled by another player.",
                                color = MlnColors.InkDim,
                                fontSize = 11.5.sp,
                                modifier = Modifier.weight(1f),
                            )
                            Spacer(Modifier.width(10.dp))
                            PrimaryButton(
                                text = if (submitting) "Entering…" else "Play as ${selected.name}",
                                onClick = {
                                    submitting = true
                                    vm.selectLivociaCountry(selected.id, rulerName.trim())
                                },
                                enabled = selected.canSelect && rulerName.isNotBlank() && !submitting,
                                height = 40.dp,
                            )
                        }
                    }
                }
            }
        }
    }
}

private object CountryCache {
    var countries: List<LivociaCountry> = emptyList()
}

private fun rememberCountriesCache(): List<LivociaCountry> = CountryCache.countries
private fun rememberCountriesCache(list: List<LivociaCountry>) {
    CountryCache.countries = list
}

private fun packFileStamp(file: File): String =
    "${file.absolutePath}:${file.length()}:${file.lastModified()}"

@Composable
fun rememberPackMap(vm: MalinesViewModel): LivociaWorldMap? {
    val context = LocalContext.current
    val serverId = "ms.livocia.server"
    val initial = run {
        val candidates = listOfNotNull(
            packMapFile(context, serverId),
            vm.packDownload?.destination?.let { File(it, "map/provinces.json") },
        )
        val file = candidates.firstOrNull { it.isFile } ?: return@run null
        val stamp = packFileStamp(file)
        PackMapCache.map.takeIf { PackMapCache.stamp == stamp }
    }
    val state by produceState<LivociaWorldMap?>(
        initialValue = initial,
        key1 = vm.activeServer?.id,
        key2 = vm.lastServer?.id,
        key3 = vm.packDownload?.done,
    ) {
        value = withContext(Dispatchers.IO) {
            val candidates = listOfNotNull(
                packMapFile(context, serverId),
                vm.packDownload?.destination?.let { File(it, "map/provinces.json") },
            )
            val file = candidates.firstOrNull { it.isFile } ?: return@withContext null
            val stamp = packFileStamp(file)
            PackMapCache.map?.takeIf { PackMapCache.stamp == stamp }?.let { return@withContext it }
            runCatching { LivociaWorldMap.parse(file.readText()) }.getOrNull()?.also {
                PackMapCache.map = it
                PackMapCache.stamp = stamp
            }
        }
    }
    return state
}

private object PackMapCache {
    @Volatile var map: LivociaWorldMap? = null
    @Volatile var stamp: String = ""
}

@Composable
fun rememberPackGeometry(vm: MalinesViewModel, map: LivociaWorldMap?): LivociaGeometry? {
    val context = LocalContext.current
    val serverId = "ms.livocia.server"
    val initial = run {
        if (map == null) return@run null
        val file = packFile(context, serverId, "map/provinces-poly.json") ?: return@run null
        PackGeometryCache.geometry.takeIf { PackGeometryCache.stamp == packFileStamp(file) }
    }
    val state by produceState<LivociaGeometry?>(
        initialValue = initial,
        keys = arrayOf(map, vm.activeServer?.id, vm.lastServer?.id, vm.packDownload?.done),
    ) {
        if (map == null) {
            value = null
            return@produceState
        }
        value = withContext(Dispatchers.IO) {
            val file = packFile(context, serverId, "map/provinces-poly.json")
                ?: return@withContext null
            val stamp = packFileStamp(file)
            PackGeometryCache.geometry?.takeIf { PackGeometryCache.stamp == stamp }?.let { return@withContext it }
            val ownerByProvince = HashMap<String, String>(map.provinces.size)
            map.provinces.forEach { province ->
                if (!province.isSea && province.ownerId.isNotBlank()) {
                    ownerByProvince[province.id] = province.ownerId
                }
            }
            runCatching { LivociaGeometry.parse(file.readText(), ownerByProvince) }
                .getOrNull()
                ?.takeIf { it.provincePaths.isNotEmpty() }
                ?.also {
                    PackGeometryCache.geometry = it
                    PackGeometryCache.stamp = stamp
                }
        }
    }
    return state
}

private object PackGeometryCache {
    @Volatile var geometry: LivociaGeometry? = null
    @Volatile var stamp: String = ""
}

fun packFile(context: Context, serverId: String, relative: String): File? {
    val root = android.os.Environment.getExternalStorageDirectory()
    val candidates = listOf(
        File(root, "Android/data/com.malines.app/data_server/$serverId/$relative"),
        File(context.getExternalFilesDir(null), "data_server/$serverId/$relative"),
        File(context.filesDir, "data_server/$serverId/$relative"),
    )
    return candidates.firstOrNull { it.isFile }
}

fun packMapFile(context: Context, serverId: String): File? =
    packFile(context, serverId, "map/provinces.json")

fun parseHexColor(raw: String, fallback: Color): Color {
    val text = raw.trim().removePrefix("#")
    if (text.length != 6) return fallback
    return runCatching { Color(0xFF000000L or text.toLong(16)) }.getOrDefault(fallback)
}
