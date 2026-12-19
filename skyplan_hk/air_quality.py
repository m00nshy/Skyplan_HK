"""Fetch and parse hourly station AQHI observations from the EPD Open Data API."""

import logging
import re
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

from weather_fetcher import DataSourceError

AQHI_URL = 'https://dashboard.data.gov.hk/api/aqhi-individual'
logger = logging.getLogger(__name__)


def parse_aqhi_value(value) -> int | None:
    """Convert an AQHI string ('1'..'10' or '10+') into an integer in 1..11."""
    if value is None:
        return None
    text = str(value).strip()
    if text == '10+':
        return 11
    try:
        num = int(float(text))
        return num if 1 <= num <= 11 else None
    except ValueError:
        return None


def extract_observation_date(publish_time: str) -> str | None:
    """Extract the local Hong Kong calendar date (YYYY-MM-DD) from an EPD timestamp."""
    if not isinstance(publish_time, str) or len(publish_time) < 10:
        return None

    # If timezone info is present, convert to Hong Kong local time first
    if re.search(r'[zZ]$|[+-]\d{2}:?\d{2}$', publish_time):
        try:
            dt = datetime.fromisoformat(publish_time.replace('Z', '+00:00'))
            return dt.astimezone(ZoneInfo('Asia/Hong_Kong')).strftime('%Y-%m-%d')
        except ValueError:
            return None

    date_part = publish_time[:10]
    try:
        datetime.strptime(date_part, '%Y-%m-%d')
        return date_part
    except ValueError:
        return None


def parse_aqhi(payload: list) -> dict:
    """Parse EPD AQHI records, keeping the latest valid reading per station and date."""
    if not isinstance(payload, list) or not payload:
        raise DataSourceError('AQHI response is empty or not a list')

    latest = {}
    for row in payload:
        if not isinstance(row, dict):
            continue

        station = str(row.get('station') or '').strip()
        publish_time = row.get('publish_date')
        obs_date = extract_observation_date(publish_time)
        aqhi_val = parse_aqhi_value(row.get('aqhi'))

        if not station or not obs_date or aqhi_val is None:
            continue

        key = (station, obs_date)
        if key not in latest or str(publish_time) >= str(latest[key]['time']):
            latest[key] = {
                'station': station,
                'value': aqhi_val,
                'risk': row.get('health_risk'),
                'time': publish_time,
                'date': obs_date,
            }

    records = sorted(latest.values(), key=lambda r: str(r['time']), reverse=True)
    if not records:
        raise DataSourceError('No valid AQHI observations found')

    return {
        'aqhi': records,
        'time': records[0]['time'],
    }


def fetch_aqhi() -> dict:
    """Request the latest station-level AQHI JSON feed from the EPD API."""
    try:
        response = requests.get(AQHI_URL, params={'format': 'json'}, timeout=10)
        response.raise_for_status()
        return parse_aqhi(response.json())
    except (requests.RequestException, ValueError) as exc:
        logger.warning('AQHI request failed: %s', exc)
        raise DataSourceError(f'AQHI: {exc}') from exc
