/* Forecast sources, transparent activity scoring, and historical CSV import. */
(function (root) {
  'use strict';

  const activities = {
    running: activity('Running', '跑步', [1.2, 1.2, 0.8, 0.7, 1.3, 1]),
    hiking: activity('Hiking', '行山', [1.1, 1, 1.3, 1.1, 1, 1.3]),
    cycling: activity('Cycling', '單車', [1, 0.8, 1.2, 1.4, 1.1, 1]),
    picnic: activity('Picnic', '野餐', [0.7, 0.7, 1.4, 1.3, 0.7, 1]),
    photography: activity('Outdoor photography', '戶外攝影', [0.7, 0.6, 1.4, 1, 0.7, 1]),
    badminton: activity('Outdoor badminton', '戶外羽毛球', [0.95, 0.85, 1.55, 2.4, 0.95, 1.15],
      [{ from:4, cap:59 }, { from:5, cap:39 }, { from:7, cap:25 }]),
    basketball: activity('Outdoor basketball', '戶外籃球', [1.2, 0.95, 1.6, 0.65, 1.25, 1.15]),
    football: activity('Football', '足球', [1.3, 1.1, 1.25, 0.8, 1.3, 1.2]),
    tennis: activity('Tennis', '網球', [1.05, 0.9, 1.55, 1.6, 1.05, 1.1]),
  };
  const locations = [
    { id: 'central', en: 'Central & Western', zh: '中西區', station: 'Central/Western' },
    { id: 'eastern', en: 'Eastern', zh: '東區', station: 'Eastern' },
    { id: 'shatin', en: 'Sha Tin', zh: '沙田', station: 'Sha Tin' },
    { id: 'taipo', en: 'Tai Po', zh: '大埔', station: 'Tai Po' },
    { id: 'tuenmun', en: 'Tuen Mun', zh: '屯門', station: 'Tuen Mun' },
    { id: 'tungchung', en: 'Tung Chung', zh: '東涌', station: 'Tung Chung' },
  ];
  const rainPoints = new Map([['low', 0], ['medium low', 5], ['medium', 10], ['medium high', 18], ['high', 25]]);
  const chineseRain = new Map([
    ['低', 'low'], ['中低', 'medium low'], ['中', 'medium'], ['中等', 'medium'],
    ['中高', 'medium high'], ['高', 'high'],
  ]);
  const criticalCodes = new Set(['WRAINB', 'TC8NE', 'TC8NW', 'TC8SE', 'TC8SW', 'TC9', 'TC10']);
  const knownCodes = new Set([
    ...criticalCodes, 'WFIREY', 'WFIRER', 'WFROST', 'WHOT', 'WCOLD', 'WMSGNL',
    'WRAINA', 'WRAINR', 'WFNTSA', 'WL', 'TC1', 'TC3', 'WTMW', 'WTS',
  ]);
  const weatherKeys = ['temperature', 'humidity', 'rain', 'wind'];
  const incompleteMultiplier = 0.79;
  const dateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const endpoints = {
    weather: 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=fnd',
    warnings: 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum',
    air: 'https://dashboard.data.gov.hk/api/aqhi-individual?format=json',
  };

  function activity(en, zh, [temperature, humidity, rain, wind, aqhi, warning], windLimits = []) {
    return { en, zh, weights: { temperature, humidity, rain, wind, aqhi, warning }, windLimits };
  }

  function today(time = new Date()) {
    const parts = Object.fromEntries(dateFormat.formatToParts(time).map(({ type, value }) => [type, value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  function dateAfter(date, by) {
    const value = new Date(date + 'T00:00:00Z');
    value.setUTCDate(value.getUTCDate() + by);
    return value.toISOString().slice(0, 10);
  }

  function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const time = new Date(value + 'T00:00:00Z');
    return Number.isFinite(time.getTime()) && time.toISOString().slice(0, 10) === value;
  }

  function observationDate(time) {
    if (typeof time !== 'string') return null;
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(time)) {
      const instant = new Date(time);
      return Number.isFinite(instant.getTime()) ? today(instant) : null;
    }
    const date = time.slice(0, 10);
    return isDate(date) ? date : null;
  }

  function validNumber(value, min, max) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= min && number <= max ? number : null;
  }

  function airValue(value) {
    return validNumber(String(value).trim() === '10+' ? 11 : value, 1, 11);
  }

  function rainCategory(value) {
    const candidate = typeof value === 'string' ? value.trim().toLowerCase().replace(/[-\s]+/g, ' ') : '';
    return rainPoints.has(candidate) ? candidate : (chineseRain.get(candidate) ?? null);
  }

  function parseWind(text) {
    const english = text.matchAll(/force\s+(\d+)(?:\s+to\s+(\d+))?/gi);
    const chinese = text.matchAll(/(\d+)\s*(?:[至到–-]\s*(\d+)\s*)?級/g);
    const forces = [...english, ...chinese]
      .flatMap(match => [match[1], match[2]])
      .filter(value => value !== undefined)
      .map(Number);
    return forces.length ? validNumber(Math.max(...forces), 0, 12) : null;
  }

  function parseWeather(payload) {
    const byDate = new Map();
    const firstDate = today();
    const forecasts = payload?.weatherForecast;
    if (!Array.isArray(forecasts)) throw new Error('Missing forecast records');
    for (const item of forecasts) {
      if (!/^\d{8}$/.test(item?.forecastDate)) continue;
      const date = item.forecastDate.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
      if (!isDate(date) || date < firstDate) continue;
      const windText = typeof item.forecastWind === 'string' ? item.forecastWind : '';
      const day = {
        date,
        tmax: validNumber(item.forecastMaxtemp?.value, -10, 50),
        tmin: validNumber(item.forecastMintemp?.value, -10, 50),
        humidity: validNumber(item.forecastMaxrh?.value, 0, 100),
        rain: rainCategory(item.PSR),
        wind: parseWind(windText),
        windText,
        weatherText: typeof item.forecastWeather === 'string' ? item.forecastWeather : '',
        icon: validNumber(item.ForecastIcon, 50, 99),
      };
      byDate.set(date, day);
    }
    const days = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    if (!days.length) throw new Error('No current forecast dates');
    return { days, time: typeof payload.updateTime === 'string' ? payload.updateTime : null };
  }

  function parseAir(payload) {
    if (!Array.isArray(payload)) throw new Error('Missing AQHI observations');
    const latest = new Map();
    for (const row of payload) {
      if (typeof row?.station !== 'string' || !row.station.trim()) continue;
      const station = row.station.trim();
      const time = row.publish_date;
      const date = observationDate(time);
      const value = airValue(row.aqhi);
      if (!date || value === null) continue;
      const key = station + '|' + date;
      if (!latest.has(key) || time >= latest.get(key).time) latest.set(key, { station, value, time, date });
    }
    const aqhi = [...latest.values()].sort((a, b) => b.time.localeCompare(a.time));
    if (!aqhi.length) throw new Error('No valid AQHI observations');
    return { aqhi, time: aqhi[0].time };
  }

  function parseWarnings(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('Missing warning summary');
    }
    const warnings = [];
    for (const [key, item] of Object.entries(payload)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error('Invalid warning record');
      }
      if (item.actionCode === 'CANCEL') continue;
      const code = String(item.code || key).toUpperCase();
      warnings.push({ code, name: String(item.name || code), time: item.updateTime || null });
    }
    return { warnings };
  }

  function score(day, activityId, { heat = 1, air = 1, mode = 'balanced' } = {},
    { aqhi = null, warnings = [], warningKnown = false } = {}) {
    if (!Object.hasOwn(activities, activityId)) throw new RangeError('Unknown activity: ' + activityId);
    const { weights, windLimits } = activities[activityId];
    const heatSetting = validNumber(heat, 1, 3) ?? 1;
    const airSetting = validNumber(air, 1, 3) ?? 1;
    const priority = String(mode).toLowerCase();
    const comfort = priority.startsWith('comfort') ? 1.2 : 1;
    const safety = priority.startsWith('safety') ? 1.25 : 1;
    const tmax = validNumber(day?.tmax, -10, 50);
    const humidity = validNumber(day?.humidity, 0, 100);
    const wind = validNumber(day?.wind, 0, 12);
    const airIndex = airValue(aqhi);
    const rain = rainCategory(day?.rain);
    const codes = new Set(warnings.map(item => String(item?.code || '').toUpperCase()).filter(Boolean));
    const critical = [...codes].some(code => criticalCodes.has(code));
    const unknownWarnings = [...codes].filter(code => !knownCodes.has(code));
    const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
    const penalties = {
      temperature: tmax === null ? null : round(Math.max(0, (tmax - 26) * 2, (16 - tmax) * 2) *
        weights.temperature * (1 + 0.25 * (heatSetting - 1)) * comfort),
      humidity: humidity === null ? null : round(Math.max(0, (humidity - 70) * 0.4) *
        weights.humidity * (1 + 0.15 * (heatSetting - 1)) * comfort),
      rain: rain === null ? null : round(rainPoints.get(rain) * weights.rain * safety),
      wind: wind === null ? null : round(Math.max(0, (wind - 3) * 3) * weights.wind * safety),
      aqhi: airIndex === null ? null : round(Math.max(0, (airIndex - 3) * 3) * weights.aqhi * (1 + 0.25 * (airSetting - 1))),
      warning: codes.size ? round(10 * weights.warning * safety) : (warningKnown ? 0 : null),
    };
    const missing = Object.keys(penalties).filter(key => penalties[key] === null);
    if (unknownWarnings.length && !missing.includes('warning')) missing.push('warning');
    const insufficient = weatherKeys.filter(key => missing.includes(key)).length >= 2;
    const total = Object.values(penalties).reduce((sum, value) => sum + (value ?? 0), 0);
    const raw = Math.max(0, Math.min(100, Math.round((100 - total) * 10) / 10));
    const windLimit = windLimits.findLast(({ from }) => wind !== null && wind >= from);
    const activityCap = windLimit?.cap ?? 100;
    const warningCap = critical ? 39 : 100;
    const base = Math.min(raw, activityCap, warningCap);
    const adjusted = missing.length && !critical ? Math.round(raw * incompleteMultiplier * 10) / 10 : raw;
    const beforeActivityLimit = Math.min(adjusted, warningCap);
    const result = insufficient && !critical ? null : Math.min(beforeActivityLimit, activityCap);
    const activityLimit = result !== null && beforeActivityLimit > activityCap ? { metric:'wind', cap:activityCap } : null;
    const main = critical ? 'warning' : activityLimit ? activityLimit.metric : (Object.entries(penalties)
      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
      .find(([, value]) => value > 0)?.[0] ?? null);
    return { score: result, base, level: classify(result), main, penalties, missing, critical, unknownWarnings, activityLimit };
  }

  function classify(value) {
    if (value === null) return 'unavailable';
    if (value >= 80) return 'high';
    if (value >= 60) return 'caution';
    if (value >= 40) return 'low';
    return 'avoid';
  }

  function stationValue(data, date, locationId) {
    const location = locations.find(item => item.id === locationId || item.station === locationId);
    if (!location) return null;
    return data.aqhi.find(row => row.station === location.station &&
      (row.date ?? observationDate(row.time)) === date)?.value ?? null;
  }

  function forDate(data, date, locationId) {
    const warningKnown = date === (data.observedDate || today()) && data.state.warnings !== 'unavailable';
    return {
      aqhi: stationValue(data, date, locationId),
      warnings: warningKnown ? data.warnings : [],
      warningKnown,
    };
  }

  function demoSources() {
    const firstDate = today();
    // Archived forecast conditions and station values adapted into one fictional timeline.
    const snapshots = [
      [25, 18, 70, 'low', 4, 81, 'Fine and dry. Slightly cooler in the morning.', 'Northeast force 4.'],
      [27, 22, 80, 'low', 2, 51, 'Mainly fine. Dry during the day.', 'Light easterly winds, force 2.'],
      [27, 23, 90, 'low', 4, 53, 'Sunny periods. One or two showers at night.', 'East force 4.'],
      [27, 24, 95, 'medium', 4, 62, 'Mainly cloudy with a few showers.', 'East force 4.'],
      [28, 24, 90, 'low', 4, 52, 'Cloudy at first. Sunny intervals during the day.', 'East force 3 to 4.'],
      [29, 25, 95, 'low', 3, 54, 'Mainly cloudy with a few light rain patches.', 'East to southeast force 3.'],
      [27, 23, 90, 'low', 5, 52, 'Cloudy at first. Sunny intervals during the day.', 'Light winds force 2 at first, becoming northeast force 4 to 5 later.'],
      [26, 22, 85, 'low', 5, 52, 'Sunny intervals.', 'North to northeast force 4, force 5 offshore.'],
      [23, 16, 60, 'low', 8, 92, 'Cool in the morning. Fine and very dry during the day.', 'North to northeast force 4 to 5, up to force 8 on high ground.'],
    ];
    const days = snapshots.map(([tmax, tmin, humidity, rain, wind, icon, weatherText, windText], index) => ({
      date: dateAfter(firstDate, index), tmax, tmin, humidity, rain, wind, icon, weatherText, windText,
    }));
    const aqhi = locations.map(({ station }, index) => ({
      station, value: [3, 4, 3, 3, 4, 4][index], time: firstDate + 'T10:00:00+08:00', date: firstDate,
    }));
    return {
      days, aqhi, warnings: [], currentWarnings: [], liveWarningsKnown: false,
      state: { weather: 'demo', air: 'demo', warnings: 'demo' },
      times: { weather: null, air: null }, errors: [], demo: true, observedDate: firstDate,
    };
  }

  async function request(url, timeout = 9000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: 'omit', cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadSources({ demo = false, lang = 'en' } = {}) {
    // Prefer the local Python Flask backend when served over http(s)
    if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
      try {
        const query = new URLSearchParams({ lang, demo: demo ? '1' : '0' });
        const payload = await request('/api/sources?' + query.toString(), 12000);
        if (payload && Array.isArray(payload.days) && payload.days.length) {
          return payload;
        }
      } catch (_err) {
        // Fall back to direct browser fetch or offline demo if Flask is not running
      }
    }
    if (demo) return demoSources();
    const hkoLanguage = lang === 'zh' || lang === 'tc' ? 'tc' : 'en';
    const [weather, air, warnings] = await Promise.allSettled([
      request(endpoints.weather + '&lang=' + hkoLanguage).then(parseWeather),
      request(endpoints.air).then(parseAir),
      request(endpoints.warnings + '&lang=' + hkoLanguage).then(parseWarnings),
    ]);
    const sources = { weather, air, warnings };
    const errors = Object.keys(sources).filter(key => sources[key].status === 'rejected');
    const currentWarnings = warnings.value?.warnings ?? [];
    const liveWarningsKnown = warnings.status === 'fulfilled';
    if (weather.status === 'rejected') {
      return { ...demoSources(), errors, currentWarnings, liveWarningsKnown };
    }
    return {
      days: weather.value.days,
      aqhi: air.value?.aqhi ?? [],
      warnings: currentWarnings,
      currentWarnings,
      liveWarningsKnown,
      state: {
        weather: 'live',
        air: air.status === 'fulfilled' ? 'live' : 'unavailable',
        warnings: liveWarningsKnown ? 'live' : 'unavailable',
      },
      times: { weather: weather.value.time, air: air.value?.time ?? null },
      errors, demo: false, observedDate: today(),
    };
  }

  function csvRows(csvText) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    let closedQuote = false;
    for (let index = 0; index < csvText.length; index += 1) {
      const character = csvText[index];
      if (character === '"') {
        if (quoted && csvText[index + 1] === '"') {
          field += character;
          index += 1;
        } else if (quoted) {
          quoted = false;
          closedQuote = true;
        } else if (!field && !closedQuote) {
          quoted = true;
        } else {
          throw new Error('Unexpected quotation mark in the CSV file.');
        }
      } else if (!quoted && character === ',') {
        row.push(field);
        field = '';
        closedQuote = false;
      } else if (!quoted && (character === '\r' || character === '\n')) {
        if (character === '\r' && csvText[index + 1] === '\n') index += 1;
        row.push(field);
        if (row.some(cell => cell.trim())) rows.push(row);
        row = [];
        field = '';
        closedQuote = false;
      } else if (closedQuote) {
        throw new Error('Unexpected text after a quoted CSV field.');
      } else {
        field += character;
      }
    }
    if (quoted) throw new Error('A quoted CSV field is missing its closing quotation mark.');
    row.push(field);
    if (row.some(cell => cell.trim())) rows.push(row);
    return rows;
  }

  function readHistory(csvText) {
    const [headers = [], ...records] = csvRows(String(csvText).replace(/^\uFEFF/, ''));
    const columns = ['date', 'location', 'max_temp', 'humidity', 'rain_level', 'wind_force', 'aqhi'];
    const columnIndex = new Map(headers.map((name, i) => [name.trim().toLowerCase(), i]));
    const missing = columns.filter(column => !columnIndex.has(column));
    if (missing.length) throw new Error('Missing columns: ' + missing.join(', '));
    const now = today();
    const byLocationAndDate = new Map();
    let skipped = 0;
    for (const record of records) {
      const value = column => (record[columnIndex.get(column)] ?? '').trim();
      const date = value('date');
      const location = value('location');
      if (!isDate(date) || date >= now || !location || record.length !== headers.length) {
        skipped += 1;
        continue;
      }
      const key = date + '|' + location;
      if (byLocationAndDate.has(key)) skipped += 1;
      byLocationAndDate.set(key, {
        date, location,
        tmax: validNumber(value('max_temp'), -10, 50),
        humidity: validNumber(value('humidity'), 0, 100),
        rain: rainCategory(value('rain_level')),
        wind: validNumber(value('wind_force'), 0, 12),
        aqhi: airValue(value('aqhi')),
      });
    }
    return { rows: [...byLocationAndDate.values()], skipped };
  }

  const api = { activities, locations, loadSources, demoSources, score, today, stationValue, forDate, readHistory, incompleteMultiplier };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SkyModel = api;
})(typeof window === 'undefined' ? null : window);
