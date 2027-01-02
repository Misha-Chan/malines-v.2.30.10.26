package com.malines.app.ui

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Lan
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.Storage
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.MalinesViewModel
import com.malines.app.data.ServerInfo
import com.malines.app.data.formatBytes
import com.malines.app.data.formatRelativeTime

private enum class ServerFilter(val label: String) {
    All("All"),
    Online("Online"),
    Available("Playable"),
}

@Composable
fun ServerBrowserScreen(vm: MalinesViewModel) {
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf(ServerFilter.All) }
    val state = vm.serverListState
    val all = state.servers
    val filtered = all.filter { server ->
        val matchesQuery = query.isBlank() || listOf(
            server.name,
            server.description,
            server.ownerLabel,
            server.worldLabel,
            server.tags.joinToString(" "),
        ).any { it.contains(query.trim(), ignoreCase = true) }
        val matchesFilter = when (filter) {
            ServerFilter.All -> true
            ServerFilter.Online -> server.status.equals("online", ignoreCase = true)
            ServerFilter.Available -> server.hasConnection
        }
        matchesQuery && matchesFilter
    }

    SceneBackground(modifier = Modifier.fillMaxSize(), darken = 0.5f, leftScrim = false) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 22.dp, vertical = 14.dp),
        ) {
            ServerTopBar(
                loading = state.loading,
                count = all.size,
                onBack = { vm.backToHome() },
                onRefresh = { vm.refreshServers() },
            )
            Spacer(Modifier.height(10.dp))

            state.error?.let { message ->
                ErrorBanner(
                    message = message,
                    onRetry = { vm.refreshServers() },
                )
                Spacer(Modifier.height(8.dp))
            }

            when {
                state.loading && all.isEmpty() -> {
                    LoadingState(
                        text = "Contacting the Malines registry…",
                        modifier = Modifier.weight(1f),
                    )
                }
                all.isEmpty() && state.loaded -> {
                    EmptyState(
                        icon = Icons.Rounded.Dns,
                        title = "No Servers Published",
                        body = "The registry at mln.hostaka.fun is reachable, but no Malines worlds are published right now. Pull refresh when a host opens a server.",
                        actionLabel = "Refresh Directory",
                        onAction = { vm.refreshServers() },
                        modifier = Modifier.weight(1f),
                    )
                }
                else -> {
                    Row(
                        modifier = Modifier.fillMaxSize(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        // Left: search + list
                        GlassPanel(
                            modifier = Modifier
                                .weight(0.9f)
                                .fillMaxHeight(),
                            corner = 16.dp,
                            borderColor = MlnColors.LineSoft,
                        ) {
                            Column(Modifier.fillMaxSize().padding(10.dp)) {
                                MlnTextField(
                                    value = query,
                                    onValueChange = { query = it },
                                    placeholder = "Search servers, owners, tags…",
                                    modifier = Modifier.fillMaxWidth(),
                                    trailingIcon = {
                                        if (query.isNotBlank()) {
                                            Box(
                                                modifier = Modifier
                                                    .size(22.dp)
                                                    .clip(RoundedCornerShape(50))
                                                    .clickable { query = "" },
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Rounded.Close,
                                                    contentDescription = "Clear search",
                                                    tint = MlnColors.InkDim,
                                                    modifier = Modifier.size(14.dp),
                                                )
                                            }
                                        } else {
                                            Icon(
                                                imageVector = Icons.Rounded.Search,
                                                contentDescription = null,
                                                tint = MlnColors.InkDim,
                                                modifier = Modifier.size(16.dp),
                                            )
                                        }
                                    },
                                )
                                Spacer(Modifier.height(7.dp))
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    ServerFilter.entries.forEach { item ->
                                        FilterChip(
                                            label = item.label,
                                            active = filter == item,
                                            onClick = { filter = item },
                                        )
                                    }
                                    Spacer(Modifier.weight(1f))
                                    Text(
                                        text = "${filtered.size} / ${all.size}",
                                        color = MlnColors.InkDim,
                                        fontFamily = CapsFont,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 8.5.sp,
                                        letterSpacing = 1.sp,
                                    )
                                }
                                Spacer(Modifier.height(7.dp))
                                if (filtered.isEmpty()) {
                                    EmptyState(
                                        icon = Icons.Rounded.Explore,
                                        title = "No Matches",
                                        body = "No published server matches this search. Clear the filters to see every world.",
                                        modifier = Modifier.fillMaxWidth().weight(1f),
                                    )
                                } else {
                                    LazyColumn(
                                        modifier = Modifier.fillMaxWidth().weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(5.dp),
                                    ) {
                                        items(filtered, key = { it.id.ifBlank { it.name } }) { server ->
                                            ServerRow(
                                                server = server,
                                                selected = vm.selectedServerId == server.id,
                                                onClick = { vm.selectServer(server) },
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // Right: details
                        GlassPanel(
                            modifier = Modifier
                                .weight(1.25f)
                                .fillMaxHeight(),
                            corner = 16.dp,
                            borderColor = MlnColors.LineSoft,
                        ) {
                            ServerDetailPane(vm)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ServerTopBar(
    loading: Boolean,
    count: Int,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RoundIconButton(
            icon = Icons.AutoMirrored.Rounded.ArrowBack,
            contentDescription = "Back",
            onClick = onBack,
            size = 34.dp,
        )
        Spacer(Modifier.width(11.dp))
        Column(Modifier.weight(1f)) {
            Kicker("Malines Registry  ·  mln.hostaka.fun", color = MlnColors.Gold, fontSize = 8.5.sp)
            Text(
                text = "CHOOSE A SERVER",
                color = MlnColors.GoldHi,
                fontFamily = CapsFont,
                fontWeight = FontWeight.Bold,
                fontSize = 21.sp,
                letterSpacing = 1.3.sp,
                maxLines = 1,
            )
        }
        Text(
            text = "$count PUBLISHED",
            color = MlnColors.InkSoft,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 9.sp,
            letterSpacing = 1.1.sp,
        )
        Spacer(Modifier.width(10.dp))
        RoundIconButton(
            icon = Icons.Rounded.Refresh,
            contentDescription = "Refresh servers",
            onClick = onRefresh,
            size = 34.dp,
            enabled = !loading,
            tint = if (loading) MlnColors.InkDim else MlnColors.Ink,
        )
    }
}

@Composable
private fun FilterChip(label: String, active: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(50)
    Box(
        modifier = Modifier
            .clip(shape)
            .background(if (active) MlnColors.Gold.copy(alpha = 0.2f) else MlnColors.Panel.copy(alpha = 0.3f), shape)
            .border(1.dp, if (active) MlnColors.Gold.copy(alpha = 0.65f) else MlnColors.LineSoft, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 4.dp),
    ) {
        Text(
            text = label.uppercase(),
            color = if (active) MlnColors.GoldHi else MlnColors.InkSoft,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.5.sp,
            letterSpacing = 1.sp,
            maxLines = 1,
        )
    }
}

@Composable
private fun ServerRow(server: ServerInfo, selected: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(12.dp)
    val border = if (selected) MlnColors.Gold.copy(alpha = 0.55f) else MlnColors.LineSoft
    val bg = if (selected) {
        Brush.horizontalGradient(listOf(MlnColors.Gold.copy(alpha = 0.17f), MlnColors.Panel.copy(alpha = 0.5f)))
    } else {
        Brush.horizontalGradient(listOf(MlnColors.Panel.copy(alpha = 0.55f), MlnColors.Panel.copy(alpha = 0.4f)))
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bg, shape)
            .border(1.dp, border, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = server.name,
                color = if (selected) MlnColors.GoldHi else MlnColors.Ink,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                letterSpacing = 0.3.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(6.dp))
            StatusBadge(status = server.status, compact = true)
        }
        Spacer(Modifier.height(3.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            BodyText(
                text = server.description.ifBlank { server.worldLabel }.take(90),
                color = MlnColors.InkDim,
                fontSize = 11.5.sp,
                maxLines = 1,
                modifier = Modifier.weight(1f),
            )
        }
        Spacer(Modifier.height(4.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = server.ownerLabel,
                color = MlnColors.InkSoft,
                fontFamily = QuoteFont,
                fontSize = 11.sp,
                maxLines = 1,
                modifier = Modifier.weight(1f),
            )
            if (server.health.playersMax > 0 || server.health.playersOnline > 0) {
                Icon(
                    imageVector = Icons.Rounded.Groups,
                    contentDescription = null,
                    tint = MlnColors.InkDim,
                    modifier = Modifier.size(12.dp),
                )
                Spacer(Modifier.width(3.dp))
                Text(
                    text = "${server.health.playersOnline}/${server.health.playersMax}",
                    color = MlnColors.InkSoft,
                    fontFamily = CapsFont,
                    fontSize = 8.5.sp,
                )
            }
        }
    }
}

@Composable
private fun ServerDetailPane(vm: MalinesViewModel) {
    val server = vm.serverDetailState.server
    val detailLoading = vm.serverDetailState.loading
    val detailError = vm.serverDetailState.error

    if (server == null) {
        EmptyState(
            icon = Icons.Rounded.Dns,
            title = "Select a Server",
            body = "Choose a published world from the list to inspect its connection, health and modules.",
            modifier = Modifier.fillMaxSize(),
        )
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 13.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            IconBadge(
                icon = Icons.Rounded.Public,
                size = 42.dp,
            )
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    text = server.name,
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 19.sp,
                    letterSpacing = 0.6.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    BodyText(
                        text = server.ownerLabel,
                        color = MlnColors.InkSoft,
                        fontSize = 12.sp,
                        maxLines = 1,
                    )
                    Spacer(Modifier.width(7.dp))
                    Text("·", color = MlnColors.InkDim, fontSize = 12.sp)
                    Spacer(Modifier.width(7.dp))
                    BodyText(
                        text = server.worldLabel + if (server.worldVersion.isNotBlank()) " v${server.worldVersion}" else "",
                        color = MlnColors.InkDim,
                        fontSize = 12.sp,
                        maxLines = 1,
                    )
                }
            }
            Spacer(Modifier.width(8.dp))
            StatusBadge(status = server.status)
        }

        if (server.description.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            BodyText(
                text = server.description,
                color = MlnColors.Ink,
                fontSize = 13.sp,
                maxLines = 4,
            )
        }

        if (server.tags.isNotEmpty()) {
            Spacer(Modifier.height(7.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                server.tags.take(5).forEach { tag -> TagPill(tag) }
            }
        }

        if (detailError != null) {
            Spacer(Modifier.height(8.dp))
            ErrorBanner(message = detailError, onRetry = { vm.selectServer(server) })
        }
        if (detailLoading) {
            Spacer(Modifier.height(8.dp))
            Text(
                text = "Syncing live details…",
                color = MlnColors.Gold,
                fontFamily = QuoteFont,
                fontSize = 12.sp,
            )
        }

        Spacer(Modifier.height(10.dp))
        SectionLabel("SERVER HEALTH")
        Spacer(Modifier.height(5.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            MiniStat(
                label = "Status",
                value = server.status.replaceFirstChar { it.uppercase() },
                valueColor = when (server.status.lowercase()) {
                    "online" -> MlnColors.Green
                    "offline" -> MlnColors.Red
                    "maintenance" -> MlnColors.Amber
                    else -> MlnColors.Blue
                },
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
                label = "Latency",
                value = if (server.health.latencyMs > 0) "${server.health.latencyMs} ms" else "—",
                modifier = Modifier.weight(1f),
            )
            MiniStat(
                label = "Checked",
                value = formatRelativeTime(server.health.lastCheckedAt),
                modifier = Modifier.weight(1.2f),
            )
        }
        if (server.health.error.isNotBlank()) {
            Spacer(Modifier.height(6.dp))
            BodyText(
                text = "Health check: ${server.health.error}",
                color = MlnColors.Red.copy(alpha = 0.85f),
                fontSize = 11.5.sp,
                maxLines = 2,
            )
        }

        Spacer(Modifier.height(10.dp))
        SectionLabel("CONNECTION")
        Spacer(Modifier.height(5.dp))
        GlassPanel(
            modifier = Modifier.fillMaxWidth(),
            corner = 12.dp,
            borderColor = MlnColors.Line,
            background = Brush.verticalGradient(listOf(MlnColors.Panel.copy(alpha = 0.8f), MlnColors.BgDeep.copy(alpha = 0.8f))),
        ) {
            Column(Modifier.fillMaxWidth().padding(horizontal = 11.dp, vertical = 8.dp)) {
                EndpointLine(Icons.Rounded.Lan, "HTTP API", server.connection.api.ifBlank { "Not published" })
                Spacer(Modifier.height(5.dp))
                EndpointLine(Icons.Rounded.Speed, "WebSocket", server.connection.ws.ifBlank { "Not published" })
                if (server.connection.health.isNotBlank()) {
                    Spacer(Modifier.height(5.dp))
                    EndpointLine(Icons.Rounded.Schedule, "Health URL", server.connection.health)
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        SectionLabel("WORLD PACKAGE")
        Spacer(Modifier.height(5.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            MiniStat(
                label = "World ID",
                value = server.worldId.ifBlank { "—" },
                modifier = Modifier.weight(1.3f),
            )
            MiniStat(
                label = "Spec",
                value = server.specVersion.ifBlank { "—" },
                modifier = Modifier.weight(1f),
            )
            MiniStat(
                label = "Modules",
                value = "${server.modules.size} · ${formatBytes(server.moduleBytes)}",
                modifier = Modifier.weight(1.1f),
            )
        }
        if (server.modules.isNotEmpty()) {
            Spacer(Modifier.height(7.dp))
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                server.modules.take(6).forEach { module ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(9.dp))
                            .background(MlnColors.Panel.copy(alpha = 0.4f))
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Storage,
                            contentDescription = null,
                            tint = MlnColors.Gold.copy(alpha = 0.85f),
                            modifier = Modifier.size(14.dp),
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
                                if (module.version.isNotBlank()) append(" · ${module.version}")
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

        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                BodyText(
                    text = if (server.hasConnection) {
                        "Selecting this server saves it as your last session so Continue can resume it."
                    } else {
                        "This listing does not publish a playable connection endpoint yet."
                    },
                    color = MlnColors.InkDim,
                    fontSize = 11.5.sp,
                    maxLines = 2,
                )
            }
            Spacer(Modifier.width(10.dp))
            PrimaryButton(
                text = "Enter Server",
                onClick = { vm.enterSelectedServer() },
                enabled = server.hasConnection && !detailLoading,
                icon = Icons.Rounded.PlayArrow,
                height = 40.dp,
                fontSize = 10.5.sp,
            )
        }
        Spacer(Modifier.height(4.dp))
    }
}

@Composable
private fun SectionLabel(text: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier
                .size(4.dp)
                .clip(RoundedCornerShape(50))
                .background(MlnColors.Gold),
        )
        Spacer(Modifier.width(6.dp))
        Text(
            text = text,
            color = MlnColors.InkSoft,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.5.sp,
            letterSpacing = 1.4.sp,
        )
        Spacer(Modifier.width(8.dp))
        Box(
            Modifier
                .weight(1f)
                .height(1.dp)
                .background(
                    Brush.horizontalGradient(listOf(MlnColors.LineSoft, Color.Transparent)),
                ),
        )
    }
}

@Composable
private fun EndpointLine(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    value: String,
) {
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
