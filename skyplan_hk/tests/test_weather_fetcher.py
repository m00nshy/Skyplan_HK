import json
from pathlib import Path
from unittest.mock import Mock, patch

import pytest
import requests

from weather_fetcher import (
    DataSourceError,
    fetch_hko,
    normalize_rain,
    parse_forecast,
    parse_warnings,
    parse_wind_force,
)

DATA_DIR = Path(__file__).resolve().parents[1] / 'data'


def test_parse_wind_force_en_and_zh():
    assert parse_wind_force('East force 4 to 5, occasionally force 6 offshore.') == 6
    assert parse_wind_force('吹和緩至清勁偏東風，4至5級，離岸間中6級。') == 6
    assert parse_wind_force('Light winds') is None


def test_normalize_rain():
    assert normalize_rain('Medium High') == 'medium high'
    assert normalize_rain('中高') == 'medium high'
    assert normalize_rain('unknown') is None


def test_parse_real_sample():
    sample = json.loads((DATA_DIR / 'sample_weather.json').read_text(encoding='utf-8'))
    parsed = parse_forecast(sample)
    assert len(parsed['days']) >= 1
    assert parsed['days'][0]['tmax'] is not None
    assert parsed['days'][0]['wind'] == 8


def test_fetch_network_error():
    with patch('weather_fetcher.requests.get', side_effect=requests.Timeout('timeout')):
        with pytest.raises(DataSourceError):
            fetch_hko('fnd')


def test_invalid_json():
    mock_resp = Mock()
    mock_resp.json.side_effect = ValueError('bad json')
    with patch('weather_fetcher.requests.get', return_value=mock_resp):
        with pytest.raises(DataSourceError):
            fetch_hko('fnd')


def test_warning_cancelled_excluded():
    active = parse_warnings({'WRAIN': {'code': 'WRAINB', 'actionCode': 'CANCEL'}})
    assert active == []
