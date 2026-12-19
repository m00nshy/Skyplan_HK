from pathlib import Path

import pandas as pd

from data_cleaner import build_master, parse_history_csv, validate_master

DATA_DIR = Path(__file__).resolve().parents[1] / 'data'


def make_day(date='2026-01-01'):
    return {
        'date': date,
        'tmax': 25,
        'tmin': 20,
        'humidity': 70,
        'rain': 'low',
        'wind': 3,
        'windText': 'East force 3',
        'weatherText': 'Fine',
        'icon': 50,
    }


def test_same_day_aqhi_join():
    days = [make_day('2026-01-01'), make_day('2026-01-02')]
    aqhi = [{
        'station': 'Central/Western',
        'value': 11,
        'time': '2026-01-01T10:00:00+08:00',
        'date': '2026-01-01',
    }]

    df = build_master(days, aqhi)
    assert len(df) == 12
    assert validate_master(df)['duplicate_date_locations'] == 0

    day1 = df[(df['location_id'] == 'central') & (df['date_str'] == '2026-01-01')]
    day2 = df[(df['location_id'] == 'central') & (df['date_str'] == '2026-01-02')]
    assert day1['aqhi'].iloc[0] == 11
    assert pd.isna(day2['aqhi'].iloc[0])


def test_parse_sample_history_csv():
    csv_text = (DATA_DIR / 'sample_history.csv').read_text(encoding='utf-8')
    df, skipped = parse_history_csv(csv_text)
    assert len(df) > 0
    assert skipped == 0
    assert {'tmax', 'humidity', 'wind', 'aqhi', 'rain'}.issubset(df.columns)
