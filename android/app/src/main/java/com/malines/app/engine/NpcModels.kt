package com.malines.app.engine

import kotlin.math.roundToInt

/** Actions an NPC state can take in one council tick. */
enum class NpcAction(
    val labelAr: String,
    val treasuryCost: Double = 0.0,
    val risk: Double = 0.0,
) {
    FORTIFY("تحصين", 10.0, 0.05),
    MOBILIZE("تعبئة", 15.0, 0.35),
    ATTACK("هجوم", 25.0, 0.80),
    WITHDRAW("انسحاب", 0.0, 0.15),
    WARN("إنذار", 0.0, 0.10),
    SANCTION("عقوبات", 5.0, 0.25),
    ALLY("تحالف", 0.0, 0.10),
    TRADE("تجارة", 0.0, 0.05),
    BUILD("بناء", 20.0, 0.05),
    APPEASE("تهدئة", 5.0, 0.10),
}

/** Fixed character traits of a state. Values are in 0..1. */
data class Personality(
    val aggression: Double,
    val caution: Double,
    val opportunism: Double,
    val honor: Double,
    val economicFocus: Double,
) {
    init {
        val values = listOf(aggression, caution, opportunism, honor, economicFocus)
        require(values.all { it in 0.0..1.0 }) { "Personality values must be in 0..1" }
    }
}

enum class RedLineType(val labelAr: String) {
    BORDER_MASS("حشد على الحدود"),
    TREATY_BREACH("نقض معاهدة"),
    CAPITAL_THREAT("تهديد العاصمة"),
}

data class RedLine(val type: RedLineType, val threshold: Double)

/** Accumulated attitude toward the player. */
data class Memory(
    val trust: Double = 0.5,
    val grudge: Double = 0.0,
    val threat: Double = 0.15,
)

data class NpcState(
    val id: String,
    val nameAr: String,
    val personality: Personality,
    val redLines: List<RedLine> = emptyList(),
    val memory: Memory = Memory(),
    val intelConfidence: Double = 0.6,
    val army: Double,
    val treasury: Double,
    val supply: Double = 0.7,
    val stability: Double = 0.6,
    val defense: Double = 0.3,
    val development: Double = 0.3,
    val bordersPlayer: Boolean = false,
    val hadTreatyWithPlayer: Boolean = false,
    val alliedWithPlayer: Boolean = false,
    val atWarWithPlayer: Boolean = false,
    val lastAction: NpcAction? = null,
)

data class PlayerState(
    val id: String = "ottoman",
    val nameAr: String = "الدولة العثمانية",
    val army: Double = 24_000.0,
    val treasury: Double = 120.0,
    val borderPressure: Double = 0.0,
    val treaties: Set<String> = emptySet(),
    val brokenTreaties: Set<String> = emptySet(),
    val engagedElsewhere: Boolean = false,
)

enum class NpcLogKind { PLAYER, DECISION, DIPLOMACY }

data class NpcLogEntry(
    val tick: Int,
    val gameTime: String,
    val stateId: String,
    val stateName: String,
    val action: String,
    val reasonAr: String,
    val kind: NpcLogKind = NpcLogKind.DECISION,
)

data class ScoredAction(
    val action: NpcAction,
    val utility: Double,
    val noteAr: String,
)

data class NpcDecision(
    val stateId: String,
    val stateName: String,
    val tick: Int,
    val action: NpcAction,
    val utility: Double,
    val reasonAr: String,
    val trigger: RedLineType?,
    val estimatedPlayerArmy: Double,
    val confidence: Double,
    val threat: Double,
    val alternatives: List<ScoredAction> = emptyList(),
)

data class NpcWorld(
    val tick: Int = 0,
    val player: PlayerState = PlayerState(),
    val states: List<NpcState> = emptyList(),
    val lastDecisions: List<NpcDecision> = emptyList(),
    val log: List<NpcLogEntry> = emptyList(),
) {
    val gameTime: String get() = NpcCalendar.label(tick)

    fun state(id: String): NpcState = states.first { it.id == id }

    fun withState(state: NpcState): NpcWorld =
        copy(states = states.map { if (it.id == state.id) state else it })
}

object NpcCalendar {
    private val months = listOf(
        "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
        "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
    )

    fun label(tick: Int): String {
        val safeTick = tick.coerceAtLeast(0)
        return "${months[safeTick % 12]} ${1901 + safeTick / 12}"
    }
}

internal fun clamp01(value: Double): Double = value.coerceIn(0.0, 1.0)

internal fun lerp(from: Double, to: Double, t: Double): Double = from + (to - from) * t

internal fun round3(value: Double): Double = kotlin.math.round(value * 1000.0) / 1000.0

internal fun percent(value: Double): Int = (value.coerceIn(0.0, 1.0) * 100).roundToInt()
