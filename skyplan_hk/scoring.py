"""Penalty-based suitability scoring model for nine Hong Kong outdoor activities."""

import math

from config import (
    ACTIVITIES,
    CRITICAL_WARNINGS,
    INCOMPLETE_MULTIPLIER,
    KNOWN_WARNINGS,
    RAIN_PENALTIES,
)
from weather_fetcher import normalize_rain

CORE_WEATHER_KEYS = {'temperature', 'humidity', 'rain', 'wind'}


def clamp_score(score: float) -> float:
    """Keep a numeric score within [0, 100]."""
    return max(0.0, min(100.0, score))


def classify_score(score: float | None) -> str:
    """Map a numeric score to Skyplan's suitability level key."""
    if score is None:
        return 'unavailable'
    if score >= 80:
        return 'high'
    if score >= 60:
        return 'caution'
    if score >= 40:
        return 'low'
    return 'avoid'


def _to_valid_number(value, low: float, high: float) -> float | None:
    if value is None:
        return None
    try:
        num = float(value)
        if math.isfinite(num) and low <= num <= high:
            return num
    except (TypeError, ValueError):
        pass
    return None


def score_day(
    day: dict,
    activity_id: str,
    heat: int = 1,
    air: int = 1,
    mode: str = 'balanced',
    aqhi=None,
    warnings: list[dict] | None = None,
    warning_known: bool = False,
) -> dict:
    """Compute the 0–100 suitability score and per-factor breakdown for one plan."""
    if activity_id not in ACTIVITIES:
        raise ValueError(f'Unknown activity: {activity_id}')

    activity_cfg = ACTIVITIES[activity_id]
    weights = activity_cfg['weights']
    wind_limits = activity_cfg['wind_limits']

    heat_level = heat if heat in (1, 2, 3) else 1
    air_level = air if air in (1, 2, 3) else 1
    priority = str(mode).lower()

    comfort_mult = 1.2 if priority.startswith('comfort') else 1.0
    safety_mult = 1.25 if priority.startswith('safety') else 1.0

    tmax = _to_valid_number(day.get('tmax'), -10, 50)
    humidity = _to_valid_number(day.get('humidity'), 0, 100)
    wind = _to_valid_number(day.get('wind'), 0, 12)
    rain = normalize_rain(day.get('rain'))

    raw_aqhi = day.get('aqhi') if aqhi is None else aqhi
    if str(raw_aqhi).strip() == '10+':
        aqhi_val = 11.0
    else:
        aqhi_val = _to_valid_number(raw_aqhi, 1, 11)

    warnings = warnings or []
    codes = {str(w.get('code', '')).upper() for w in warnings if w.get('code')}
    is_critical = bool(codes & CRITICAL_WARNINGS)
    unknown_warnings = sorted(codes - KNOWN_WARNINGS)

    # Step 1: Compute weighted penalties for each of the 6 factors
    penalties = {
        'temperature': None if tmax is None else round(
            max(0.0, (tmax - 26) * 2, (16 - tmax) * 2)
            * weights['temperature']
            * (1 + 0.25 * (heat_level - 1))
            * comfort_mult,
            2,
        ),
        'humidity': None if humidity is None else round(
            max(0.0, (humidity - 70) * 0.4)
            * weights['humidity']
            * (1 + 0.15 * (heat_level - 1))
            * comfort_mult,
            2,
        ),
        'rain': None if rain is None else round(
            RAIN_PENALTIES[rain] * weights['rain'] * safety_mult,
            2,
        ),
        'wind': None if wind is None else round(
            max(0.0, (wind - 3) * 3) * weights['wind'] * safety_mult,
            2,
        ),
        'aqhi': None if aqhi_val is None else round(
            max(0.0, (aqhi_val - 3) * 3)
            * weights['aqhi']
            * (1 + 0.25 * (air_level - 1)),
            2,
        ),
        'warning': (
            round(10 * weights['warning'] * safety_mult, 2)
            if codes
            else (0.0 if warning_known else None)
        ),
    }

    # Step 2: Track missing factors and check data sufficiency
    missing = [key for key, val in penalties.items() if val is None]
    if unknown_warnings and 'warning' not in missing:
        missing.append('warning')

    insufficient = len(set(missing) & CORE_WEATHER_KEYS) >= 2

    # Step 3: Subtract penalties from 100 and apply incomplete-data & wind/warning caps
    total_penalty = sum(val for val in penalties.values() if val is not None)
    raw_score = round(clamp_score(100.0 - total_penalty), 1)

    activity_cap = 100.0
    if wind is not None:
        for rule in wind_limits:
            if wind >= rule['from']:
                activity_cap = float(rule['cap'])

    warning_cap = 39.0 if is_critical else 100.0
    base_score = min(raw_score, activity_cap, warning_cap)

    if missing and not is_critical:
        adjusted_score = round(raw_score * INCOMPLETE_MULTIPLIER, 1)
    else:
        adjusted_score = raw_score

    before_activity_cap = min(adjusted_score, warning_cap)
    if insufficient and not is_critical:
        final_score = None
    else:
        final_score = min(before_activity_cap, activity_cap)

    activity_limit = (
        {'metric': 'wind', 'cap': activity_cap}
        if final_score is not None and before_activity_cap > activity_cap
        else None
    )

    # Step 4: Identify the main limiting factor
    positive_penalties = {k: v for k, v in penalties.items() if v is not None and v > 0}
    if is_critical:
        main_factor = 'warning'
    elif activity_limit:
        main_factor = 'wind'
    elif positive_penalties:
        main_factor = max(positive_penalties, key=positive_penalties.get)
    else:
        main_factor = None

    return {
        'score': final_score,
        'base': base_score,
        'level': classify_score(final_score),
        'main': main_factor,
        'penalties': penalties,
        'missing': missing,
        'critical': is_critical,
        'unknownWarnings': unknown_warnings,
        'activityLimit': activity_limit,
    }
