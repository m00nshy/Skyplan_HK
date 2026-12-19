from pathlib import Path

from analysis import analyze_history, compare_dates, compare_locations, rank_activities_for_day
from data_cleaner import build_master, parse_history_csv

DATA_DIR = Path(__file__).resolve().parents[1] / 'data'


def test_rank_all_nine_activities():
    day = {'tmax': 26, 'humidity': 70, 'rain': 'low', 'wind': 5}
    ranked = rank_activities_for_day(day, aqhi=3, warning_known=True)
    assert len(ranked) == 9
    # Badminton should drop near the bottom in force 5 wind
    badminton_entry = next(item for item in ranked if item['activity'] == 'badminton')
    assert badminton_entry['score'] <= 39.0


def test_compare_dates_and_locations():
    days = [
        {'date': '2026-01-01', 'tmax': 24, 'tmin': 19, 'humidity': 65, 'rain': 'low', 'wind': 2},
        {'date': '2026-01-02', 'tmax': 34, 'tmin': 28, 'humidity': 92, 'rain': 'high', 'wind': 6},
    ]
    aqhi = [
        {'station': 'Central/Western', 'value': 3, 'time': '2026-01-01T10:00:00+08:00', 'date': '2026-01-01'},
        {'station': 'Tuen Mun', 'value': 8, 'time': '2026-01-01T10:00:00+08:00', 'date': '2026-01-01'},
    ]
    master = build_master(days, aqhi)

    date_rank = compare_dates(master, 'central', 'running', observed_date='2026-01-01', warning_known=True)
    assert date_rank.iloc[0]['date'] == '2026-01-01'

    loc_rank = compare_locations(master, '2026-01-01', 'running', warning_known=True)
    assert loc_rank.iloc[0]['location_id'] == 'central'


def test_analyze_history():
    csv_text = (DATA_DIR / 'sample_history.csv').read_text(encoding='utf-8')
    hist_df, _ = parse_history_csv(csv_text)
    summary = analyze_history(hist_df, 'hiking')
    assert summary['total_scored'] == len(hist_df)
    assert len(summary['monthly']) >= 3
    assert len(summary['activities']) == 9
