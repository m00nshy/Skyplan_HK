"""Ranking and historical statistics built with pandas on top of the scoring engine."""

import pandas as pd

from config import ACTIVITIES
from scoring import score_day


def rank_activities_for_day(
    day: dict,
    heat: int = 1,
    air: int = 1,
    mode: str = 'balanced',
    aqhi=None,
    warnings: list[dict] | None = None,
    warning_known: bool = False,
) -> list[dict]:
    """Score all nine outdoor activities for a single date/location and rank them."""
    ranked = []
    for activity_id, info in ACTIVITIES.items():
        res = score_day(
            day,
            activity_id,
            heat=heat,
            air=air,
            mode=mode,
            aqhi=aqhi,
            warnings=warnings,
            warning_known=warning_known,
        )
        ranked.append({
            'activity': activity_id,
            'en': info['en'],
            'zh': info['zh'],
            **res,
        })

    ranked.sort(key=lambda item: (item['score'] is None, -(item['score'] or 0), item['en']))
    return ranked


def compare_dates(
    master_df: pd.DataFrame,
    location_id: str,
    activity_id: str,
    heat: int = 1,
    air: int = 1,
    mode: str = 'balanced',
    warnings: list[dict] | None = None,
    warning_known: bool = False,
    observed_date: str | None = None,
) -> pd.DataFrame:
    """Rank upcoming forecast dates for one district and activity."""
    if master_df.empty:
        return pd.DataFrame()

    subset = master_df[master_df['location_id'] == location_id]
    rows = []
    for _, row in subset.iterrows():
        day_dict = row.to_dict()
        is_today = observed_date is not None and day_dict['date_str'] == observed_date
        day_warnings = warnings if (is_today and warning_known) else []
        day_warning_known = bool(is_today and warning_known)

        aqhi_val = None if pd.isna(day_dict.get('aqhi')) else day_dict.get('aqhi')
        result = score_day(
            day_dict,
            activity_id,
            heat=heat,
            air=air,
            mode=mode,
            aqhi=aqhi_val,
            warnings=day_warnings,
            warning_known=day_warning_known,
        )
        rows.append({
            'date': day_dict['date_str'],
            'score': result['score'],
            'base': result['base'],
            'level': result['level'],
            'main': result['main'],
        })

    out_df = pd.DataFrame(rows)
    if out_df.empty:
        return out_df
    return out_df.dropna(subset=['score']).sort_values(
        ['score', 'date'], ascending=[False, True]
    ).reset_index(drop=True)


def compare_locations(
    master_df: pd.DataFrame,
    date_str: str,
    activity_id: str,
    heat: int = 1,
    air: int = 1,
    mode: str = 'balanced',
    warnings: list[dict] | None = None,
    warning_known: bool = False,
) -> pd.DataFrame:
    """Compare the six districts for a date that has same-day station AQHI readings."""
    if master_df.empty:
        return pd.DataFrame()

    subset = master_df[(master_df['date_str'] == date_str) & master_df['aqhi'].notna()]
    rows = []
    for _, row in subset.iterrows():
        day_dict = row.to_dict()
        result = score_day(
            day_dict,
            activity_id,
            heat=heat,
            air=air,
            mode=mode,
            aqhi=day_dict['aqhi'],
            warnings=warnings or [],
            warning_known=warning_known,
        )
        rows.append({
            'location_id': day_dict['location_id'],
            'location': day_dict['location'],
            'station': day_dict['station'],
            'aqhi': float(day_dict['aqhi']),
            'score': result['score'],
            'level': result['level'],
            'main': result['main'],
        })

    out_df = pd.DataFrame(rows)
    if out_df.empty:
        return out_df
    return out_df.dropna(subset=['score']).sort_values(
        ['score', 'location'], ascending=[False, True]
    ).reset_index(drop=True)


def analyze_history(history_df: pd.DataFrame, activity_id: str) -> dict:
    """Compute monthly suitability trends, risk counts, and cross-activity averages."""
    if history_df.empty:
        return {}

    scored_rows = []
    for _, row in history_df.iterrows():
        item = row.to_dict()
        aqhi_val = None if pd.isna(item.get('aqhi')) else item.get('aqhi')
        result = score_day(item, activity_id, aqhi=aqhi_val, warning_known=False)
        scored_rows.append({
            'date': item['date_str'],
            'location': item['location'],
            'score': result['score'],
            'level': result['level'],
            'main': result['main'] or 'none',
        })

    scored_df = pd.DataFrame(scored_rows).dropna(subset=['score'])
    if scored_df.empty:
        return {}

    scored_df['month'] = pd.to_datetime(scored_df['date']).dt.to_period('M').astype(str)
    scored_df['suitable'] = scored_df['score'] >= 60

    monthly = scored_df.groupby('month', as_index=False).agg(
        suitable_rate=('suitable', 'mean'),
        mean_score=('score', 'mean'),
        count=('score', 'size'),
    )
    levels = scored_df.groupby('level', as_index=False).size()
    risks = scored_df.groupby('main', as_index=False).size().sort_values('size', ascending=False)

    # Cross-activity average score on the exact same historical records
    activity_means = []
    for act_id, info in ACTIVITIES.items():
        scores = []
        for _, row in history_df.iterrows():
            item = row.to_dict()
            aqhi_val = None if pd.isna(item.get('aqhi')) else item.get('aqhi')
            res = score_day(item, act_id, aqhi=aqhi_val, warning_known=False)
            if res['score'] is not None:
                scores.append(res['score'])
        if scores:
            activity_means.append({
                'activity': act_id,
                'en': info['en'],
                'zh': info['zh'],
                'mean_score': round(sum(scores) / len(scores), 1),
                'count': len(scores),
            })

    return {
        'total_scored': int(len(scored_df)),
        'monthly': monthly.round({'suitable_rate': 3, 'mean_score': 1}).to_dict(orient='records'),
        'levels': levels.to_dict(orient='records'),
        'risks': risks.to_dict(orient='records'),
        'activities': sorted(activity_means, key=lambda x: x['mean_score'], reverse=True),
    }
