"""Fetch and parse 9-day forecasts and active warnings from the HKO Open Data API."""

import logging
import re
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

from config import CHINESE_RAIN_MAP, RAIN_PENALTIES

HKO_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php'
logger = logging.getLogger(__name__)


class DataSourceError(Exception):
    """Raised when an external weather or air-quality API fails or returns invalid data."""


def today_hk() -> str:
    """Return today's calendar date in Hong Kong (YYYY-MM-DD)."""
    return datetime.now(ZoneInfo('Asia/Hong_Kong')).strftime('%Y-%m-%d')


def normalize_rain(value) -> str | None:
    """Normalize English or Chinese HKO PSR text to a standard rain category."""
    if not isinstance(value, str):
        return None
    cleaned = re.sub(r'[-\s]+', ' ', value.strip().lower())
    if cleaned in RAIN_PENALTIES:
        return cleaned
    return CHINESE_RAIN_MAP.get(cleaned)


def parse_wind_force(text: str) -> int | None:
    """Extract the highest Beaufort wind force mentioned in English or Chinese text."""
    if not isinstance(text, str) or not text:
        return None

    forces = []
    # Match English descriptions like "force 4 to 5"
    for match in re.finditer(r'force\s+(\d+)(?:\s+to\s+(\d+))?', text, re.IGNORECASE):
        for group in match.groups():
            if group is not None:
                forces.append(int(group))

    # Match Chinese descriptions like "4至5級" or "5級"
    for match in re.finditer(r'(\d+)\s*(?:[至到–-]\s*(\d+)\s*)?級', text):
        for group in match.groups():
            if group is not None:
                forces.append(int(group))

    if not forces:
        return None

    max_force = max(forces)
    return max_force if 0 <= max_force <= 12 else None


def fetch_hko(data_type: str, lang: str = 'en') -> dict:
    """Send a GET request to the HKO Open Data API and return the JSON dictionary."""
    hko_lang = 'tc' if lang in ('zh', 'tc') else 'en'
    try:
        response = requests.get(
            HKO_URL,
            params={'dataType': data_type, 'lang': hko_lang},
            timeout=10,
        )
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict):
            raise ValueError('Expected a JSON object from HKO API')
        return payload
    except (requests.RequestException, ValueError) as exc:
        logger.warning('HKO %s request failed: %s', data_type, exc)
        raise DataSourceError(f'HKO {data_type}: {exc}') from exc


def parse_forecast(payload: dict, min_date: str | None = None) -> dict:
    """Parse an HKO 9-day forecast JSON payload into a clean list of daily records."""
    entries = payload.get('weatherForecast')
    if not isinstance(entries, list) or not entries:
        raise DataSourceError('HKO forecast payload has no forecast records')

    by_date = {}
    for item in entries:
        raw_date = str(item.get('forecastDate', ''))
        if not re.fullmatch(r'\d{8}', raw_date):
            continue

        iso_date = f'{raw_date[:4]}-{raw_date[4:6]}-{raw_date[6:8]}'
        if min_date and iso_date < min_date:
            continue

        wind_text = item.get('forecastWind') or ''
        by_date[iso_date] = {
            'date': iso_date,
            'tmax': _valid_number(item.get('forecastMaxtemp', {}).get('value'), -10, 50),
            'tmin': _valid_number(item.get('forecastMintemp', {}).get('value'), -10, 50),
            'humidity': _valid_number(item.get('forecastMaxrh', {}).get('value'), 0, 100),
            'rain': normalize_rain(item.get('PSR')),
            'wind': parse_wind_force(wind_text),
            'windText': wind_text,
            'weatherText': item.get('forecastWeather') or '',
            'icon': _valid_number(item.get('ForecastIcon'), 50, 99),
        }

    days = [by_date[d] for d in sorted(by_date)]
    if not days:
        raise DataSourceError('No valid forecast dates found in HKO payload')

    return {
        'days': days,
        'time': payload.get('updateTime') if isinstance(payload.get('updateTime'), str) else None,
    }


def parse_warnings(payload: dict) -> list[dict]:
    """Extract currently active (non-cancelled) HKO warnings from a warnsum payload."""
    if not isinstance(payload, dict):
        raise DataSourceError('Invalid HKO warning payload')

    active = []
    for key, info in payload.items():
        if not isinstance(info, dict):
            continue
        if info.get('actionCode') == 'CANCEL':
            continue
        code = str(info.get('code') or key).upper()
        active.append({
            'code': code,
            'name': str(info.get('name') or code),
            'time': info.get('updateTime'),
        })
    return active


def fetch_weather_forecast(lang: str = 'en') -> dict:
    """Fetch and parse the live HKO 9-day forecast."""
    return parse_forecast(fetch_hko('fnd', lang=lang), min_date=today_hk())


def fetch_weather_warnings(lang: str = 'en') -> list[dict]:
    """Fetch and parse currently active HKO weather warnings."""
    return parse_warnings(fetch_hko('warnsum', lang=lang))


def _valid_number(value, low: float, high: float):
    try:
        num = float(value)
        if low <= num <= high:
            return int(num) if num.is_integer() else num
    except (TypeError, ValueError):
        pass
    return None
