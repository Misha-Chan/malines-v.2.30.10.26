package com.malines.app.ui

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material.icons.rounded.Bolt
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.MalinesViewModel
import com.malines.app.data.GameAction
import com.malines.app.data.PresentationSection
import com.malines.app.data.SectionComponent
import com.malines.app.data.SectionItem
import java.io.File

/**
 * Generic renderer for server-defined sections. A server can add a new tab
 * purely by listing components (heading/text/stats/list/cards/image/actions/
 * divider) in its session presentation; no APK update is required.
 */
@Composable
fun DynamicSectionTab(vm: MalinesViewModel, section: PresentationSection) {
    val state = vm.gameSessionState
    val session = state.session
    val presentation = vm.presentationState
    var selectedAction by remember { mutableStateOf<GameAction?>(null) }

    GameContentShell {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Rounded.Bolt,
                    contentDescription = null,
                    tint = MlnColors.Gold,
                    modifier = Modifier.size(15.dp),
                )
                Spacer(Modifier.width(6.dp))
                Kicker(section.label, color = MlnColors.Gold, fontSize = 9.sp)
                Spacer(Modifier.width(9.dp))
                Box(
                    Modifier
                        .weight(1f)
                        .height(1.dp)
                        .background(
                            Brush.horizontalGradient(listOf(MlnColors.LineSoft, androidx.compose.ui.graphics.Color.Transparent)),
                        ),
                )
                if (state.offline) {
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "OFFLINE CACHE",
                        color = MlnColors.Amber,
                        fontFamily = CapsFont,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 8.sp,
                        letterSpacing = 0.8.sp,
                    )
                }
            }

            if (section.components.isEmpty()) {
                BodyText(
                    text = "This server section has no components yet.",
                    color = MlnColors.InkDim,
                    fontSize = 13.sp,
                )
            } else {
                section.components.forEach { component ->
                    SectionComponentView(
                        vm = vm,
                        component = component,
                        presentationFiles = presentation.files,
                        onAction = { actionId ->
                            val action = session?.actions?.firstOrNull { it.id == actionId }
                            if (action != null) selectedAction = action
                            else vm.showToast("This action is not available right now")
                        },
                    )
                }
            }
        }
    }

    selectedAction?.let { action ->
        ActionDialog(
            action = action,
            busy = vm.actionSubmitting,
            onDismiss = { selectedAction = null },
            onSubmit = { values ->
                selectedAction = null
                vm.submitGameAction(action, values)
            },
        )
    }
}

@Composable
private fun SectionComponentView(
    vm: MalinesViewModel,
    component: SectionComponent,
    presentationFiles: Map<String, File>,
    onAction: (String) -> Unit,
) {
    when (component.type) {
        "heading", "title" -> {
            val text = component.text.ifBlank { component.title }
            if (text.isNotBlank()) {
                Text(
                    text = text,
                    color = when (component.tone) {
                        "muted" -> MlnColors.InkSoft
                        "error" -> MlnColors.Red
                        else -> MlnColors.GoldHi
                    },
                    fontFamily = if (component.level <= 1) CapsFont else SerifFont,
                    fontWeight = if (component.level <= 1) FontWeight.Bold else FontWeight.SemiBold,
                    fontSize = when (component.level) {
                        1 -> 21.sp
                        2 -> 17.sp
                        else -> 14.sp
                    },
                    letterSpacing = if (component.level <= 1) 0.8.sp else 0.4.sp,
                    lineHeight = when (component.level) {
                        1 -> 25.sp
                        2 -> 21.sp
                        else -> 18.sp
                    },
                )
            }
        }

        "text", "paragraph", "quote", "markdown" -> {
            val text = component.text.ifBlank { component.title }
            if (text.isNotBlank()) {
                if (component.type == "quote") {
                    QuoteText(
                        text = text,
                        color = if (component.tone == "muted") MlnColors.InkDim else MlnColors.InkSoft,
                        fontSize = 16.sp,
                        maxLines = 12,
                    )
                } else {
                    BodyText(
                        text = text,
                        color = when (component.tone) {
                            "muted" -> MlnColors.InkDim
                            "error" -> MlnColors.Red
                            "accent" -> MlnColors.GoldHi
                            else -> MlnColors.InkSoft
                        },
                        fontSize = if (component.type == "markdown") 14.sp else 13.5.sp,
                        maxLines = 40,
                    )
                }
            }
        }

        "stats" -> {
            if (component.items.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    component.items.chunked(2).forEach { rowItems ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            rowItems.forEach { item ->
                                MiniStat(
                                    label = item.label.ifBlank { item.title },
                                    value = item.value.ifBlank { item.body },
                                    modifier = Modifier.weight(1f),
                                )
                            }
                            if (rowItems.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        "list" -> {
            if (component.items.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    component.items.forEach { item ->
                        SectionListItem(vm, item, presentationFiles, onAction)
                    }
                }
            }
        }

        "cards" -> {
            if (component.items.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    component.items.forEach { item ->
                        GlassPanel(
                            modifier = Modifier.fillMaxWidth(),
                            corner = 12.dp,
                            borderColor = MlnColors.LineSoft,
                        ) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(11.dp),
                                verticalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                item.asset.takeIf { it.isNotBlank() }?.let { asset ->
                                    AssetImage(path = asset, files = presentationFiles, maxHeight = 150)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f)) {
                                        if (item.title.isNotBlank()) {
                                            Text(
                                                text = item.title,
                                                color = MlnColors.GoldHi,
                                                fontFamily = CapsFont,
                                                fontWeight = FontWeight.SemiBold,
                                                fontSize = 13.sp,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                        if (item.body.isNotBlank()) {
                                            Spacer(Modifier.height(2.dp))
                                            BodyText(
                                                text = item.body,
                                                color = MlnColors.InkSoft,
                                                fontSize = 12.5.sp,
                                                maxLines = 6,
                                            )
                                        }
                                    }
                                    if (item.value.isNotBlank()) {
                                        Spacer(Modifier.width(8.dp))
                                        Text(
                                            text = item.value,
                                            color = MlnColors.Gold,
                                            fontFamily = CapsFont,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 12.sp,
                                            maxLines = 2,
                                            textAlign = TextAlign.End,
                                        )
                                    }
                                }
                                if (item.actionId.isNotBlank()) {
                                    GhostButton(
                                        text = item.label.ifBlank { "Open" },
                                        onClick = { onAction(item.actionId) },
                                        height = 32.dp,
                                        fontSize = 9.sp,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        "image" -> {
            if (component.asset.isNotBlank()) {
                AssetImage(
                    path = component.asset,
                    files = presentationFiles,
                    maxHeight = 240,
                    caption = component.text.ifBlank { component.title },
                )
            }
        }

        "actions", "buttons" -> {
            val buttons = mutableListOf<Pair<String, String>>()
            component.actionIds.forEach { id ->
                buttons += id to (component.label.ifBlank { id })
            }
            component.items.forEach { item ->
                if (item.actionId.isNotBlank()) {
                    buttons += item.actionId to item.label.ifBlank { item.title.ifBlank { item.actionId } }
                }
            }
            component.actionId.takeIf { it.isNotBlank() }?.let { id ->
                buttons += id to component.label.ifBlank { component.title.ifBlank { id } }
            }
            if (buttons.isNotEmpty()) {
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    buttons.forEach { (actionId, label) ->
                        GhostButton(
                            text = label,
                            onClick = { onAction(actionId) },
                            height = 36.dp,
                            fontSize = 9.5.sp,
                        )
                    }
                }
            }
        }

        "button" -> {
            val actionId = component.actionId.ifBlank { component.value }
            if (actionId.isNotBlank()) {
                PrimaryButton(
                    text = component.label.ifBlank { component.title.ifBlank { actionId } },
                    onClick = { onAction(actionId) },
                    height = 38.dp,
                    fontSize = 10.sp,
                )
            }
        }

        "divider" -> {
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(Brush.horizontalGradient(listOf(MlnColors.Line, MlnColors.LineSoft))),
            )
        }

        "spacer" -> Spacer(Modifier.height(10.dp))

        else -> {
            // Unknown component types are skipped rather than crashing; newer
            // components remain forward-compatible with older clients.
            val text = component.text.ifBlank { component.title }
            if (text.isNotBlank()) {
                BodyText(text = text, color = MlnColors.InkSoft, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun SectionListItem(
    vm: MalinesViewModel,
    item: SectionItem,
    presentationFiles: Map<String, File>,
    onAction: (String) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(MlnColors.Panel.copy(alpha = 0.55f))
            .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp))
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            if (item.title.isNotBlank()) {
                Text(
                    text = item.title,
                    color = MlnColors.GoldHi,
                    fontFamily = CapsFont,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            if (item.body.isNotBlank()) {
                BodyText(
                    text = item.body,
                    color = MlnColors.InkSoft,
                    fontSize = 11.5.sp,
                    maxLines = 4,
                )
            }
            if (item.asset.isNotBlank()) {
                Spacer(Modifier.height(5.dp))
                AssetImage(path = item.asset, files = presentationFiles, maxHeight = 120)
            }
        }
        if (item.value.isNotBlank()) {
            Spacer(Modifier.width(8.dp))
            Text(
                text = item.value,
                color = MlnColors.Gold,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.5.sp,
                maxLines = 2,
                textAlign = TextAlign.End,
            )
        }
        if (item.actionId.isNotBlank()) {
            Spacer(Modifier.width(8.dp))
            GhostButton(
                text = item.label.ifBlank { "Open" },
                onClick = { onAction(item.actionId) },
                height = 30.dp,
                fontSize = 8.5.sp,
            )
        }
    }
}

@Composable
private fun AssetImage(
    path: String,
    files: Map<String, File>,
    maxHeight: Int,
    caption: String = "",
) {
    val file = files[path] ?: files.entries.firstOrNull { it.key == path || it.key.endsWith("/$path") }?.value
    val bitmap = remember(file?.absolutePath, file?.lastModified()) {
        file?.let { runCatching { BitmapFactory.decodeFile(it.absolutePath) }.getOrNull() }
    }
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap.asImageBitmap(),
                contentDescription = caption.ifBlank { null },
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = maxHeight.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp)),
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(74.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(MlnColors.Panel.copy(alpha = 0.55f))
                    .border(1.dp, MlnColors.LineSoft, RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "IMAGE · $path",
                    color = MlnColors.InkDim,
                    fontFamily = CapsFont,
                    fontSize = 8.5.sp,
                    letterSpacing = 0.8.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (caption.isNotBlank()) {
            BodyText(text = caption, color = MlnColors.InkDim, fontSize = 11.sp, maxLines = 3)
        }
    }
}
