"""Configuration constants for Hong Kong districts, 9 outdoor activities, and HKO warnings."""

# Six Hong Kong districts mapped to their nearest EPD AQHI monitoring station
LOCATIONS = [
    {'id': 'central', 'en': 'Central & Western', 'zh': '中西區', 'station': 'Central/Western'},
    {'id': 'eastern', 'en': 'Eastern', 'zh': '東區', 'station': 'Eastern'},
    {'id': 'shatin', 'en': 'Sha Tin', 'zh': '沙田', 'station': 'Sha Tin'},
    {'id': 'taipo', 'en': 'Tai Po', 'zh': '大埔', 'station': 'Tai Po'},
    {'id': 'tuenmun', 'en': 'Tuen Mun', 'zh': '屯門', 'station': 'Tuen Mun'},
    {'id': 'tungchung', 'en': 'Tung Chung', 'zh': '東涌', 'station': 'Tung Chung'},
]

STATION_BY_LOCATION = {item['en']: item['station'] for item in LOCATIONS}

# Nine outdoor activities with factor penalty weights and optional wind caps
ACTIVITIES = {
    'running': {
        'en': 'Running',
        'zh': '跑步',
        'weights': {
            'temperature': 1.2, 'humidity': 1.2, 'rain': 0.8,
            'wind': 0.7, 'aqhi': 1.3, 'warning': 1.0,
        },
        'wind_limits': [],
    },
    'hiking': {
        'en': 'Hiking',
        'zh': '行山',
        'weights': {
            'temperature': 1.1, 'humidity': 1.0, 'rain': 1.3,
            'wind': 1.1, 'aqhi': 1.0, 'warning': 1.3,
        },
        'wind_limits': [],
    },
    'cycling': {
        'en': 'Cycling',
        'zh': '單車',
        'weights': {
            'temperature': 1.0, 'humidity': 0.8, 'rain': 1.2,
            'wind': 1.4, 'aqhi': 1.1, 'warning': 1.0,
        },
        'wind_limits': [],
    },
    'picnic': {
        'en': 'Picnic',
        'zh': '野餐',
        'weights': {
            'temperature': 0.7, 'humidity': 0.7, 'rain': 1.4,
            'wind': 1.3, 'aqhi': 0.7, 'warning': 1.0,
        },
        'wind_limits': [],
    },
    'photography': {
        'en': 'Outdoor photography',
        'zh': '戶外攝影',
        'weights': {
            'temperature': 0.7, 'humidity': 0.6, 'rain': 1.4,
            'wind': 1.0, 'aqhi': 0.7, 'warning': 1.0,
        },
        'wind_limits': [],
    },
    'badminton': {
        'en': 'Outdoor badminton',
        'zh': '戶外羽毛球',
        'weights': {
            'temperature': 0.95, 'humidity': 0.85, 'rain': 1.55,
            'wind': 2.4, 'aqhi': 0.95, 'warning': 1.15,
        },
        # Strong wind makes shuttlecock flight unpredictable, so apply stepped score caps
        'wind_limits': [
            {'from': 4, 'cap': 59},
            {'from': 5, 'cap': 39},
            {'from': 7, 'cap': 25},
        ],
    },
    'basketball': {
        'en': 'Outdoor basketball',
        'zh': '戶外籃球',
        'weights': {
            'temperature': 1.2, 'humidity': 0.95, 'rain': 1.6,
            'wind': 0.65, 'aqhi': 1.25, 'warning': 1.15,
        },
        'wind_limits': [],
    },
    'football': {
        'en': 'Football',
        'zh': '足球',
        'weights': {
            'temperature': 1.3, 'humidity': 1.1, 'rain': 1.25,
            'wind': 0.8, 'aqhi': 1.3, 'warning': 1.2,
        },
        'wind_limits': [],
    },
    'tennis': {
        'en': 'Tennis',
        'zh': '網球',
        'weights': {
            'temperature': 1.05, 'humidity': 0.9, 'rain': 1.55,
            'wind': 1.6, 'aqhi': 1.05, 'warning': 1.1,
        },
        'wind_limits': [],
    },
}

# Raw rain penalties mapped from HKO Probability of Significant Rain (PSR)
RAIN_PENALTIES = {
    'low': 0,
    'medium low': 5,
    'medium': 10,
    'medium high': 18,
    'high': 25,
}

CHINESE_RAIN_MAP = {
    '低': 'low',
    '中低': 'medium low',
    '中': 'medium',
    '中等': 'medium',
    '中高': 'medium high',
    '高': 'high',
}

# Severe HKO warnings that cap the suitability score at 39 ("Avoid outdoor activity")
CRITICAL_WARNINGS = {
    'WRAINB', 'TC8NE', 'TC8NW', 'TC8SE', 'TC8SW', 'TC9', 'TC10',
}

KNOWN_WARNINGS = CRITICAL_WARNINGS | {
    'WFIREY', 'WFIRER', 'WFROST', 'WHOT', 'WCOLD', 'WMSGNL',
    'WRAINA', 'WRAINR', 'WFNTSA', 'WL', 'TC1', 'TC3', 'WTMW', 'WTS',
}

# Multiplier applied when non-critical inputs (e.g., future AQHI) are missing,
# preserving relative differences across activities instead of flattening scores to 79.
INCOMPLETE_MULTIPLIER = 0.79
