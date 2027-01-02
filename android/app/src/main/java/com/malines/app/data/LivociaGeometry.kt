package com.malines.app.data

import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import org.json.JSONArray
import org.json.JSONObject

/**
 * Simplified province polygons from the server pack (map/provinces-poly.json).
 *
 * Coordinates are normalised to 0..1 equirectangular space so the canvas can
 * draw all provinces in a single scaled transform. Each province keeps its
 * polygon path for highlighting and hit-testing, while owner paths combine
 * every province of a country into one fill call for smooth panning.
 */
class LivociaGeometry(
    val provincePaths: Map<String, Path>,
    val ownerPaths: Map<String, Path>,
    private val rings: Map<String, List<FloatArray>>,
    private val bounds: Map<String, FloatArray>,
) {
    /** Point-in-polygon hit test in normalised 0..1 map coordinates. */
    fun hitTest(nx: Float, ny: Float): String? {
        for ((id, box) in bounds) {
            if (nx < box[0] || nx > box[2] || ny < box[1] || ny > box[3]) continue
            val provinceRings = rings[id] ?: continue
            var inside = false
            for (ring in provinceRings) {
                var j = ring.size - 2
                var i = 0
                while (i < ring.size) {
                    val xi = ring[i]
                    val yi = ring[i + 1]
                    val xj = ring[j]
                    val yj = ring[j + 1]
                    if (((yi > ny) != (yj > ny)) &&
                        (nx < (xj - xi) * (ny - yi) / (yj - yi) + xi)
                    ) {
                        inside = !inside
                    }
                    j = i
                    i += 2
                }
            }
            if (inside) return id
        }
        return null
    }

    companion object {
        fun parse(raw: String, ownerByProvince: Map<String, String>): LivociaGeometry {
            val root = JSONObject(raw)
            val list = root.optJSONArray("provinces") ?: JSONArray()
            val provincePaths = HashMap<String, Path>(list.length() * 2)
            val ownerPaths = HashMap<String, Path>()
            val rings = HashMap<String, List<FloatArray>>(list.length() * 2)
            val bounds = HashMap<String, FloatArray>(list.length() * 2)
            for (i in 0 until list.length()) {
                val entry = list.optJSONArray(i) ?: continue
                val id = entry.optString(0)
                val ringsArray = entry.optJSONArray(1) ?: continue
                val path = Path().apply { fillType = PathFillType.EvenOdd }
                val normalised = ArrayList<FloatArray>(ringsArray.length())
                var minX = Float.MAX_VALUE
                var minY = Float.MAX_VALUE
                var maxX = -Float.MAX_VALUE
                var maxY = -Float.MAX_VALUE
                val ownerId = ownerByProvince[id].orEmpty()
                val ownerPath = ownerPaths.getOrPut(ownerId) {
                    Path().apply { fillType = PathFillType.EvenOdd }
                }
                for (r in 0 until ringsArray.length()) {
                    val flat = ringsArray.optJSONArray(r) ?: continue
                    val count = flat.length()
                    if (count < 6) continue
                    val norm = FloatArray(count)
                    var k = 0
                    while (k < count) {
                        val lon = flat.optDouble(k, 0.0).toFloat()
                        val lat = flat.optDouble(k + 1, 0.0).toFloat()
                        val x = (lon + 180f) / 360f
                        val y = (90f - lat) / 180f
                        norm[k] = x
                        norm[k + 1] = y
                        if (x < minX) minX = x
                        if (x > maxX) maxX = x
                        if (y < minY) minY = y
                        if (y > maxY) maxY = y
                        k += 2
                    }
                    normalised.add(norm)
                    appendRing(path, norm)
                    appendRing(ownerPath, norm)
                }
                if (normalised.isNotEmpty()) {
                    provincePaths[id] = path
                    rings[id] = normalised
                    bounds[id] = floatArrayOf(minX, minY, maxX, maxY)
                }
            }
            return LivociaGeometry(provincePaths, ownerPaths, rings, bounds)
        }

        private fun appendRing(path: Path, ring: FloatArray) {
            path.moveTo(ring[0], ring[1])
            var k = 2
            while (k + 1 < ring.size) {
                path.lineTo(ring[k], ring[k + 1])
                k += 2
            }
            path.close()
        }
    }
}
