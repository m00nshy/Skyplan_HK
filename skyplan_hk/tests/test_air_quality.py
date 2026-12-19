import json
from pathlib import Path
from unittest.mock import patch

from air_quality import fetch_aqhi, parse_aqhi, parse_aqhi_value

DATA_DIR = Path(__file__).resolve().parents[1] / 'data'


def test_parse_aqhi_value():
    assert parse_aqhi_value('3') == 3
    assert parse_aqhi_value('10+') == 11
    assert parse_aqhi_value('invalid') is None


def test_parse_and_fetch():
    sample = json.loads((DATA_DIR / 'sample_aqhi.json').read_text(encoding='utf-8'))
    parsed = parse_aqhi(sample)
    assert len(parsed['aqhi']) > 0
    assert parsed['time'] is not None

    with patch('air_quality.requests.get') as mock_get:
        mock_get.return_value.json.return_value = sample
        live = fetch_aqhi()
        assert len(live['aqhi']) == len(parsed['aqhi'])
