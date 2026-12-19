"""Clean, validate, and merge HKO weather forecasts with EPD station AQHI using pandas."""

import io
import pandas as pd

from config import LOCATIONS
from weather_fetcher import normalize_rain, today_hk


def build_master(days: list[dict], aqhi_records: list[dict]) -> pd.DataFrame:
    """Combine daily territory forecasts with station AQHI into one cleaned DataFrame."""
    weather_df = pd.DataFrame(days)
    if weather_df.empty:
        return pd.DataFrame()

    # Standardise dates and drop invalid or duplicate forecast dates
    weather_df['date'] = pd.to_datetime(weather_df['date'], errors='coerce')
    weather_df = weather_df.dropna(subset=['date']).drop_duplicates('date', keep='last')
    weather_df['date_str'] = weather_df['date'].dt.strftime('%Y-%m-%d')

    # Keep only physically valid ranges; out-of-range values become NaN
    bounds = [
        ('tmax', -10, 50),
        ('tmin', -10, 50),
        ('humidity', 0, 100),
        ('wind', 0, 12),
    ]
    for col, low, high in bounds:
        if col in weather_df.columns:
            numeric = pd.to_numeric(weather_df[col], errors='coerce')
            weather_df[col] = numeric.where(numeric.between(low, high))

    weather_df['weather_data_available'] = weather_df[['tmax', 'humidity']].notna().all(axis=1)

    # Cross-join with the six supported Hong Kong districts
    loc_df = pd.DataFrame([
        {'location_id': loc['id'], 'location': loc['en'], 'station': loc['station']}
        for loc in LOCATIONS
    ])
    expanded = weather_df.merge(loc_df, how='cross')

    # Clean AQHI observations and enforce same-day matching only
    if aqhi_records:
        aqhi_df = pd.DataFrame(aqhi_records)
        if 'value' in aqhi_df.columns:
            aqhi_df['aqhi'] = pd.to_numeric(aqhi_df['value'], errors='coerce')
        else:
            mapped = aqhi_df.get('aqhi', pd.Series(dtype=object)).map(
                lambda x: 11 if str(x).strip() == '10+' else x
            )
            aqhi_df['aqhi'] = pd.to_numeric(mapped, errors='coerce')

        aqhi_df['aqhi'] = aqhi_df['aqhi'].where(aqhi_df['aqhi'].between(1, 11))
        aqhi_df['obs_date'] = aqhi_df['date'].astype(str)
        aqhi_df = aqhi_df[['station', 'obs_date', 'aqhi', 'time']].drop_duplicates(
            ['station', 'obs_date'], keep='last'
        )
        master = expanded.merge(
            aqhi_df,
            left_on=['station', 'date_str'],
            right_on=['station', 'obs_date'],
            how='left',
            validate='many_to_one',
        )
        master = master.drop(columns=['obs_date'])
    else:
        master = expanded.copy()
        master['aqhi'] = pd.NA
        master['time'] = pd.NA

    master['aqhi_missing'] = master['aqhi'].isna()
    return master.sort_values(['date', 'location']).reset_index(drop=True)


def validate_master(df: pd.DataFrame) -> dict:
    """Return a summary of row counts, duplicates, and missing fields."""
    if df.empty:
        return {
            'rows': 0,
            'duplicate_date_locations': 0,
            'missing_aqhi': 0,
            'missing_weather': 0,
        }

    return {
        'rows': int(len(df)),
        'duplicate_date_locations': int(df.duplicated(['date_str', 'location']).sum()),
        'missing_aqhi': int(df['aqhi_missing'].sum()),
        'missing_weather': int((~df['weather_data_available']).sum()),
    }


def parse_history_csv(csv_text: str) -> tuple[pd.DataFrame, int]:
    """Validate and clean a user-uploaded historical weather + AQHI CSV using pandas."""
    cleaned_text = csv_text.lstrip('﻿')
    df = pd.read_csv(io.StringIO(cleaned_text))
    df.columns = [str(col).strip().lower() for col in df.columns]

    required = {'date', 'location', 'max_temp', 'humidity', 'rain_level', 'wind_force', 'aqhi'}
    missing_cols = required - set(df.columns)
    if missing_cols:
        raise ValueError('Missing columns: ' + ', '.join(sorted(missing_cols)))

    initial_count = len(df)
    df['date'] = pd.to_datetime(df['date'], format='%Y-%m-%d', errors='coerce')
    df['location'] = df['location'].astype(str).str.strip()

    today_ts = pd.Timestamp(today_hk())
    valid_mask = df['date'].notna() & (df['date'] < today_ts) & (df['location'] != '')
    df = df[valid_mask].copy()
    df['date_str'] = df['date'].dt.strftime('%Y-%m-%d')
    df = df.drop_duplicates(['date_str', 'location'], keep='last')

    skipped = initial_count - len(df)

    # Map and validate numeric columns
    df['tmax'] = pd.to_numeric(df['max_temp'], errors='coerce')
    df['tmax'] = df['tmax'].where(df['tmax'].between(-10, 50))

    df['humidity'] = pd.to_numeric(df['humidity'], errors='coerce')
    df['humidity'] = df['humidity'].where(df['humidity'].between(0, 100))

    df['wind'] = pd.to_numeric(df['wind_force'], errors='coerce')
    df['wind'] = df['wind'].where(df['wind'].between(0, 12))

    mapped_aqhi = df['aqhi'].map(lambda x: 11 if str(x).strip() == '10+' else x)
    df['aqhi'] = pd.to_numeric(mapped_aqhi, errors='coerce')
    df['aqhi'] = df['aqhi'].where(df['aqhi'].between(1, 11))

    df['rain'] = df['rain_level'].map(normalize_rain)

    return df.reset_index(drop=True), int(skipped)
