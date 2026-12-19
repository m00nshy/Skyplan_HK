import pytest

from scoring import clamp_score, score_day

IDEAL_DAY = {
    'tmax': 24,
    'humidity': 65,
    'rain': 'low',
    'wind': 2,
}


def test_ideal_conditions_full_score():
    res = score_day(IDEAL_DAY, 'running', aqhi=2, warning_known=True)
    assert res['score'] == 100.0
    assert res['level'] == 'high'
    assert res['missing'] == []


def test_badminton_stepped_wind_caps():
    f4 = score_day({**IDEAL_DAY, 'wind': 4}, 'badminton', aqhi=2, warning_known=True)
    f5 = score_day({**IDEAL_DAY, 'wind': 5}, 'badminton', aqhi=2, warning_known=True)
    f7 = score_day({**IDEAL_DAY, 'wind': 7}, 'badminton', aqhi=2, warning_known=True)

    assert f4['score'] <= 59.0
    assert f5['score'] <= 39.0
    assert f7['score'] <= 25.0
    assert f5['activityLimit'] == {'metric': 'wind', 'cap': 39.0}


def test_incomplete_multiplier_preserves_ranking():
    warm_day = {'tmax': 31, 'humidity': 85, 'rain': 'low', 'wind': 3}
    # Missing AQHI and warning -> 0.79x multiplier keeps running and picnic distinct
    run_res = score_day(warm_day, 'running', aqhi=None, warning_known=False)
    picnic_res = score_day(warm_day, 'picnic', aqhi=None, warning_known=False)
    assert run_res['score'] < 79.0
    assert picnic_res['score'] <= 79.0
    assert run_res['score'] != picnic_res['score']


@pytest.mark.parametrize('code', ['WRAINB', 'TC8NE', 'TC9', 'TC10'])
def test_critical_warning_caps_score(code):
    res = score_day(
        IDEAL_DAY,
        'hiking',
        aqhi=2,
        warnings=[{'code': code, 'name': code}],
        warning_known=True,
    )
    assert res['score'] == 39.0
    assert res['critical'] is True
    assert res['level'] == 'avoid'


def test_insufficient_core_weather_returns_none():
    res = score_day({'tmax': None, 'humidity': None, 'rain': 'low', 'wind': 3}, 'cycling')
    assert res['score'] is None
    assert res['level'] == 'unavailable'
    assert clamp_score(-5) == 0.0
    assert clamp_score(120) == 100.0
