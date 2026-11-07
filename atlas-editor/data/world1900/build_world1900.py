#!/usr/bin/env python3
"""Build a detailed 1900 world map for the Malines Atlas Editor.

The result is a GeoJSON FeatureCollection with exactly 7,000 single-ring
Polygon features.  Land provinces are derived from Natural Earth 1:10m
admin-1 units, assigned to the CShapes 2.0 political entities that existed on
1900-01-01, and subdivided with organic line cuts where a more detailed map is
needed.  Seas and oceans come from Natural Earth 1:10m marine polygons.

The data are deliberately kept as ordinary GeoJSON so the editor (and the game
pipeline) can read them without any proprietary GIS dependency.

Usage:
    python3 build_world1900.py

Inputs (download separately, see README):
    raw/CShapes-2.0.geojson
    raw/admin1/ne_10m_admin_1_states_provinces.shp
    raw/admin0/ne_10m_admin_0_countries.shp
    raw/marine/ne_10m_geography_marine_polys.shp
    raw/ocean/ne_10m_ocean.shp

Outputs:
    atlas-editor/test-data/world1900.geojson
    atlas-editor/test-data/world1900.atlas.json
"""

from __future__ import annotations

import argparse
import hashlib
import heapq
import json
import math
import pickle
import random
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Iterable

import shapefile
from pyproj import Geod
from shapely import STRtree, make_valid, voronoi_polygons
from shapely.geometry import (
    GeometryCollection,
    LineString,
    MultiPolygon,
    Point,
    Polygon,
    shape,
)
from shapely.ops import nearest_points, split, unary_union

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"
CACHE = ROOT / "cache"
OUT_DIR = ROOT.parent.parent / "test-data"

TARGET_TOTAL = 7000
PART_MIN_AREA = 100.0       # keep extra islands above this size (km2)
CROSS_MIN_AREA = 100.0      # split an admin unit when a second owner is larger
CROSS_MIN_FRACTION = 0.015  # ... and represents at least 1.5% of the unit
PIECE_MIN_AREA = 50.0       # ignore slivers created by clipping
SEA_MIN_AREA = 500.0        # ignore very small named water bodies
SIMPLIFY_TOLERANCE = 0.0035 # degrees, roughly 300-400 m at the equator
COORD_DIGITS = 4
RNG = random.Random(1900)

# Some Natural Earth admin-1 sets are extremely fine-grained for very small
# territories (Malta, Barbados, etc.) or for uninhabited polar regions.  These
# caps keep the 7,000-province budget historically plausible without making
# the map coarse.
MAX_OWNER_UNITS: dict[str, int] = {
    "antarctica": 1,
    "svalbard": 4,
    "unclaimed": 6,
    "cs_31": 10,   # Bahamas
    "cs_51": 8,    # Jamaica
    "cs_52": 8,    # Trinidad and Tobago
    "cs_53": 4,    # Barbados
    "cs_65": 6,    # Guadeloupe
    "cs_338": 6,   # Malta
    "cs_390": 45,  # Denmark, Greenland, Faroe Islands
    "cs_402": 8,   # Cape Verde
    "cs_500": 30,  # Uganda
    "cs_590": 15,  # Mauritius / Seychelles
    "cs_800": 70,  # Siam
}

# Mainland owners whose admin-1 data is too fine-grained for a 1900 province
# map.  Their territory is repartitioned into the capped number of provinces
# instead of dropping districts and leaving holes.
REPARTITION_OWNERS = {"cs_500", "cs_800"}


GEOD = Geod(ellps="WGS84")

# ---------------------------------------------------------------------------
# Arabic labels for the 149 CShapes entities present on 1900-01-01.
# Names are historical rather than modern where the two differ.
# ---------------------------------------------------------------------------
OWNER_AR: dict[str, str] = {
    "United States of America": "الولايات المتحدة الأمريكية",
    "Alaska": "ألاسكا الأمريكية",
    "Hawaii": "هاواي الأمريكية",
    "Puerto Rico": "بورتوريكو الأمريكية",
    "Canada": "كندا",
    "Newfoundland": "نيوفاوندلاند",
    "Bahamas": "جزر البهاما البريطانية",
    "Cuba": "كوبا",
    "Haiti": "هايتي",
    "Dominican Republic": "جمهورية الدومينيكان",
    "Jamaica": "جامايكا البريطانية",
    "Trinidad and Tobago": "ترينيداد وتوباغو",
    "Barbados": "بربادوس",
    "Guadeloupe": "غوادلوب الفرنسية",
    "Martinique": "مارتينيك الفرنسية",
    "Mexico": "المكسيك",
    "Belize": "هندوراس البريطانية",
    "Guatemala": "غواتيمالا",
    "Honduras": "هندوراس",
    "El Salvador": "السلفادور",
    "Nicaragua": "نيكاراغوا",
    "Costa Rica": "كوستاريكا",
    "Colombia": "كولومبيا",
    "Venezuela": "فنزويلا",
    "Guyana": "غيانا البريطانية",
    "Surinam": "سورينام الهولندية",
    "French Guyana": "غيانا الفرنسية",
    "Ecuador": "الإكوادور",
    "Peru": "بيرو",
    "Brazil": "البرازيل",
    "Bolivia": "بوليفيا",
    "Paraguay": "باراغواي",
    "Chile": "تشيلي",
    "Argentina": "الأرجنتين",
    "Uruguay": "أوروغواي",
    "United Kingdom": "المملكة المتحدة",
    "Netherlands": "هولندا",
    "Belgium": "بلجيكا",
    "Luxembourg": "دوقية لوكسمبورغ",
    "France": "الجمهورية الفرنسية الثالثة",
    "Switzerland": "الاتحاد السويسري",
    "Spain": "مملكة إسبانيا",
    "Portugal": "مملكة البرتغال",
    "Germany (Prussia)": "الإمبراطورية الألمانية",
    "Austria-Hungary": "الإمبراطورية النمساوية المجرية",
    "Italy/Sardinia": "مملكة إيطاليا",
    "Malta": "مالطا البريطانية",
    "Serbia": "مملكة صربيا",
    "Montenegro": "إمارة الجبل الأسود",
    "Greece": "مملكة اليونان",
    "Bulgaria": "إمارة بلغاريا",
    "Rumania": "مملكة رومانيا",
    "Russia (Soviet Union)": "الإمبراطورية الروسية",
    "Sweden": "السويد والنرويج",
    "Denmark": "الدنمارك",
    "Iceland": "آيسلندا (الدنمارك)",
    "Cape Verde": "الرأس الأخضر البرتغالية",
    "Guinea-Bissau": "غينيا البرتغالية",
    "Equatorial Guinea": "غينيا الإسبانية",
    "Gambia": "غامبيا البريطانية",
    "French West Africa": "غرب أفريقيا الفرنسية",
    "Senegal": "السنغال الفرنسية",
    "Benin": "داهومي الفرنسية",
    "Cote D'Ivoire": "ساحل العاج الفرنسي",
    "Guinea": "غينيا الفرنسية",
    "Liberia": "ليبيريا",
    "Sierra Leone": "سيراليون البريطانية",
    "Ghana": "ساحل الذهب البريطاني",
    "German Togoland": "توغو الألمانية",
    "Kamerun": "الكاميرون الألمانية",
    "Gabon": "الغابون الفرنسي",
    "Congo": "الكونغو الفرنسية",
    "Congo, Democratic Republic of (Zaire)": "دولة الكونغو الحرة",
    "Uganda": "محمية أوغندا",
    "Kenya": "شرق أفريقيا البريطانية",
    "Tanzania (Tanganyika)": "شرق أفريقيا الألمانية",
    "Zanzibar": "سلطنة زنجبار",
    "British Somaliland (Somaliland Republic)": "أرض الصومال البريطانية",
    "Djibouti": "جيبوتي الفرنسية",
    "Ethiopia": "الإمبراطورية الإثيوبية",
    "Eritrea": "إريتريا الإيطالية",
    "Angola": "أنغولا البرتغالية",
    "Mozambique": "موزمبيق البرتغالية",
    "Zimbabwe (Rhodesia)": "روديسيا الجنوبية",
    "Malawi": "نياسالاند البريطانية",
    "Cape Colony": "مستعمرة الكاب",
    "Natal": "مستعمرة ناتال",
    "Transvaal": "جمهورية الترانسفال",
    "Orange Free State": "دولة أورانج الحرة",
    "Namibia": "جنوب غرب أفريقيا الألمانية",
    "Lesotho": "باسوتولاند",
    "Botswana": "بيتشوانالاند البريطانية",
    "Swaziland (Eswatini)": "سوازيلاند",
    "Madagascar (Malagasy)": "مدغشقر الفرنسية",
    "Reunion": "ريونيون الفرنسية",
    "Mauritius": "موريشيوس البريطانية",
    "Morocco": "المملكة المغربية",
    "Spanish West Africa": "غرب أفريقيا الإسبانية",
    "Algeria": "الجزائر الفرنسية",
    "Tunisia": "تونس الفرنسية",
    "Sudan": "السودان المصري البريطاني",
    "Iran (Persia)": "الدولة القاجارية",
    "Turkey (Ottoman Empire)": "الدولة العثمانية",
    "Egypt": "الخديوية المصرية",
    "United Arab Emirates": "إمارات الساحل المتصالح",
    "Oman": "سلطنة عمان",
    "Afghanistan": "إمارة أفغانستان",
    "China": "إمبراطورية تشينغ",
    "Taiwan": "تايوان (فورموزا)",
    "Korea": "الإمبراطورية الكورية",
    "Japan": "إمبراطورية اليابان",
    "India": "الراج البريطاني",
    "Bhutan": "مملكة بوتان",
    "Sri Lanka (Ceylon)": "سيلان البريطانية",
    "Maldives": "جزر المالديف البريطانية",
    "Nepal": "مملكة نيبال",
    "Thailand": "مملكة سيام",
    "Cambodia (Kampuchea)": "كمبوديا الفرنسية",
    "Laos": "لاوس الفرنسية",
    "Vietnam (Annam/Cochin China/Tonkin)": "الهند الصينية الفرنسية",
    "Federated Malay States": "ولايات الملايو الفيدرالية",
    "Unfederated Malay States": "ولايات الملايو غير الفيدرالية",
    "Sabah (North Borneo)": "شمال بورنيو البريطانية",
    "Sarawak": "مملكة سراواك",
    "Straits Settlements": "مستوطنات المضائق",
    "Brunei": "سلطنة بروناي",
    "Philippines": "الفلبين الأمريكية",
    "Indonesia": "جزر الهند الشرقية الهولندية",
    "East Timor": "تيمور البرتغالية",
    "New South Wales": "نيوساوث ويلز",
    "Western Australia": "أستراليا الغربية",
    "South Australia": "جنوب أستراليا",
    "Victoria": "فيكتوريا",
    "Queensland": "كوينزلاند",
    "Tasmania": "تاسمانيا",
    "Papua": "بابوا البريطانية",
    "New Guinea (German New Guinea) (Kaiser Wilhelmsland)": "غينيا الجديدة الألمانية",
    "New Zealand": "نيوزيلندا البريطانية",
    "New Caledonia and Dependencies": "كاليدونيا الجديدة الفرنسية",
    "Solomon Islands": "جزر سليمان البريطانية",
    "Fiji": "فيجي البريطانية",
    "Bosnia": "البوسنة (النمسا-المجر)",
    "Herzegovina": "الهرسك (النمسا-المجر)",
    "Lagos": "لاغوس البريطانية",
    "Southern Nigeria": "نيجيريا الجنوبية",
    "Northern Nigeria": "نيجيريا الشمالية",
    "Italian Somaliland": "أرض الصومال الإيطالية",
    "Bokhara": "إمارة بخارى",
    "Khiva": "خانية خيوة",
}

EXTRA_OWNERS: dict[str, dict[str, str]] = {
    "nejd": {"name": "Emirate of Nejd", "name_ar": "إمارة نجد"},
    "jabal_shammar": {"name": "Emirate of Jabal Shammar", "name_ar": "إمارة جبل شمر"},
    "aden": {"name": "British Aden Protectorate", "name_ar": "محمية عدن البريطانية"},
    "hadramawt": {"name": "Hadramawt Sultanates", "name_ar": "سلطنات حضرموت"},
    "mahra": {"name": "Mahra Sultanate", "name_ar": "سلطنة المهرة"},
    "liechtenstein": {"name": "Liechtenstein", "name_ar": "ليختنشتاين"},
    "san_marino": {"name": "San Marino", "name_ar": "سان مارينو"},
    "andorra": {"name": "Andorra", "name_ar": "أندورا"},
    "svalbard": {"name": "Svalbard (unclaimed)", "name_ar": "سفالبارد (غير تابعة)"},
    "antarctica": {"name": "Antarctica (unclaimed)", "name_ar": "القارة القطبية الجنوبية"},
    "new_hebrides": {"name": "New Hebrides (Anglo-French Condominium)", "name_ar": "الهبريد الجديدة (حكم مشترك)"},
    "australia": {"name": "Australian Colonies", "name_ar": "المستعمرات الأسترالية"},
    "unclaimed": {"name": "Unclaimed Territory", "name_ar": "أراضٍ غير تابعة"},
}

OWNER_COLORS = [
    "#c0392b", "#2e86de", "#27ae60", "#d4af37", "#8e44ad", "#e67e22",
    "#16a085", "#c2185b", "#7f8c8d", "#f1c40f", "#3498db", "#e74c3c",
    "#1abc9c", "#9b59b6", "#95a5a6", "#d35400",
]


def log(message: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {message}", flush=True)


def area_km2(geom: Any) -> float:
    """Geodesic area in square kilometres, with a planar fallback."""
    if geom is None or geom.is_empty:
        return 0.0
    try:
        value = abs(GEOD.geometry_area_perimeter(geom)[0]) / 1_000_000.0
        if math.isfinite(value):
            return value
    except Exception:
        pass
    # Fallback for antimeridian-crossing or otherwise awkward geometries.
    try:
        c = geom.centroid
        lat = max(-89.0, min(89.0, c.y))
        return float(geom.area) * (111.32 ** 2) * max(0.05, math.cos(math.radians(lat)))
    except Exception:
        return 0.0


def polygon_parts(geom: Any) -> list[Polygon]:
    """Return every Polygon contained in a geometry, recursively."""
    if geom is None or geom.is_empty:
        return []
    if isinstance(geom, Polygon):
        return [geom]
    if isinstance(geom, MultiPolygon):
        return [part for part in geom.geoms if isinstance(part, Polygon) and not part.is_empty]
    if isinstance(geom, GeometryCollection):
        out: list[Polygon] = []
        for part in geom.geoms:
            out.extend(polygon_parts(part))
        return out
    return []


def clean_polygon(geom: Any, drop_holes: bool = True) -> Polygon | None:
    """Make a geometry valid and return its largest Polygon component."""
    if geom is None or geom.is_empty:
        return None
    if not geom.is_valid:
        try:
            geom = make_valid(geom)
        except Exception:
            try:
                geom = geom.buffer(0)
            except Exception:
                return None
    parts = polygon_parts(geom)
    if not parts:
        return None
    best = max(parts, key=lambda p: p.area)
    if best.is_empty or best.area <= 0:
        return None
    if drop_holes and best.interiors:
        best = Polygon(best.exterior)
        if not best.is_valid:
            best = make_valid(best)
            parts = polygon_parts(best)
            if not parts:
                return None
            best = max(parts, key=lambda p: p.area)
    return best


def valid_polygonal(geom: Any, drop_holes: bool = False) -> Any:
    """Return a valid polygonal geometry while preserving every island."""
    if geom is None or geom.is_empty:
        return None
    if not geom.is_valid:
        try:
            geom = make_valid(geom)
        except Exception:
            try:
                geom = geom.buffer(0)
            except Exception:
                return None
    parts = polygon_parts(geom)
    if not parts:
        return None
    if drop_holes:
        parts = [Polygon(p.exterior) if p.interiors else p for p in parts]
        parts = [p for p in parts if not p.is_empty and p.area > 0]
        if not parts:
            return None
    result = unary_union(parts)
    if result.is_empty:
        return None
    return result


def all_parts_sorted(geom: Any) -> list[Polygon]:
    parts = polygon_parts(geom)
    return sorted(parts, key=lambda p: p.area, reverse=True)


def load_owners() -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]]]:
    log("loading CShapes 2.0 and selecting 1900-01-01")
    data = json.loads((RAW / "CShapes-2.0.geojson").read_text(encoding="utf-8"))
    owners: list[dict[str, Any]] = []
    for feature in data["features"]:
        props = feature["properties"]
        start = (props["gwsyear"], props["gwsmonth"], props["gwsday"])
        end = (props["gweyear"], props["gwemonth"], props["gweday"])
        if not (start <= (1900, 1, 1) <= end):
            continue
        geom = shape(feature["geometry"])
        geom = valid_polygonal(geom, drop_holes=False)
        if geom is None:
            continue
        name = props["cntry_name"]
        owners.append({
            "id": f"cs_{props['gwcode']}",
            "code": props["gwcode"],
            "name": name,
            "name_ar": OWNER_AR.get(name, name),
            "geom": geom,
            "area": area_km2(geom),
        })
    owners.sort(key=lambda o: o["name"])
    log(f"selected {len(owners)} political entities")
    by_id = {o["id"]: o for o in owners}
    return owners, by_id


def add_extra_owner(owners: list[dict[str, Any]], owner_id: str) -> dict[str, Any]:
    for owner in owners:
        if owner["id"] == owner_id:
            return owner
    meta = EXTRA_OWNERS.get(owner_id, {"name": owner_id, "name_ar": owner_id})
    owner = {
        "id": owner_id,
        "code": None,
        "name": meta["name"],
        "name_ar": meta["name_ar"],
        "geom": None,
        "area": 0.0,
    }
    owners.append(owner)
    return owner


def fallback_owner_id(rec: dict[str, Any], owners: list[dict[str, Any]], tree: STRtree, geom: Polygon) -> str:
    """Historical assignment for land that CShapes does not cover."""
    a3 = (rec.get("adm0_a3") or "").upper()
    name = rec.get("name") or ""
    name_l = name.lower()

    if a3 == "ATA":
        return "antarctica"
    if a3 == "GRL":
        return "cs_390"  # Denmark
    if a3 == "NOR" and "svalbard" in name_l:
        return "svalbard"
    if a3 == "NOR":
        return "cs_380"  # Sweden-Norway
    if a3 == "SAU":
        if name in {"Ar Riyad", "Al Quassim", "Riyadh", "Al-Qassim"}:
            return "nejd"
        if name in {"Ha'il", "Al Hudud ash Shamaliyah", "Al Jawf"}:
            return "jabal_shammar"
        if name in {"Ash Sharqiyah", "Al Mintaqah ash Sharqiyah"}:
            return "cs_640"  # Ottoman al-Hasa
        return "nejd"
    if a3 == "YEM":
        if name == "Hadramawt":
            return "hadramawt"
        if name == "Al Mahrah":
            return "mahra"
        if name == "`Adan" or name == "Aden":
            return "aden"
        return "cs_640"  # Ottoman Yemen
    if a3 == "QAT":
        return "cs_640"
    if a3 in {"BHR", "KWT"}:
        return "cs_200"
    if a3 in {"SYC", "MUS"}:
        return "cs_590"  # British Mauritius / Seychelles dependency
    if a3 in {"PLW", "FSM", "MHL", "NRU", "MNP"}:
        return "cs_912"  # German New Guinea
    if a3 in {"ASM", "GUM", "UMI"}:
        return "cs_2"
    if a3 == "VIR":
        return "cs_390"  # Danish West Indies
    if a3 in {"AIA", "KNA", "LCA", "DMA", "GRD", "VCT", "MSR", "TCA",
              "VGB", "CYM", "BMU", "GIB", "SHN", "FLK", "SGS", "IOT",
              "PCN", "NFK", "COK", "NIU", "TUV", "KIR", "TON"}:
        return "cs_200"
    if a3 == "WSM":
        return "cs_912"  # German Samoa
    if a3 == "VUT":
        return "new_hebrides"
    if a3 in {"PYF", "WLF", "ATF", "SPM", "MAF", "BLM", "COM"}:
        return "cs_220"
    if a3 in {"SXM", "CUW", "ABW", "BES", "NLD"}:
        return "cs_210"
    if a3 == "FRA":
        return "cs_220"
    if a3 == "ESP":
        return "cs_230"
    if a3 == "AUS":
        return "australia"
    if a3 == "NZL":
        return "cs_920"
    if a3 == "PNG":
        return "cs_912"
    if a3 == "MYS":
        return "cs_827"
    if a3 == "PHL":
        return "cs_840"
    if a3 in {"CPV", "STP"}:
        return "cs_235"
    if a3 == "MDV":
        return "cs_200"
    if a3 == "LIE":
        return "liechtenstein"
    if a3 == "SMR":
        return "san_marino"
    if a3 == "AND":
        return "andorra"
    if a3 == "ALD":
        return "cs_365"
    if a3 == "FRO":
        return "cs_390"
    if a3 in {"IMN", "JEY", "GGY"}:
        return "cs_200"
    if a3 in {"HMD", "IOA"}:
        return "australia"
    if a3 == "ATA":
        return "antarctica"

    # Fall back to the closest historical entity.  This is mostly used for
    # tiny islands and for coastlines that differ slightly between datasets.
    try:
        idx = int(tree.nearest(geom))
        nearest = owners[idx]
        if geom.distance(nearest["geom"]) <= 8.0:
            return nearest["id"]
    except Exception:
        pass
    return "unclaimed"


def load_admin1() -> tuple[list[dict[str, Any]], list[Polygon]]:
    log("loading Natural Earth 1:10m admin-1")
    reader = shapefile.Reader(str(RAW / "admin1" / "ne_10m_admin_1_states_provinces.shp"))
    features: list[dict[str, Any]] = []
    all_geoms: list[Polygon] = []
    for i in range(len(reader)):
        rec = reader.record(i).as_dict()
        geom = shape(reader.shape(i).__geo_interface__)
        if not geom.is_valid:
            try:
                geom = make_valid(geom)
            except Exception:
                continue
        parts = all_parts_sorted(geom)
        if not parts:
            continue
        all_geoms.extend(parts)
        name_ar = (rec.get("name_ar") or "").strip()
        name = (rec.get("name") or rec.get("name_en") or "").strip()
        label = name_ar or name or f"مقاطعة {i + 1}"
        features.append({
            "rec": rec,
            "parts": parts,
            "label": label,
            "name": name,
            "name_ar": name_ar,
        })
    log(f"loaded {len(features)} admin-1 features / {len(all_geoms)} polygon parts")
    return features, all_geoms


def direction_suffix(parent: Polygon, child: Polygon) -> str:
    a = parent.centroid
    b = child.centroid
    dx = b.x - a.x
    dy = b.y - a.y
    if abs(dx) > abs(dy) * 1.4:
        return "الشرقية" if dx > 0 else "الغربية"
    if abs(dy) > abs(dx) * 1.4:
        return "الشمالية" if dy > 0 else "الجنوبية"
    if dx >= 0 and dy >= 0:
        return "الشمالية الشرقية"
    if dx < 0 and dy >= 0:
        return "الشمالية الغربية"
    if dx >= 0 and dy < 0:
        return "الجنوبية الشرقية"
    return "الجنوبية الغربية"


def build_land_units(
    features: list[dict[str, Any]],
    owners: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    log("assigning admin-1 units to 1900 owners")
    owner_tree = STRtree([o["geom"] for o in owners])
    owner_by_index = owners
    units: list[dict[str, Any]] = []

    for feature_index, feature in enumerate(features):
        rec = feature["rec"]
        parts = feature["parts"]
        base_name = feature["label"]
        for part_index, part in enumerate(parts):
            p_area = area_km2(part)
            if p_area <= 0:
                continue
            if part_index > 0 and p_area < PART_MIN_AREA:
                continue

            part_label = base_name
            if part_index > 0:
                part_label = f"{base_name} (جزيرة {part_index})"

            candidates: list[tuple[float, dict[str, Any]]] = []
            for raw_index in owner_tree.query(part):
                owner = owner_by_index[int(raw_index)]
                inter = part.intersection(owner["geom"])
                a = area_km2(inter)
                if a > 0.5:
                    candidates.append((a, owner))
            candidates.sort(key=lambda item: item[0], reverse=True)

            if not candidates:
                owner_id = fallback_owner_id(rec, owners, owner_tree, part)
                owner = add_extra_owner(owners, owner_id)
                units.append({
                    "geometry": part,
                    "owner_id": owner["id"],
                    "name": part_label,
                    "name_ar": part_label,
                    "parent": base_name,
                    "area": p_area,
                    "source": f"{rec.get('adm0_a3', '')}:{feature_index}:{part_index}",
                })
                continue

            dominant = candidates[0][1]
            significant = [
                (a, owner)
                for a, owner in candidates
                if a >= CROSS_MIN_AREA and a / p_area >= CROSS_MIN_FRACTION
            ]
            if len(significant) >= 2:
                pieces: list[tuple[Polygon, dict[str, Any]]] = []
                for _, owner in significant:
                    inter = part.intersection(owner["geom"])
                    for piece in polygon_parts(inter):
                        if area_km2(piece) >= PIECE_MIN_AREA:
                            pieces.append((piece, owner))
                if len(pieces) >= 2:
                    covered = unary_union([piece for piece, _ in pieces])
                    remainder = part.difference(covered)
                    for piece in polygon_parts(remainder):
                        if area_km2(piece) >= PIECE_MIN_AREA:
                            pieces.append((piece, dominant))
                    for piece, owner in pieces:
                        suffix = direction_suffix(part, piece)
                        units.append({
                            "geometry": piece,
                            "owner_id": owner["id"],
                            "name": f"{part_label} {suffix}",
                            "name_ar": f"{part_label} {suffix}",
                            "parent": part_label,
                            "area": area_km2(piece),
                            "source": f"{rec.get('adm0_a3', '')}:{feature_index}:{part_index}",
                        })
                    continue

            units.append({
                "geometry": part,
                "owner_id": dominant["id"],
                "name": part_label,
                "name_ar": part_label,
                "parent": base_name,
                "area": p_area,
                "source": f"{rec.get('adm0_a3', '')}:{feature_index}:{part_index}",
            })

    log(f"land base: {len(units)} units")
    return units


def split_polygon(poly: Polygon) -> tuple[Polygon, Polygon] | None:
    """Split a single polygon with an organic, nearly bisecting line."""
    if poly.is_empty or poly.area <= 0:
        return None
    try:
        mrr = poly.minimum_rotated_rectangle
        coords = list(mrr.exterior.coords)
        edges = []
        for i in range(4):
            x1, y1 = coords[i]
            x2, y2 = coords[(i + 1) % 4]
            dx, dy = x2 - x1, y2 - y1
            edges.append((dx * dx + dy * dy, dx, dy))
        _, dx, dy = max(edges)
        long_angle = math.atan2(dy, dx)
    except Exception:
        long_angle = 0.0

    # Split across the long axis.  Add jitter and a gently wavy cut so that
    # repeated subdivisions do not look like a rectangular grid.
    for attempt in range(24):
        angle = long_angle + math.pi / 2 + RNG.uniform(-0.45, 0.45)
        vx, vy = math.cos(angle), math.sin(angle)
        px, py = -vy, vx
        cx, cy = poly.centroid.x, poly.centroid.y
        minx, miny, maxx, maxy = poly.bounds
        span = max(maxx - minx, maxy - miny)
        length = max(span * 1.8, 1e-6)
        amplitude = min(span * 0.12, 0.25)
        points = []
        n = 7
        for step in range(n):
            t = -1.0 + 2.0 * step / (n - 1)
            wave = math.sin((t + 1.0) * math.pi * 1.5) * amplitude
            jitter = RNG.uniform(-0.03, 0.03) * span
            x = cx + vx * t * length + px * (wave + jitter)
            y = cy + vy * t * length + py * (wave + jitter)
            points.append((x, y))
        line = LineString(points)
        try:
            parts = list(split(poly, line).geoms)
        except Exception:
            continue
        parts = [p for p in parts if isinstance(p, Polygon) and not p.is_empty and p.area > 0]
        if len(parts) < 2:
            continue
        side_a: list[Polygon] = []
        side_b: list[Polygon] = []
        for part in parts:
            rp = part.representative_point()
            cross = vx * (rp.y - cy) - vy * (rp.x - cx)
            if cross >= 0:
                side_a.append(part)
            else:
                side_b.append(part)
        if not side_a or not side_b:
            continue
        a = unary_union(side_a)
        b = unary_union(side_b)
        a = clean_polygon(a, drop_holes=False)
        b = clean_polygon(b, drop_holes=False)
        if a is None or b is None:
            continue
        if a.area <= 0 or b.area <= 0:
            continue
        return a, b
    return None


def repartition_owner_units(
    units: list[dict[str, Any]],
    cap: int,
    owner_name: str,
) -> list[dict[str, Any]]:
    """Merge an owner's mainland and split it into exactly `cap` provinces."""
    if len(units) <= cap:
        return units
    merged = unary_union([unit["geometry"] for unit in units])
    merged = clean_polygon(merged, drop_holes=False)
    if merged is None:
        return sorted(units, key=lambda unit: unit["area"], reverse=True)[:cap]
    first = {
        "geometry": merged,
        "owner_id": units[0]["owner_id"],
        "name": owner_name,
        "name_ar": owner_name,
        "parent": owner_name,
        "area": area_km2(merged),
        "source": f"repartition:{units[0]['owner_id']}",
    }
    pieces = [first]
    while len(pieces) < cap:
        index = max(range(len(pieces)), key=lambda i: pieces[i]["area"])
        parent = pieces[index]
        result = split_polygon(parent["geometry"])
        if result is None:
            break
        a, b = result
        a_area = area_km2(a)
        b_area = area_km2(b)
        if a_area <= 0 or b_area <= 0:
            break
        new_pieces = []
        for child in (a, b):
            child_area = area_km2(child)
            suffix = direction_suffix(parent["geometry"], child)
            name = f"{parent['name_ar']} {suffix}"
            new_pieces.append({
                "geometry": child,
                "owner_id": parent["owner_id"],
                "name": name,
                "name_ar": name,
                "parent": parent["name_ar"],
                "area": child_area,
                "source": parent["source"],
            })
        pieces[index:index + 1] = new_pieces
    return pieces


def limit_owner_units(
    units: list[dict[str, Any]],
    owners: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Apply historical province-count caps before the global splitter."""
    owner_by_id = {owner["id"]: owner for owner in owners}
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for unit in units:
        grouped[unit["owner_id"]].append(unit)

    kept: list[dict[str, Any]] = []
    for owner_id, items in grouped.items():
        cap = MAX_OWNER_UNITS.get(owner_id)
        if cap and len(items) > cap:
            if owner_id in REPARTITION_OWNERS:
                owner = owner_by_id.get(owner_id, {"name_ar": owner_id})
                items = repartition_owner_units(items, cap, owner["name_ar"])
                log(f"  repartitioned {owner_id} to {len(items)} provinces")
            else:
                items.sort(key=lambda unit: unit["area"], reverse=True)
                items = items[:cap]
        kept.extend(items)
    log(f"owner caps reduced land from {len(units)} to {len(kept)} units")
    return kept


def split_land_to_target(units: list[dict[str, Any]], target: int) -> list[dict[str, Any]]:
    log(f"splitting land from {len(units)} to {target} units")
    heap: list[tuple[float, int, dict[str, Any]]] = []
    owner_counts = Counter(unit["owner_id"] for unit in units)
    counter = 0
    for unit in units:
        counter += 1
        heapq.heappush(heap, (-unit["area"], counter, unit))

    failures = 0
    while len(units) < target and heap:
        neg_area, _, unit = heapq.heappop(heap)
        owner_id = unit.get("owner_id", "")
        cap = MAX_OWNER_UNITS.get(owner_id)
        # Antarctica was not divided into provinces in 1900.  Keep it as a
        # single cartographic province instead of letting the area-based
        # splitter turn it into hundreds of artificial districts.
        if owner_id == "antarctica" or (cap and owner_counts[owner_id] >= cap):
            continue
        poly = unit["geometry"]
        result = split_polygon(poly)
        if result is None:
            failures += 1
            # Give up on this particular polygon; another one may still split.
            continue
        a, b = result
        a_area = area_km2(a)
        b_area = area_km2(b)
        if a_area <= 0 or b_area <= 0:
            failures += 1
            continue
        parent_name = unit["name_ar"]
        owner_counts[owner_id] -= 1
        for child in (a, b):
            child_area = area_km2(child)
            suffix = direction_suffix(poly, child)
            name = f"{parent_name} {suffix}"
            counter += 1
            child_unit = {
                "geometry": child,
                "owner_id": unit["owner_id"],
                "name": name,
                "name_ar": name,
                "parent": parent_name,
                "area": child_area,
                "source": unit["source"],
            }
            units.append(child_unit)
            owner_counts[owner_id] += 1
            heapq.heappush(heap, (-child_area, counter, child_unit))
        units.remove(unit)
        if len(units) % 250 == 0:
            log(f"  land units: {len(units)} / {target}")
    log(f"land split complete: {len(units)} units, failures={failures}")
    return units


def load_sea_units(land_geoms: list[Polygon]) -> list[dict[str, Any]]:
    log("building non-overlapping sea and ocean provinces")
    ocean_reader = shapefile.Reader(str(RAW / "ocean" / "ne_10m_ocean.shp"))
    ocean_geom = unary_union([
        shape(ocean_reader.shape(i).__geo_interface__)
        for i in range(len(ocean_reader))
    ])
    ocean_geom = make_valid(ocean_geom)
    land_union = unary_union(land_geoms)
    water = ocean_geom.difference(land_union)
    water = make_valid(water)
    log(f"water area: {area_km2(water):,.0f} km2")

    marine_reader = shapefile.Reader(str(RAW / "marine" / "ne_10m_geography_marine_polys.shp"))
    sea_classes = {"ocean", "sea", "gulf"}
    major_bays = {
        "Bay of Bengal", "Bay of Biscay", "Hudson Bay", "Gulf of Mexico",
        "Persian Gulf", "Gulf of Guinea", "Gulf of Aden", "Gulf of Thailand",
        "Gulf of California", "Great Australian Bight", "Gulf of Alaska",
        "Gulf of St. Lawrence", "Gulf of Carpentaria", "Gulf of Oman",
        "Gulf of Bothnia", "Gulf of Finland", "Gulf of Riga", "Gulf of Suez",
        "Gulf of Aqaba", "Gulf of Sidra", "Gulf of Gabès", "Gulf of Tonkin",
        "Gulf of Martaban", "Gulf of Khambhät", "Gulf of Kutch",
        "Gulf of Mannar", "Gulf of Papua", "Gulf of Tomini",
        "Gulf of Bone", "Gulf of Boni", "Gulf of Salawati",
        "Gulf of Thailand", "Bay of Fundy", "Chesapeake Bay",
        "San Francisco Bay", "Monterey Bay", "Cook Inlet",
        "Bristol Bay", "Norton Sound", "Kotzebue Sound",
        "Long Island Sound", "Pamlico Sound", "Albemarle Sound",
        "Strait of Malacca", "Strait of Gibraltar", "English Channel",
        "Mozambique Channel", "Bosporus", "Dardanelles", "Torres Strait",
        "Bass Strait", "Cook Strait", "Taiwan Strait", "Korea Strait",
        "Luzon Strait", "Makassar Strait", "Strait of Singapore",
        "Straits of Florida", "Yucatan Channel", "Denmark Strait",
        "Davis Strait", "Hudson Strait", "Baffin Bay", "Hudson Bay",
        "James Bay", "Foxe Basin", "Ungava Bay", "Gulf of Boothia",
        "Amundsen Gulf", "Kane Basin", "Nares Strait",
        "Great Barrier Reef", "Gulf of Saint Lawrence",
    }

    # Merge duplicate names, and separate oceans from smaller water bodies.
    grouped: dict[str, dict[str, Any]] = {}
    for i in range(len(marine_reader)):
        rec = marine_reader.record(i).as_dict()
        cls = (rec.get("featurecla") or "").lower()
        name = (rec.get("name") or "").strip()
        if not name:
            continue
        if cls not in sea_classes and name not in major_bays:
            continue
        key = name
        if key not in grouped:
            grouped[key] = {
                "name": name,
                "name_ar": (rec.get("name_ar") or "").strip() or name,
                "class": cls,
                "geoms": [],
            }
        geom = shape(marine_reader.shape(i).__geo_interface__)
        if not geom.is_valid:
            geom = make_valid(geom)
        grouped[key]["geoms"].append(geom)

    entries = []
    for key, info in grouped.items():
        geom = unary_union(info["geoms"])
        geom = clean_polygon(geom, drop_holes=False)
        if geom is None:
            continue
        geom = geom.intersection(water)
        geom = clean_polygon(geom, drop_holes=False)
        if geom is None:
            continue
        a = area_km2(geom)
        if a <= 0:
            continue
        entries.append({
            "name": info["name"],
            "name_ar": info["name_ar"],
            "class": info["class"],
            "geom": geom,
            "area": a,
        })

    seas = [e for e in entries if e["class"] != "ocean"]
    oceans = [e for e in entries if e["class"] == "ocean"]
    # Small, specific water bodies first so that an ocean does not swallow a
    # named sea such as the Aegean or the Persian Gulf.
    seas.sort(key=lambda e: e["area"])
    oceans.sort(key=lambda e: e["area"], reverse=True)

    sea_mask = unary_union([e["geom"] for e in seas])
    sea_mask = make_valid(sea_mask)
    ocean_water = water.difference(sea_mask)
    ocean_water = make_valid(ocean_water)

    units: list[dict[str, Any]] = []
    remaining_sea = sea_mask
    for entry in seas:
        if remaining_sea.is_empty:
            break
        inter = remaining_sea.intersection(entry["geom"])
        piece = clean_polygon(inter, drop_holes=False)
        if piece is None:
            continue
        a = area_km2(piece)
        if a < SEA_MIN_AREA:
            remaining_sea = remaining_sea.difference(entry["geom"])
            continue
        name_ar = entry["name_ar"]
        # Distinguish the two Atlantic/Pacific ocean names when they appear
        # as separate features.
        if entry["name"] == "North Atlantic Ocean":
            name_ar = "شمال المحيط الأطلسي"
        elif entry["name"] == "South Atlantic Ocean":
            name_ar = "جنوب المحيط الأطلسي"
        elif entry["name"] == "North Pacific Ocean":
            name_ar = "شمال المحيط الهادئ"
        elif entry["name"] == "South Pacific Ocean":
            name_ar = "جنوب المحيط الهادئ"
        units.append({
            "name": entry["name"],
            "name_ar": name_ar,
            "geometry": piece,
            "area": a,
            "class": entry["class"],
        })
        remaining_sea = remaining_sea.difference(entry["geom"])
        remaining_sea = make_valid(remaining_sea)

    remaining_ocean = ocean_water
    for entry in oceans:
        if remaining_ocean.is_empty:
            break
        inter = remaining_ocean.intersection(entry["geom"])
        piece = clean_polygon(inter, drop_holes=False)
        if piece is None:
            continue
        a = area_km2(piece)
        if a < SEA_MIN_AREA:
            remaining_ocean = remaining_ocean.difference(entry["geom"])
            continue
        name_ar = entry["name_ar"]
        if entry["name"] == "North Atlantic Ocean":
            name_ar = "شمال المحيط الأطلسي"
        elif entry["name"] == "South Atlantic Ocean":
            name_ar = "جنوب المحيط الأطلسي"
        elif entry["name"] == "North Pacific Ocean":
            name_ar = "شمال المحيط الهادئ"
        elif entry["name"] == "South Pacific Ocean":
            name_ar = "جنوب المحيط الهادئ"
        elif entry["name"].upper() == "INDIAN OCEAN":
            name_ar = "المحيط الهندي"
        elif entry["name"].upper() == "SOUTHERN OCEAN":
            name_ar = "المحيط الجنوبي"
        elif entry["name"] == "Arctic Ocean":
            name_ar = "المحيط المتجمد الشمالي"
        units.append({
            "name": entry["name"],
            "name_ar": name_ar,
            "geometry": piece,
            "area": a,
            "class": "ocean",
        })
        remaining_ocean = remaining_ocean.difference(entry["geom"])
        remaining_ocean = make_valid(remaining_ocean)

    # Any water not claimed by a named feature becomes one or two neutral
    # provinces.  Keeping it as a single feature is better than creating
    # artificial grid cells.
    for label, geom in (("بحار أخرى", remaining_sea), ("المياه الدولية", remaining_ocean)):
        piece = clean_polygon(geom, drop_holes=False)
        if piece is None:
            continue
        a = area_km2(piece)
        if a >= SEA_MIN_AREA:
            units.append({
                "name": label,
                "name_ar": label,
                "geometry": piece,
                "area": a,
                "class": "sea",
            })

    for unit in units:
        unit["is_sea"] = True

    log(f"sea units: {len(units)}")
    return units


def remove_holes_by_cuts(poly: Polygon, width: float = 0.0012) -> Polygon:
    """Open interior rings to the exterior with hairline cuts.

    The editor stores one ring per province.  Cutting a narrow corridor from
    each hole to the coast preserves the water/land boundary without leaving
    an interior ring that the editor would have to discard.
    """
    result = poly
    for _ in range(512):
        if not result.interiors:
            break
        hole = result.interiors[0]
        h = Point(hole.coords[0])
        try:
            q = nearest_points(result.exterior, h)[0]
        except Exception:
            break
        line = LineString([h, q])
        cut = line.buffer(width, cap_style=2, join_style=2)
        try:
            candidate = result.difference(cut)
        except Exception:
            break
        candidate = clean_polygon(candidate, drop_holes=False)
        if candidate is None:
            break
        if len(candidate.interiors) >= len(result.interiors):
            # The cut did not remove a hole; stop to avoid an endless loop.
            break
        result = candidate
    return result


def round_rings(
    poly: Polygon,
    tolerance: float = SIMPLIFY_TOLERANCE,
) -> list[list[list[float]]] | None:
    """Simplify a polygon and return its exterior + hole rings, rounded."""
    if poly.is_empty:
        return None

    def make_rings(geom: Polygon) -> list[list[list[float]]] | None:
        rings: list[list[list[float]]] = []
        for source in [geom.exterior, *list(geom.interiors)]:
            ring: list[list[float]] = []
            for x, y in source.coords:
                point = [round(float(x), COORD_DIGITS), round(float(y), COORD_DIGITS)]
                if not ring or point != ring[-1]:
                    ring.append(point)
            if len(ring) < 4:
                continue
            if ring[0] != ring[-1]:
                ring.append(ring[0])
            rings.append(ring)
        if not rings:
            return None
        return rings

    try:
        if not poly.is_valid:
            poly = valid_polygonal(poly, drop_holes=False)
            if poly is None:
                return None
            poly = clean_polygon(poly, drop_holes=False)
            if poly is None:
                return None
        simplified = poly.simplify(tolerance, preserve_topology=True)
        if simplified.is_empty:
            simplified = poly
        if simplified.geom_type != "Polygon":
            parts = polygon_parts(simplified)
            if not parts:
                return None
            simplified = max(parts, key=lambda p: p.area)
        if not simplified.is_valid:
            repaired = valid_polygonal(simplified, drop_holes=False)
            if repaired is None:
                return None
            repaired = clean_polygon(repaired, drop_holes=False)
            if repaired is None:
                return None
            simplified = repaired
        rings = make_rings(simplified)
        if rings is None:
            return None
        # Rounded rings can self-intersect at a narrow inlet.  Repair once and
        # rebuild all rings.
        test = Polygon(rings[0], rings[1:])
        if not test.is_valid:
            repaired = valid_polygonal(test, drop_holes=False)
            if repaired is None:
                return None
            repaired = clean_polygon(repaired, drop_holes=False)
            if repaired is None:
                return None
            rings = make_rings(repaired)
        return rings
    except Exception:
        return None


def cleanup_sea_units(sea_units: list[dict[str, Any]], land_geoms: list[Polygon]) -> list[dict[str, Any]]:
    """Force sea provinces to be mutually disjoint and land-free."""
    log("resolving sea overlaps and removing land from sea polygons")
    land_union = unary_union(land_geoms)
    land_union = make_valid(land_union)
    # Small, specific water bodies take precedence over oceans.
    ordered = sorted(
        sea_units,
        key=lambda u: (1 if u.get("class") == "ocean" else 0, area_km2(u["geometry"])),
    )
    assigned = None
    kept: list[dict[str, Any]] = []
    for unit in ordered:
        geom = unit["geometry"]
        if assigned is not None:
            geom = geom.difference(assigned)
        geom = geom.difference(land_union)
        geom = clean_polygon(geom, drop_holes=False)
        if geom is None:
            continue
        a = area_km2(geom)
        if a < SEA_MIN_AREA:
            continue
        unit["geometry"] = geom
        unit["area"] = a
        kept.append(unit)
        assigned = geom if assigned is None else unary_union([assigned, geom])
        try:
            assigned = make_valid(assigned)
        except Exception:
            pass
    log(f"sea cleanup kept {len(kept)} / {len(sea_units)} units")
    return kept


def terrain_climate(unit: dict[str, Any], lat: float, lon: float) -> tuple[str, str]:
    if unit.get("is_sea"):
        return "sea", "marine"
    name = (unit.get("name_ar") or "")
    owner = unit.get("owner_id", "")
    abs_lat = abs(lat)
    # A few broad physical regions.  The editor only needs a plausible label;
    # the actual polygons carry the geographic detail.
    if abs_lat > 66.5:
        return ("ice" if abs_lat > 75 else "tundra"), "polar"
    if owner == "antarctica":
        return "ice", "polar"
    desert_boxes = [
        (-17, 35, 10, 32),    # Sahara
        (32, 60, 12, 30),     # Arabia
        (45, 75, 30, 50),     # Iranian / Central Asian deserts
        (75, 115, 35, 50),    # Taklamakan / Gobi
        (115, 145, -30, -20), # Australian interior
        (-72, -65, -30, -15), # Atacama
        (-115, -100, 20, 35), # Sonoran / Chihuahuan
    ]
    for lon1, lon2, lat1, lat2 in desert_boxes:
        if lon1 <= lon <= lon2 and lat1 <= lat <= lat2:
            return "desert", "arid"
    if -25 <= lat <= 25:
        if "أمازون" in name or "الكونغو" in name or "إندونيسيا" in name or "بورنيو" in name:
            return "jungle", "tropical"
        return "forest", "tropical"
    if 25 <= abs_lat <= 40:
        return "steppe", "semi_arid"
    if 40 <= abs_lat <= 55:
        return "plain", "temperate"
    return "forest", "continental"


def population_for(unit: dict[str, Any], area: float, lat: float, lon: float) -> int:
    if unit.get("is_sea"):
        return 0
    owner = unit.get("owner_id", "")
    high_density = {
        "cs_710", "cs_750", "cs_740", "cs_730", "cs_200", "cs_255",
        "cs_300", "cs_325", "cs_220", "cs_210", "cs_211", "cs_212",
        "cs_225", "cs_230", "cs_235", "cs_640", "cs_651", "cs_630",
    }
    low_density = {
        "cs_20", "cs_365", "cs_2", "cs_3", "cs_160", "cs_155",
        "cs_540", "cs_565", "cs_571", "cs_580", "cs_912", "australia",
        "antarctica", "svalbard", "cs_390", "cs_395", "cs_4",
    }
    if owner in high_density:
        density = 32.0
    elif owner in low_density:
        density = 0.8
    elif abs(lat) > 55:
        density = 1.0
    else:
        density = 7.0
    # Deserts and polar regions are sparse even inside densely populated
    # empires.
    if abs(lat) > 66.5:
        density = 0.15
    return max(100, int(area * density))


def normalize_population(land_units: list[dict[str, Any]]) -> None:
    total = sum(max(0, u.get("population", 0)) for u in land_units)
    target = 1_650_000_000
    if total <= 0:
        return
    scale = target / total
    for unit in land_units:
        unit["population"] = max(100, int(round(unit.get("population", 0) * scale / 100.0)) * 100)


def write_outputs(
    land_units: list[dict[str, Any]],
    sea_units: list[dict[str, Any]],
    owners: list[dict[str, Any]],
) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    used_owner_ids = []
    for unit in land_units:
        if unit["owner_id"] not in used_owner_ids:
            used_owner_ids.append(unit["owner_id"])
    owner_by_id = {o["id"]: o for o in owners}
    # Keep the historical order: CShapes order first, then added polities.
    used_owner_ids.sort(key=lambda oid: (0 if oid.startswith("cs_") else 1, oid))
    region_id_by_owner = {oid: i + 1 for i, oid in enumerate(used_owner_ids)}

    features: list[dict[str, Any]] = []
    provinces: list[dict[str, Any]] = []
    serial = 0
    for unit in land_units + sea_units:
        serial += 1
        poly = unit["geometry"]
        is_sea = bool(unit.get("is_sea"))
        rings = round_rings(poly)
        if rings is None:
            continue
        outer = rings[0]
        lat = sum(p[1] for p in outer[:-1]) / max(1, len(outer) - 1)
        lon = sum(p[0] for p in outer[:-1]) / max(1, len(outer) - 1)
        terrain, climate = terrain_climate(unit, lat, lon)
        a = area_km2(Polygon(rings[0], rings[1:]))
        if is_sea:
            province_id = f"s{serial:04d}"
            owner_obj = None
            owner_id = None
            region_id = 0
            population = 0
            name = unit["name_ar"]
            name_ar = unit["name_ar"]
        else:
            province_id = f"p{serial:04d}"
            owner = owner_by_id.get(unit["owner_id"])
            owner_id = owner["id"] if owner else None
            owner_obj = {
                "id": owner_id,
                "name": owner["name"] if owner else owner_id,
                "name_ar": owner["name_ar"] if owner else owner_id,
            } if owner else None
            region_id = region_id_by_owner.get(owner_id, 0)
            population = unit.get("population", 0)
            name = unit["name_ar"]
            name_ar = unit["name_ar"]
        props = {
            "id": province_id,
            "name": name,
            "name_ar": name_ar,
            "owner": owner_obj,
            "region_id": region_id,
            "terrain": terrain,
            "climate": climate,
            "population": int(population),
            "area_km2": round(a, 2),
            "is_sea": bool(is_sea),
            "sea": bool(is_sea),
        }
        features.append({
            "type": "Feature",
            "properties": props,
            "geometry": {"type": "Polygon", "coordinates": rings},
        })
        provinces.append({
            "id": province_id,
            "region_id": region_id,
            "owner_id": owner_id,
            "controller_id": owner_id,
            "name": name,
            "name_ar": name_ar,
            "is_sea": bool(is_sea),
            "terrain": terrain,
            "climate": climate,
            "population": int(population),
            "loyalty": 50,
            "unrest": 0,
            "area_km2": round(a, 2),
            "geometry": {"type": "Polygon", "coordinates": rings},
            "neighbors": [],
            "resources": [],
            "infrastructure": {},
            "garrison": 0,
            "contested": False,
        })

    geojson = {
        "type": "FeatureCollection",
        "name": "Malines World 1900",
        "features": features,
    }
    geojson_path = OUT_DIR / "world1900.geojson"
    geojson_path.write_text(json.dumps(geojson, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"wrote {geojson_path} ({geojson_path.stat().st_size / 1_000_000:.1f} MB, {len(features)} features)")

    regions = [{"id": 0, "name": "Seas and Oceans", "name_ar": "البحار والمحيطات"}]
    atlas_owners = []
    for oid in used_owner_ids:
        owner = owner_by_id[oid]
        idx = region_id_by_owner[oid]
        regions.append({
            "id": idx,
            "name": owner["name"],
            "name_ar": owner["name_ar"],
            "color": OWNER_COLORS[idx % len(OWNER_COLORS)],
        })
        atlas_owners.append({
            "id": owner["id"],
            "name": owner["name"],
            "name_ar": owner["name_ar"],
            "color": OWNER_COLORS[idx % len(OWNER_COLORS)],
        })
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    project = {
        "format": "malines.atlas",
        "version": "1.0.0",
        "meta": {
            "name": "خريطة العالم 1900",
            "description": "خريطة عالم تفصيلية لعام 1900 مبنية على حدود CShapes ووحدات Natural Earth الإدارية.",
            "author": "Malines",
            "createdAt": now,
            "updatedAt": now,
        },
        "regions": regions,
        "owners": atlas_owners,
        "provinces": provinces,
        "background": None,
    }
    project_path = OUT_DIR / "world1900.atlas.json"
    project_path.write_text(json.dumps(project, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"wrote {project_path} ({project_path.stat().st_size / 1_000_000:.1f} MB, {len(provinces)} provinces)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-cache", action="store_true", help="ignore cached base units")
    parser.add_argument("--base-only", action="store_true", help="only build and report the base land/sea units")
    args = parser.parse_args()

    CACHE.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    owners, owner_by_id = load_owners()
    features, land_geoms = load_admin1()

    cache_path = CACHE / "base_units.pkl"
    if cache_path.exists() and not args.skip_cache:
        log(f"loading cached base units from {cache_path}")
        with cache_path.open("rb") as fh:
            cache = pickle.load(fh)
        land_units = cache["land_units"]
        sea_units = cache["sea_units"]
        owners = cache["owners"]
        for unit in sea_units:
            unit["is_sea"] = True
    else:
        land_units = build_land_units(features, owners)
        sea_units = load_sea_units(land_geoms)
        with cache_path.open("wb") as fh:
            pickle.dump({
                "land_units": land_units,
                "sea_units": sea_units,
                "owners": owners,
            }, fh, protocol=pickle.HIGHEST_PROTOCOL)
        log(f"cached base units to {cache_path}")

    log(f"base land={len(land_units)}, sea={len(sea_units)}")
    if args.base_only:
        return

    land_units = limit_owner_units(land_units, owners)
    target_land = TARGET_TOTAL - len(sea_units)
    if target_land < 1:
        raise SystemExit("too many sea units")
    if len(land_units) > target_land:
        # The base data should normally be below the target.  If a dataset
        # revision pushes it above, drop the smallest units rather than
        # creating an unwieldy number of tiny islands.
        log(f"base land exceeds target by {len(land_units) - target_land}; dropping smallest units")
        land_units.sort(key=lambda u: u["area"], reverse=True)
        land_units = land_units[:target_land]
    else:
        land_units = split_land_to_target(land_units, target_land)

    # Compute population labels after the final subdivision so that the total
    # stays plausible for 1900.
    for unit in land_units:
        poly = unit["geometry"]
        c = poly.centroid
        unit["population"] = population_for(unit, unit["area"], c.y, c.x)
    normalize_population(land_units)

    log(f"final land={len(land_units)}, sea={len(sea_units)}, total={len(land_units) + len(sea_units)}")
    write_outputs(land_units, sea_units, owners)
    log(f"done in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
