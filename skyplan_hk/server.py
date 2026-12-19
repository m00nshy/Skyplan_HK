"""Flask web server connecting the Python data/scoring backend to the Skyplan frontend."""

import json
import time
from datetime import datetime, timedelta
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory

from air_quality import fetch_aqhi, parse_aqhi
from analysis import analyze_history, compare_dates, rank_activities_for_day
from config import LOCATIONS
from data_cleaner import build_master, parse_history_csv, validate_master
from scoring import score_day
from weather_fetcher import (
    DataSourceError,
    fetch_weather_forecast,
    fetch_weather_warnings,
    parse_forecast,
    today_hk,
)

ROOT = Path(__file__).resolve().parent
DIST_DIR = ROOT / 'dist'
DATA_DIR = ROOT / 'data'

CACHE_TTL_SECONDS = 1800  # 30 minutes
_cache = {}

app = Flask(__name__, static_folder=str(DIST_DIR), static_url_path='')


def build_demo_payload() -> dict:
    """Build an offline demo payload from archived official snapshots."""
    first_date = today_hk()
    base_dt = datetime.strptime(first_date, '%Y-%m-%d')

    sample_weather = json.loads((DATA_DIR / 'sample_weather.json').read_text(encoding='utf-8'))
    parsed_weather = parse_forecast(sample_weather, min_date=None)

    days = []
    for idx, day in enumerate(parsed_weather['days'][:9]):
        demo_day = dict(day)
        demo_day['date'] = (base_dt + timedelta(days=idx)).strftime('%Y-%m-%d')
        days.append(demo_day)

    sample_aqhi = json.loads((DATA_DIR / 'sample_aqhi.json').read_text(encoding='utf-8'))
    parsed_aqhi = parse_aqhi(sample_aqhi)
    station_lookup = {row['station']: row['value'] for row in parsed_aqhi['aqhi']}

    aqhi_rows = []
    for loc in LOCATIONS:
        station = loc['station']
        aqhi_rows.append({
            'station': station,
            'value': station_lookup.get(station, 3),
            'time': f'{first_date}T10:00:00+08:00',
            'date': first_date,
        })

    return {
        'days': days,
        'aqhi': aqhi_rows,
        'warnings': [],
        'currentWarnings': [],
        'liveWarningsKnown': False,
        'state': {'weather': 'demo', 'air': 'demo', 'warnings': 'demo'},
        'times': {'weather': None, 'air': None},
        'errors': [],
        'demo': True,
        'observedDate': first_date,
        'backend': 'python-flask',
    }


def get_sources_payload(lang: str = 'en', demo: bool = False, refresh: bool = False) -> dict:
    """Fetch live HKO/EPD data via Python (with 30-minute cache and automatic fallback)."""
    if demo:
        return build_demo_payload()

    cache_key = 'zh' if lang in ('zh', 'tc') else 'en'
    now = time.time()
    cached = _cache.get(cache_key)
    if cached and not refresh and (now - cached['fetched_at'] < CACHE_TTL_SECONDS):
        return cached['payload']

    errors = []
    weather_data = None
    air_data = None
    warnings_list = []
    warnings_ok = False

    try:
        weather_data = fetch_weather_forecast(lang=cache_key)
    except DataSourceError:
        errors.append('weather')

    try:
        air_data = fetch_aqhi()
    except DataSourceError:
        errors.append('air')

    try:
        warnings_list = fetch_weather_warnings(lang=cache_key)
        warnings_ok = True
    except DataSourceError:
        errors.append('warnings')

    if weather_data is None:
        payload = build_demo_payload()
        payload['errors'] = errors
        payload['currentWarnings'] = warnings_list
        payload['liveWarningsKnown'] = warnings_ok
        return payload

    aqhi_records = air_data['aqhi'] if air_data else []
    master_df = build_master(weather_data['days'], aqhi_records)
    quality = validate_master(master_df)

    payload = {
        'days': weather_data['days'],
        'aqhi': aqhi_records,
        'warnings': warnings_list,
        'currentWarnings': warnings_list,
        'liveWarningsKnown': warnings_ok,
        'state': {
            'weather': 'live',
            'air': 'live' if air_data is not None else 'unavailable',
            'warnings': 'live' if warnings_ok else 'unavailable',
        },
        'times': {
            'weather': weather_data['time'],
            'air': air_data['time'] if air_data else None,
        },
        'errors': errors,
        'demo': False,
        'observedDate': today_hk(),
        'quality': quality,
        'backend': 'python-flask',
    }

    _cache[cache_key] = {'fetched_at': now, 'payload': payload}
    return payload


@app.route('/')
def index():
    return send_from_directory(DIST_DIR, 'index.html')


@app.route('/api/health')
def api_health():
    return jsonify({'status': 'ok', 'backend': 'python-flask', 'date': today_hk()})


@app.route('/api/sources')
def api_sources():
    lang = request.args.get('lang', 'en')
    demo = request.args.get('demo', '0').lower() in ('1', 'true', 'yes')
    refresh = request.args.get('refresh', '0').lower() in ('1', 'true', 'yes')
    payload = get_sources_payload(lang=lang, demo=demo, refresh=refresh)
    return jsonify(payload)


@app.route('/api/score', methods=['POST'])
def api_score():
    body = request.get_json(silent=True) or {}
    day = body.get('day') or {}
    activity_id = body.get('activity')
    prefs = body.get('prefs') or {}
    context = body.get('context') or {}

    if activity_id:
        try:
            result = score_day(
                day,
                activity_id,
                heat=prefs.get('heat', 1),
                air=prefs.get('air', 1),
                mode=prefs.get('mode', 'balanced'),
                aqhi=context.get('aqhi'),
                warnings=context.get('warnings') or [],
                warning_known=bool(context.get('warningKnown', False)),
            )
            return jsonify(result)
        except ValueError as exc:
            return jsonify({'error': str(exc)}), 400

    ranked = rank_activities_for_day(
        day,
        heat=prefs.get('heat', 1),
        air=prefs.get('air', 1),
        mode=prefs.get('mode', 'balanced'),
        aqhi=context.get('aqhi'),
        warnings=context.get('warnings') or [],
        warning_known=bool(context.get('warningKnown', False)),
    )
    return jsonify({'activities': ranked})


@app.route('/api/compare/dates', methods=['POST'])
def api_compare_dates():
    body = request.get_json(silent=True) or {}
    lang = body.get('lang', 'en')
    demo = bool(body.get('demo', False))
    location_id = body.get('location', 'central')
    activity_id = body.get('activity', 'hiking')
    prefs = body.get('prefs') or {}

    sources = get_sources_payload(lang=lang, demo=demo)
    master = build_master(sources['days'], sources['aqhi'])
    ranked = compare_dates(
        master,
        location_id=location_id,
        activity_id=activity_id,
        heat=prefs.get('heat', 1),
        air=prefs.get('air', 1),
        mode=prefs.get('mode', 'balanced'),
        warnings=sources['warnings'],
        warning_known=sources['liveWarningsKnown'],
        observed_date=sources['observedDate'],
    )
    return jsonify({'dates': ranked.to_dict(orient='records')})


@app.route('/api/history', methods=['POST'])
def api_history():
    activity_id = request.form.get('activity') or request.args.get('activity', 'hiking')
    if 'file' in request.files:
        csv_text = request.files['file'].read().decode('utf-8-sig')
    else:
        body = request.get_json(silent=True) or {}
        csv_text = body.get('csv', '')
        activity_id = body.get('activity', activity_id)

    if not csv_text.strip():
        return jsonify({'error': 'No CSV data provided'}), 400

    try:
        hist_df, skipped = parse_history_csv(csv_text)
        summary = analyze_history(hist_df, activity_id)
        return jsonify({'skipped': skipped, 'summary': summary})
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400


if __name__ == '__main__':
    print('Starting Skyplan HK server at http://127.0.0.1:5000')
    app.run(host='127.0.0.1', port=5000, debug=False)
