package com.malines.app.ui

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Inventory2
import androidx.compose.material.icons.rounded.Lan
import androidx.compose.material.icons.rounded.Map
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Timeline
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.malines.app.MalinesViewModel
import com.malines.app.data.ActionField
import com.malines.app.data.ActionReceipt
import com.malines.app.data.GameAction
import com.malines.app.data.GameSession
import com.malines.app.data.PresentationSection
import com.malines.app.data.ServerInfo
import com.malines.app.data.isLivociaServer
import com.malines.app.data.formatBytes
import com.malines.app.data.formatRelativeTime
import androidx.compose.foundation.text.KeyboardOptions

@Composable
fun GameScreen(vm: MalinesViewModel) {
    val server = vm.activeServer ?: return
    if (server.isLivociaServer || vm.isLivociaActive || vm.gameSessionState.session?.livocia != null) {
        LivociaGameHost(vm)
        return
    }
    val theme = LocalMlnTheme.current
    val sections = remember(vm.presentationState) { vm.presentationState.spec.enabledSections }
    var selectedSectionId by remember { mutableStateOf(sections.firstOrNull()?.id.orEmpty()) }
    LaunchedEffect(sections.map { it.id }) {
        if (sections.none { it.id == selectedSectionId }) {
            selectedSectionId = sections.firstOrNull()?.id.orEmpty()
        }
    }
    val selectedSection = sections.firstOrNull { it.id == selectedSectionId } ?: sections.firstOrNull()
    fun sectionIdFor(type: String): String? =
        sections.firstOrNull { it.effectiveType == type || it.id == type }?.id
    val logoBitmap = remember(theme.logoFile?.absolutePath, theme.logoFile?.lastModified()) {
        theme.logoFile?.let { file -> runCatching { BitmapFactory.decodeFile(file.absolutePath) }.getOrNull() }
    }

    SceneBackground(modifier = Modifier.fillMaxSize(), darken = 0.56f, leftScrim = false) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 22.dp, vertical = 10.dp),
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RoundIconButton(
                    icon = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = "Leave game",
                    onClick = { vm.leaveGame() },
                    size = 34.dp,
                )
                Spacer(Modifier.width(11.dp))
                if (logoBitmap != null) {
                    Image(
                        bitmap = logoBitmap.asImageBitmap(),
                        contentDescription = null,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.size(34.dp),
                    )
                    Spacer(Modifier.width(9.dp))
                }
                Column(Modifier.weight(1f)) {
                    Kicker(
                        text = "World Session  ·  ${server.ownerLabel}",
                        color = MlnColors.Gold,
                        fontSize = 8.5.sp,
                    )
                    Text(
                        text = server.name,
                        color = MlnColors.GoldHi,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 20.sp,
                        letterSpacing = 0.9.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (vm.gameSessionState.offline) {
                    Text(
                        text = "OFFLINE CACHE",
                        color = MlnColors.Amber,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 8.sp,
                        letterSpacing = 0.8.sp,
                    )
                    Spacer(Modifier.width(8.dp))
                }
                StatusBadge(status = server.status)
                Spacer(Modifier.width(8.dp))
                RoundIconButton(
                    icon = Icons.Rounded.Refresh,
                    contentDescription = "Refresh server",
                    onClick = {
                        vm.refreshActiveServer()
                        vm.loadGameSession()
                    },
                    size = 34.dp,
                )
                Spacer(Modifier.width(6.dp))
                RoundIconButton(
                    icon = Icons.Rounded.Settings,
                    contentDescription = "Settings",
                    onClick = { vm.openSettings() },
                    size = 34.dp,
                )
            }

            Spacer(Modifier.height(7.dp))

            // Server-defined sections: built-in renderers plus generic content.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                sections.forEach { section ->
                    SectionTabButton(
                        title = section.label,
                        icon = sectionIcon(section),
                        active = selectedSection?.id == section.id,
                        onClick = { selectedSectionId = section.id },
                    )
                }
                Spacer(Modifier.width(4.dp))
                Text(
                    text = "${theme.presentationName} ${theme.presentationVersion}",
                    color = MlnColors.InkDim,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 7.5.sp,
                    letterSpacing = 0.9.sp,
                    maxLines = 1,
                )
            }

            Spacer(Modifier.height(8.dp))

            Box(modifier = Modifier.fillMaxSize()) {
                when (selectedSection?.effectiveType) {
                    "map" -> GameMapTab(
                        vm = vm,
                        onOpenActions = { sectionIdFor("actions")?.let { selectedSectionId = it } },
                        onOpenOverview = { sectionIdFor("overview")?.let { selectedSectionId = it } },
                    )
                    "overview" -> GameOverviewTab(vm)
                    "actions" -> GameActionsTab(vm)
                    "server" -> GameServerTab(vm, server)
                    else -> selectedSection?.let { DynamicSectionTab(vm, it) }
                }
            }
        }
    }
}

private fun sectionIcon(section: PresentationSection): ImageVector {
    val key = section.icon.ifBlank { section.effectiveType }.lowercase()
    return when (key) {
        "map" -> Icons.Rounded.Map
        "overview", "dashboard", "home" -> Icons.Rounded.Timeline
        "actions", "orders", "clan" -> Icons.Rounded.Bolt
        "server", "connection" -> Icons.Rounded.Dns
        "army", "military" -> Icons.Rounded.Flag
        "economy", "resources" -> Icons.Rounded.Inventory2
        "diplomacy", "clans" -> Icons.Rounded.Groups
        "events", "notices" -> Icons.Rounded.Notifications
        "storage", "assets" -> Icons.Rounded.Storage
        "speed", "stats" -> Icons.Rounded.Speed
        else -> Icons.Rounded.Apps
    }
}

@Composable
private fun SectionTabButton(
    title: String,
    icon: ImageVector,
    active: Boolean,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(50)
    Row(
        modifier = Modifier
            .clip(shape)
            .background(
                if (active) MlnColors.Gold.copy(alpha = 0.20f) else MlnColors.Panel.copy(alpha = 0.55f),
                shape,
            )
            .border(
                1.dp,
                if (active) MlnColors.Gold.copy(alpha = 0.65f) else MlnColors.LineSoft,
                shape,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (active) MlnColors.GoldHi else MlnColors.InkDim,
            modifier = Modifier.size(12.dp),
        )
        Spacer(Modifier.width(5.dp))
        Text(
            text = title.uppercase(),
            color = if (active) MlnColors.GoldHi else MlnColors.InkSoft,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.5.sp,
            letterSpacing = 0.9.sp,
            maxLines = 1,
        )
    }
}

@Composable
internal fun GameContentShell(content: @Composable () -> Unit) {
    GlassPanel(
        modifier = Modifier.fillMaxSize(),
        corner = 16.dp,
        borderColor = MlnColors.Line,
        background = Brush.verticalGradient(
            listOf(MlnColors.Panel.copy(alpha = 0.82f), MlnColors.BgDeep.copy(alpha = 0.92f)),
        ),
    ) {
        content()
    }
}

@Composable
private fun GameOverviewTab(vm: MalinesViewModel) {
    val state = vm.gameSessionState
    GameContentShell {
        when {
            state.loading && state.session == null -> LoadingState(
                text = "Joining ${vm.activeServer?.name.orEmpty()}…",
                modifier = Modifier.fillMaxSize(),
            )
            state.session != null -> OverviewContent(vm, state.session)
            else -> Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                IconBadge(
                    icon = if (state.unsupported) Icons.Rounded.Dns else Icons.Rounded.ErrorOutline,
                    size = 50.dp,
                )
                Spacer(Modifier.height(11.dp))
                Text(
                    text = if (state.unsupported) "Session endpoint unavailable" else "Session not loaded",
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 16.sp,
                    letterSpacing = 0.7.sp,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(6.dp))
                BodyText(
                    text = state.error ?: "This server has not returned player state for your Hostaka account yet. You are connected to the listing, and the session will appear as soon as the server publishes it.",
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
        }
    }
}

@Composable
private fun OverviewContent(vm: MalinesViewModel, session: GameSession) {
    Row(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Left column: player + world
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            GlassPanel(
                modifier = Modifier.fillMaxWidth(),
                corner = 13.dp,
                borderColor = MlnColors.Line,
                background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.7f))),
            ) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Kicker("Command Authority", color = MlnColors.Gold, fontSize = 8.5.sp)
                    Spacer(Modifier.height(6.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconBadge(icon = Icons.Rounded.Flag, size = 44.dp)
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = session.player.displayName,
                                color = MlnColors.GoldHi,
                                fontFamily = CapsFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 19.sp,
                                letterSpacing = 0.5.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            val subtitle = listOfNotNull(
                                session.player.role.takeIf { it.isNotBlank() },
                                session.player.stateName.takeIf { it.isNotBlank() },
                            ).joinToString(" · ").ifBlank { "Player state reported by the server" }
                            BodyText(subtitle, color = MlnColors.InkSoft, fontSize = 12.5.sp, maxLines = 1)
                        }
                    }
                    if (session.player.stateId.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            MiniStat(
                                label = "Nation ID",
                                value = session.player.stateId,
                                modifier = Modifier.weight(1f),
                            )
                            MiniStat(
                                label = "Player ID",
                                value = session.player.id.ifBlank { "—" },
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                }
            }

            GlassPanel(
                modifier = Modifier.fillMaxWidth(),
                corner = 13.dp,
                borderColor = MlnColors.Line,
                background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.7f))),
            ) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Kicker("World Clock", color = MlnColors.Gold, fontSize = 8.5.sp)
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MiniStat(
                            label = "Date",
                            value = session.world.time.ifBlank { "—" },
                            icon = Icons.Rounded.Schedule,
                            modifier = Modifier.weight(1.25f),
                        )
                        MiniStat(
                            label = "Turn",
                            value = if (session.world.turn > 0) session.world.turn.toString() else "—",
                            icon = Icons.Rounded.Timeline,
                            modifier = Modifier.weight(0.8f),
                        )
                        MiniStat(
                            label = "Status",
                            value = session.world.status.ifBlank { "Active" },
                            icon = Icons.Rounded.Speed,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    Spacer(Modifier.height(9.dp))
                    BodyText(
                        text = "Session data is live from ${vm.activeServer?.name.orEmpty()}. Actions you submit are sent to that server's API with your Hostaka session.",
                        color = MlnColors.InkDim,
                        fontSize = 11.5.sp,
                        maxLines = 3,
                    )
                }
            }
        }

        // Right column: resources + notices
        Column(
            modifier = Modifier
                .weight(1.12f)
                .fillMaxHeight()
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            GlassPanel(
                modifier = Modifier.fillMaxWidth(),
                corner = 13.dp,
                borderColor = MlnColors.Line,
                background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.7f))),
            ) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Rounded.Inventory2,
                            contentDescription = null,
                            tint = MlnColors.Gold,
                            modifier = Modifier.size(14.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Kicker("National Resources", color = MlnColors.Gold, fontSize = 8.5.sp)
                    }
                    Spacer(Modifier.height(7.dp))
                    if (session.resources.isEmpty()) {
                        BodyText(
                            text = "This server has not reported any resources yet.",
                            color = MlnColors.InkDim,
                            fontSize = 12.sp,
                        )
                    } else {
                        val columns = 2
                        session.resources.chunked(columns).forEach { rowItems ->
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(bottom = 6.dp),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                rowItems.forEach { item ->
                                    MiniStat(
                                        label = item.label.ifBlank { item.id },
                                        value = item.value.ifBlank { "—" },
                                        modifier = Modifier.weight(1f),
                                    )
                                }
                                repeat(columns - rowItems.size) {
                                    Spacer(Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
            }

            GlassPanel(
                modifier = Modifier.fillMaxWidth(),
                corner = 13.dp,
                borderColor = MlnColors.Line,
                background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.7f))),
            ) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Rounded.Notifications,
                            contentDescription = null,
                            tint = MlnColors.Gold,
                            modifier = Modifier.size(14.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Kicker("Dispatches", color = MlnColors.Gold, fontSize = 8.5.sp)
                    }
                    Spacer(Modifier.height(7.dp))
                    if (session.notices.isEmpty()) {
                        BodyText(
                            text = "No dispatches have arrived from the world server.",
                            color = MlnColors.InkDim,
                            fontSize = 12.sp,
                        )
                    } else {
                        session.notices.take(6).forEach { notice ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 6.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(MlnColors.Panel.copy(alpha = 0.4f))
                                    .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
                                    .padding(horizontal = 10.dp, vertical = 7.dp),
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = notice.title.ifBlank { "Dispatch" },
                                        color = MlnColors.GoldHi,
                                        fontFamily = CapsFont,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 11.5.sp,
                                        modifier = Modifier.weight(1f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (notice.time.isNotBlank()) {
                                        Text(
                                            text = notice.time,
                                            color = MlnColors.InkDim,
                                            fontFamily = CapsFont,
                                            fontSize = 8.sp,
                                            letterSpacing = 0.7.sp,
                                        )
                                    }
                                }
                                if (notice.body.isNotBlank()) {
                                    Spacer(Modifier.height(2.dp))
                                    BodyText(
                                        text = notice.body,
                                        color = MlnColors.InkSoft,
                                        fontSize = 11.5.sp,
                                        maxLines = 3,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun GameActionsTab(vm: MalinesViewModel) {
    val state = vm.gameSessionState
    var selectedAction by remember { mutableStateOf<GameAction?>(null) }

    GameContentShell {
        Column(Modifier.fillMaxSize().padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Rounded.Bolt,
                    contentDescription = null,
                    tint = MlnColors.Gold,
                    modifier = Modifier.size(15.dp),
                )
                Spacer(Modifier.width(6.dp))
                Kicker("Orders & Decisions", color = MlnColors.Gold, fontSize = 9.sp)
                Spacer(Modifier.width(9.dp))
                Box(
                    Modifier
                        .weight(1f)
                        .height(1.dp)
                        .background(Brush.horizontalGradient(listOf(MlnColors.LineSoft, Color.Transparent))),
                )
                if (state.session != null && !state.loading) {
                    Spacer(Modifier.width(9.dp))
                    GhostButton(
                        text = "Reload",
                        onClick = { vm.loadGameSession() },
                        icon = Icons.Rounded.Refresh,
                        height = 30.dp,
                        fontSize = 8.5.sp,
                    )
                }
            }
            Spacer(Modifier.height(9.dp))

            when {
                state.loading && state.session == null -> LoadingState(
                    text = "Loading available actions…",
                    modifier = Modifier.fillMaxSize(),
                )
                state.session == null -> BodyText(
                    text = state.error ?: "No game session is loaded. Open the Overview tab to retry joining this server.",
                    color = MlnColors.InkSoft,
                    fontSize = 13.sp,
                    modifier = Modifier.padding(20.dp),
                )
                else -> Row(
                    modifier = Modifier.fillMaxSize(),
                    horizontalArrangement = Arrangement.spacedBy(11.dp),
                ) {
                    // Action list
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        if (state.session.actions.isEmpty()) {
                            EmptyState(
                                icon = Icons.Rounded.Bolt,
                                title = "No Actions Available",
                                body = "The server did not publish any actions for your player right now. Refresh to check again.",
                                modifier = Modifier.fillMaxWidth(),
                            )
                        } else {
                            state.session.actions.forEach { action ->
                                ActionCard(action) { selectedAction = action }
                            }
                        }
                    }

                    // Receipts
                    Column(
                        modifier = Modifier
                            .weight(0.72f)
                            .fillMaxHeight()
                            .verticalScroll(rememberScrollState()),
                    ) {
                        Kicker("Order Log", color = MlnColors.Gold, fontSize = 8.5.sp)
                        Spacer(Modifier.height(7.dp))
                        if (vm.actionReceipts.isEmpty()) {
                            BodyText(
                                text = "Submitted orders and their server responses will appear here.",
                                color = MlnColors.InkDim,
                                fontSize = 12.sp,
                            )
                        } else {
                            vm.actionReceipts.forEach { receipt ->
                                ReceiptCard(receipt)
                                Spacer(Modifier.height(6.dp))
                            }
                        }
                    }
                }
            }
        }
    }

    selectedAction?.let { action ->
        ActionDialog(
            action = action,
            busy = vm.actionSubmitting,
            onDismiss = { if (!vm.actionSubmitting) selectedAction = null },
            onSubmit = { values ->
                vm.submitGameAction(action, values)
                selectedAction = null
            },
        )
    }
}

@Composable
private fun ActionCard(action: GameAction, onClick: () -> Unit) {
    val shape = RoundedCornerShape(12.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(
                Brush.horizontalGradient(listOf(MlnColors.Panel.copy(alpha = 0.7f), MlnColors.Panel.copy(alpha = 0.6f))),
                shape,
            )
            .border(1.dp, MlnColors.LineSoft, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = action.label,
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.5.sp,
                    letterSpacing = 0.3.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (action.sector.isNotBlank()) {
                    Spacer(Modifier.width(7.dp))
                    TagPill(action.sector)
                }
            }
            if (action.description.isNotBlank()) {
                Spacer(Modifier.height(3.dp))
                BodyText(
                    text = action.description,
                    color = MlnColors.InkSoft,
                    fontSize = 12.sp,
                    maxLines = 2,
                )
            }
            if (action.cost.isNotBlank()) {
                Spacer(Modifier.height(3.dp))
                Text(
                    text = "Cost  ${action.cost}",
                    color = MlnColors.Amber,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 8.5.sp,
                    letterSpacing = 0.9.sp,
                )
            }
        }
        Spacer(Modifier.width(10.dp))
        Text(
            text = "ISSUE →",
            color = MlnColors.Gold,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.5.sp,
            letterSpacing = 1.sp,
        )
    }
}

@Composable
private fun ReceiptCard(receipt: ActionReceipt) {
    val color = if (receipt.ok) MlnColors.Green else MlnColors.Red
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(11.dp))
            .background(MlnColors.Panel.copy(alpha = 0.5f))
            .border(1.dp, color.copy(alpha = 0.3f), RoundedCornerShape(11.dp))
            .padding(horizontal = 11.dp, vertical = 8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = if (receipt.ok) Icons.Rounded.CheckCircle else Icons.Rounded.ErrorOutline,
                contentDescription = null,
                tint = color,
                modifier = Modifier.size(14.dp),
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = receipt.actionLabel.ifBlank { "Order" },
                color = MlnColors.Ink,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Text(
                text = receipt.status.uppercase(),
                color = color,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 8.sp,
                letterSpacing = 0.8.sp,
            )
        }
        if (receipt.message.isNotBlank()) {
            Spacer(Modifier.height(3.dp))
            BodyText(
                text = receipt.message,
                color = MlnColors.InkSoft,
                fontSize = 11.5.sp,
                maxLines = 3,
            )
        }
    }
}

@Composable
private fun GameServerTab(vm: MalinesViewModel, server: ServerInfo) {
    GameContentShell {
        Row(
            modifier = Modifier.fillMaxSize().padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
            ) {
                Kicker("Connection & Health", color = MlnColors.Gold, fontSize = 8.5.sp)
                Spacer(Modifier.height(7.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MiniStat(
                        label = "Status",
                        value = server.status.replaceFirstChar { it.uppercase() },
                        modifier = Modifier.weight(1f),
                    )
                    MiniStat(
                        label = "Latency",
                        value = if (server.health.latencyMs > 0) "${server.health.latencyMs} ms" else "—",
                        modifier = Modifier.weight(1f),
                    )
                    MiniStat(
                        label = "Players",
                        value = if (server.health.playersMax > 0) {
                            "${server.health.playersOnline} / ${server.health.playersMax}"
                        } else {
                            "—"
                        },
                        modifier = Modifier.weight(1f),
                    )
                    MiniStat(
                        label = "Checked",
                        value = formatRelativeTime(server.health.lastCheckedAt),
                        modifier = Modifier.weight(1.2f),
                    )
                }
                Spacer(Modifier.height(9.dp))
                GlassPanel(
                    modifier = Modifier.fillMaxWidth(),
                    corner = 12.dp,
                    borderColor = MlnColors.Line,
                    background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.8f))),
                ) {
                    Column(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp)) {
                        ServerEndpoint(Icons.Rounded.Lan, "HTTP API", server.connection.api.ifBlank { "Not published" })
                        Spacer(Modifier.height(6.dp))
                        ServerEndpoint(Icons.Rounded.Speed, "WebSocket", server.connection.ws.ifBlank { "Not published" })
                        Spacer(Modifier.height(6.dp))
                        ServerEndpoint(Icons.Rounded.Schedule, "Health URL", server.connection.health.ifBlank { "Not published" })
                    }
                }
                if (server.health.error.isNotBlank()) {
                    Spacer(Modifier.height(7.dp))
                    ErrorBanner(message = "Health check: ${server.health.error}")
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
            ) {
                Kicker("World Manifest", color = MlnColors.Gold, fontSize = 8.5.sp)
                Spacer(Modifier.height(7.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MiniStat(
                        label = "World ID",
                        value = server.worldId.ifBlank { "—" },
                        modifier = Modifier.weight(1.3f),
                    )
                    MiniStat(
                        label = "Version",
                        value = server.worldVersion.ifBlank { "—" },
                        modifier = Modifier.weight(0.8f),
                    )
                    MiniStat(
                        label = "Spec",
                        value = server.specVersion.ifBlank { "—" },
                        modifier = Modifier.weight(0.8f),
                    )
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MiniStat(
                        label = "Owner",
                        value = server.ownerLabel,
                        modifier = Modifier.weight(1.2f),
                    )
                    MiniStat(
                        label = "Modules",
                        value = "${server.modules.size} · ${formatBytes(server.moduleBytes)}",
                        modifier = Modifier.weight(1f),
                    )
                }
                if (server.description.isNotBlank()) {
                    Spacer(Modifier.height(8.dp))
                    BodyText(
                        text = server.description,
                        color = MlnColors.InkSoft,
                        fontSize = 12.5.sp,
                        maxLines = 4,
                    )
                }
                if (server.modules.isNotEmpty()) {
                    Spacer(Modifier.height(9.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        server.modules.forEach { module ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(MlnColors.Panel.copy(alpha = 0.4f))
                                    .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(9.dp))
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Storage,
                                    contentDescription = null,
                                    tint = MlnColors.Gold.copy(alpha = 0.85f),
                                    modifier = Modifier.size(13.dp),
                                )
                                Spacer(Modifier.width(7.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = module.name.ifBlank { module.id },
                                        color = MlnColors.Ink,
                                        fontFamily = CapsFont,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (module.description.isNotBlank()) {
                                        BodyText(
                                            text = module.description,
                                            color = MlnColors.InkDim,
                                            fontSize = 10.5.sp,
                                            maxLines = 1,
                                        )
                                    }
                                }
                                Text(
                                    text = buildString {
                                        append(if (module.required) "Required" else "Optional")
                                        if (module.size > 0) append(" · ${formatBytes(module.size)}")
                                    },
                                    color = MlnColors.InkDim,
                                    fontFamily = CapsFont,
                                    fontSize = 8.sp,
                                    letterSpacing = 0.6.sp,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ServerEndpoint(icon: ImageVector, label: String, value: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MlnColors.Gold,
            modifier = Modifier.size(13.dp),
        )
        Spacer(Modifier.width(7.dp))
        Text(
            text = label.uppercase(),
            color = MlnColors.InkDim,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.sp,
            letterSpacing = 1.sp,
            modifier = Modifier.width(76.dp),
            maxLines = 1,
        )
        BodyText(
            text = value,
            color = if (value == "Not published") MlnColors.InkDim else MlnColors.Ink,
            fontSize = 11.5.sp,
            maxLines = 1,
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
internal fun ActionDialog(
    action: GameAction,
    busy: Boolean,
    onDismiss: () -> Unit,
    onSubmit: (Map<String, String>) -> Unit,
) {
    val values = remember(action.id) { mutableStateMapOf<String, String>() }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val panelWidth = minOf(500.dp, maxWidth - 36.dp).coerceAtLeast(280.dp)
            val panelMaxHeight = maxHeight - 28.dp
            val scrimInteraction = remember { MutableInteractionSource() }
            val panelInteraction = remember { MutableInteractionSource() }
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MlnColors.BgDeep.copy(alpha = 0.72f))
                    .clickable(
                        interactionSource = scrimInteraction,
                        indication = null,
                        onClick = onDismiss,
                    ),
                contentAlignment = Alignment.Center,
            ) {
                GlassPanel(
                    modifier = Modifier
                        .width(panelWidth)
                        .heightIn(max = panelMaxHeight)
                        .clickable(
                            interactionSource = panelInteraction,
                            indication = null,
                            onClick = {},
                        ),
                    corner = 18.dp,
                    borderColor = MlnColors.Line,
                    background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.98f), MlnColors.BgDeep.copy(alpha = 0.99f))),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 18.dp, vertical = 14.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Kicker(
                                    text = action.sector.ifBlank { "Order" } + "  ·  Issue Order",
                                    color = MlnColors.InkDim,
                                    fontSize = 8.5.sp,
                                )
                                Spacer(Modifier.height(1.dp))
                                Text(
                                    text = action.label,
                                    color = MlnColors.GoldHi,
                                    fontFamily = CapsFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 20.sp,
                                    letterSpacing = 0.6.sp,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            RoundIconButton(
                                icon = Icons.Rounded.Close,
                                contentDescription = "Close",
                                onClick = onDismiss,
                                size = 30.dp,
                                enabled = !busy,
                            )
                        }
                        if (action.description.isNotBlank()) {
                            Spacer(Modifier.height(6.dp))
                            BodyText(
                                text = action.description,
                                color = MlnColors.InkSoft,
                                fontSize = 13.sp,
                                maxLines = 4,
                            )
                        }
                        if (action.cost.isNotBlank()) {
                            Spacer(Modifier.height(5.dp))
                            Text(
                                text = "Cost: ${action.cost}",
                                color = MlnColors.Amber,
                                fontFamily = CapsFont,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 9.5.sp,
                                letterSpacing = 0.8.sp,
                            )
                        }
                        Spacer(Modifier.height(10.dp))

                        if (action.fields.isEmpty()) {
                            BodyText(
                                text = "This order takes no additional details. Confirm to send it to the world server.",
                                color = MlnColors.InkDim,
                                fontSize = 12.5.sp,
                            )
                        } else {
                            action.fields.forEach { field ->
                                ActionFieldInput(
                                    field = field,
                                    value = values[field.key].orEmpty(),
                                    onChange = { values[field.key] = it },
                                )
                                Spacer(Modifier.height(9.dp))
                            }
                        }

                        Spacer(Modifier.height(4.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            BodyText(
                                text = "Sent over HTTPS to ${action.id}",
                                color = MlnColors.InkDim,
                                fontSize = 11.sp,
                                maxLines = 1,
                                modifier = Modifier.weight(1f),
                            )
                            Spacer(Modifier.width(10.dp))
                            GhostButton(
                                text = "Cancel",
                                onClick = onDismiss,
                                enabled = !busy,
                                height = 38.dp,
                                fontSize = 10.sp,
                            )
                            Spacer(Modifier.width(8.dp))
                            PrimaryButton(
                                text = "Send Order",
                                onClick = { onSubmit(values.toMap()) },
                                enabled = !busy,
                                busy = busy,
                                height = 38.dp,
                                fontSize = 10.sp,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ActionFieldInput(
    field: ActionField,
    value: String,
    onChange: (String) -> Unit,
) {
    val type = field.type.lowercase()
    val label = field.label.ifBlank { field.key } + if (field.required) " *" else ""
    when {
        field.options.isNotEmpty() -> {
            Text(
                text = label.uppercase(),
                color = MlnColors.InkSoft,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 8.5.sp,
                letterSpacing = 1.35.sp,
            )
            Spacer(Modifier.height(4.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                field.options.forEach { option ->
                    val active = value == option
                    val shape = RoundedCornerShape(50)
                    Box(
                        modifier = Modifier
                            .clip(shape)
                            .background(if (active) MlnColors.Gold.copy(alpha = 0.22f) else MlnColors.Panel.copy(alpha = 0.4f), shape)
                            .border(1.dp, if (active) MlnColors.Gold.copy(alpha = 0.7f) else MlnColors.LineSoft, shape)
                            .clickable { onChange(if (active) "" else option) }
                            .padding(horizontal = 11.dp, vertical = 5.dp),
                    ) {
                        Text(
                            text = option,
                            color = if (active) MlnColors.GoldHi else MlnColors.InkSoft,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 9.5.sp,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
        type == "boolean" || type == "bool" -> {
            Text(
                text = label.uppercase(),
                color = MlnColors.InkSoft,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 8.5.sp,
                letterSpacing = 1.35.sp,
            )
            Spacer(Modifier.height(4.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("true" to "Yes", "false" to "No").forEach { (raw, text) ->
                    val active = value == raw
                    val shape = RoundedCornerShape(50)
                    Box(
                        modifier = Modifier
                            .clip(shape)
                            .background(if (active) MlnColors.Gold.copy(alpha = 0.22f) else MlnColors.Panel.copy(alpha = 0.4f), shape)
                            .border(1.dp, if (active) MlnColors.Gold.copy(alpha = 0.7f) else MlnColors.LineSoft, shape)
                            .clickable { onChange(if (active) "" else raw) }
                            .padding(horizontal = 14.dp, vertical = 5.dp),
                    ) {
                        Text(
                            text = text.uppercase(),
                            color = if (active) MlnColors.GoldHi else MlnColors.InkSoft,
                            fontFamily = CapsFont,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 9.5.sp,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
        else -> {
            val numeric = type in setOf("number", "integer", "int")
            MlnTextField(
                value = value,
                onValueChange = onChange,
                label = label,
                placeholder = field.placeholder.ifBlank { if (numeric) "Enter a number" else "Enter a value" },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                keyboardOptions = KeyboardOptions(
                    keyboardType = if (numeric) KeyboardType.Number else KeyboardType.Text,
                ),
            )
        }
    }
}
