# 晴行 Skyplan · Hong Kong Outdoor Activity Planner

A Python + web application built for **ECON7890 Big Data Analytics - Programming**. It helps Hong Kong residents and visitors decide **when, where, and what outdoor activity to do** across nine sports (Running, Hiking, Cycling, Picnic, Outdoor Photography, Outdoor Badminton, Outdoor Basketball, Football, and Tennis) using live Hong Kong Observatory (HKO) weather forecasts, active warnings, and EPD station AQHI observations.

## Quick Start

Requires Python 3.10+.

```bash
pip install -r requirements.txt
python server.py
```

Then open **http://127.0.0.1:5000** in your browser.

To run the automated unit tests:

```bash
pytest -v
```

## Architecture & Team Division

The core data retrieval, validation, scoring, and statistical analysis are implemented in Python, served via Flask to the bilingual Skyplan interface in `dist/`:

- **Member 1 (`weather_fetcher.py`)**: Fetches HKO 9-day forecasts (`fnd`) and active warnings (`warnsum`) via `requests`, extracts Beaufort wind force using `re` (English & Chinese), and handles HTTP/timeout exceptions cleanly.
- **Member 2 (`air_quality.py`, `data_cleaner.py`)**: Fetches EPD individual station AQHI readings, maps `10+` to `11`, validates numeric ranges with `pandas`, and enforces strict same-day left joins so future dates never reuse today's AQHI.
- **Member 3 (`config.py`, `scoring.py`)**: Implements the 9-activity penalty scoring model, including stepped wind caps for outdoor badminton (force 4 ≤ 59, 5–6 ≤ 39, 7+ ≤ 25), the `0.79x` incomplete-data multiplier, and critical warning caps (`≤ 39`).
- **Member 4 (`analysis.py`)**: Builds `pandas` ranking and aggregation pipelines for 9-day date comparison, 6-district comparison, and uploaded historical CSV trend analysis.
- **Member 5 (`server.py`, `dist/`, `tests/`)**: Integrates the modules with `Flask` (30-minute caching, offline snapshot fallback, REST API endpoints `/api/sources`, `/api/score`, `/api/compare/dates`, `/api/history`), connects the frontend, and maintains the `pytest` suite.

## Project Structure

```text
skyplan_hk/
├── server.py               # Flask web server & REST API endpoints
├── config.py               # 6 HK districts, 9 activities, weights, wind & warning rules
├── weather_fetcher.py      # HKO Open Data API client & Beaufort regex parser
├── air_quality.py          # EPD AQHI API client & timestamp parser
├── data_cleaner.py         # pandas validation, same-day merge, historical CSV cleaner
├── scoring.py              # 9-activity suitability scoring engine
├── analysis.py             # Date/location ranking & historical CSV statistics
├── dist/                   # Bilingual Skyplan web frontend (HTML/CSS/JS/assets)
├── data/                   # Saved HKO/EPD snapshots for offline fallback + sample_history.csv
├── tests/                  # pytest unit tests
└── requirements.txt
```

## Testing the Historical Analysis Page

A ready-to-use sample CSV is included at `data/sample_history.csv`. You can upload it on the **History** page in the web app (or POST it to `/api/history`) to explore monthly suitability trends, score distributions, and limiting factors.

## Disclaimer

Suitability weights and thresholds are project-designed planning heuristics, not official medical or government safety standards. Always verify the latest official HKO warnings and EPD health guidance before heading outdoors.
