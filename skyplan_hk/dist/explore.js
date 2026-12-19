(function () {
  'use strict';

  const historyState = {name: '', rows: [], skipped: 0, error: '', busy: false, activity: '', metric: 'rate'};
  const mounted = new WeakMap();
  const factorLabels = {
    temperature: ['氣溫', 'Temperature'], humidity: ['濕度', 'Humidity'],
    rain: ['降雨', 'Rain'], wind: ['風力', 'Wind'],
    aqhi: ['空氣質素', 'Air quality'], warning: ['天氣警告', 'Warnings']
  };
  const levelLabels = {
    high: ['非常適合', 'Highly suitable'], caution: ['適合，留意變化', 'Suitable with caution'],
    low: ['暫不推薦', 'Not recommended'], avoid: ['避免戶外活動', 'Avoid outdoor activity'],
    unavailable: ['資料不足', 'Insufficient data']
  };
  const format = new Map();

  function words(ctx, zh, en) {
    return ctx.lang === 'zh' ? zh : en;
  }

  function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
  }

  function icon(name, size = 20) {
    return window.SkyIcons?.icon(name, size) ?? '';
  }

  function weather(code, size = 36) {
    return window.SkyIcons?.weather(code, size) ?? '';
  }

  function label(ctx, pair) {
    return pair ? words(ctx, ...pair) : '';
  }

  function title(ctx, name) {
    const activity = window.SkyModel.activities[name];
    return activity ? words(ctx, activity.zh, activity.en) : name;
  }

  function dateText(ctx, value, variant = 'full') {
    if (!value) return '—';
    const key = ctx.lang + variant;
    if (!format.has(key)) {
      const locale = words(ctx, 'zh-HK', 'en-HK');
      const options = variant === 'week' ? {weekday: 'short'}
        : variant === 'short' ? {month: 'short', day: 'numeric'}
          : {weekday: 'short', month: 'long', day: 'numeric'};
      format.set(key, new Intl.DateTimeFormat(locale, {...options, timeZone: 'UTC'}));
    }
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(+date) ? format.get(key).format(date) : '—';
  }

  function number(value) {
    return Number.isFinite(value) ? value.toFixed(1).replace(/\.0$/, '') : '—';
  }

  function aqhiNumber(value) {
    return value === 11 ? '10+' : number(value);
  }

  function cap(value) {
    return Math.max(0, Math.min(100, Number(value) || 0));
  }

  function heading(iconName, titleText, description) {
    return `<header class="exp-heading"><span class="exp-heading-icon">${icon(iconName, 26)}</span><div><h1>${titleText}</h1><p>${description}</p></div></header>`;
  }

  function panelTitle(titleText, description = '') {
    return `<header class="exp-panel-title"><h2>${titleText}</h2>${description ? `<p>${description}</p>` : ''}</header>`;
  }

  function empty(symbol, message, detail = '') {
    return `<div class="exp-empty"><span class="exp-empty-icon">${icon(symbol, 25)}</span><div><strong>${message}</strong>${detail ? `<p>${detail}</p>` : ''}</div></div>`;
  }

  function levelPill(ctx, level) {
    return `<span class="exp-level exp-level-${safe(level)}">${label(ctx, levelLabels[level] || levelLabels.unavailable)}</span>`;
  }

  function risk(ctx, result) {
    const name = result?.main;
    if (result?.critical) return words(ctx, '重大天氣警告', 'Severe weather warning');
    return name in factorLabels ? label(ctx, factorLabels[name]) : words(ctx, '無明顯扣分項', 'No recorded penalty');
  }

  function weatherOnly(ctx, day) {
    const result = window.SkyModel.score(day, ctx.activity, ctx.prefs);
    const hasAllWeather = ['temperature', 'humidity', 'rain', 'wind'].every(key => Number.isFinite(result.penalties[key]));
    return hasAllWeather ? number(result.base) : '—';
  }

  function comparison(ctx) {
    const comparePlaces = ctx.comparePane === 'places';
    const activity = safe(title(ctx, ctx.activity));
    return `<div class="exp-shell exp-compare">
      ${heading('chart', words(ctx, '比較行程', 'Compare plans'),
        words(ctx, `找出適合${activity}的日子，也看看有哪些地區可用資料。`, `Compare ${activity.toLowerCase()} conditions across forecast dates and available stations.`))}
      <div class="exp-tabs" role="group" aria-label="${words(ctx, '比較方式', 'Comparison view')}">
        ${['dates', 'places'].map((pane, index) => `<button type="button" data-exp="pane" data-value="${pane}" aria-pressed="${comparePlaces === Boolean(index)}">${icon(index ? 'map' : 'calendar', 19)}${index ? words(ctx, '比較地區', 'Places') : words(ctx, '比較日期', 'Dates')}</button>`).join('')}
      </div>
      ${comparePlaces ? places(ctx) : dates(ctx)}
    </div>`;
  }

  function dates(ctx) {
    const ranked = ctx.ranked || [];
    const chronology = [...ranked].sort((a, b) => a.day.date.localeCompare(b.day.date));
    const scoreRank = ranked.filter(item => Number.isFinite(item.result?.score));
    if (!chronology.length) return empty('calendar', words(ctx, '目前沒有可比較的日期', 'No forecast dates to compare'), words(ctx, '有預報資料後，這裡會顯示日期比較。', 'Forecast dates will appear here when data is available.'));

    const first = scoreRank[0];
    const tied = first ? scoreRank.filter(item => item.result.score === first.result.score).length : 0;
    const lead = first ? `<div class="exp-spotlight">
      ${weather(first.day.icon, 67)}
      <div><span>${tied > 1 ? words(ctx, '多日並列最高分', 'Multiple dates share the top score') : words(ctx, '目前評分最高', 'Highest available score')}</span>
      <strong>${dateText(ctx, first.day.date)}</strong><p>${tied > 1 ? words(ctx, '比較天氣條件，了解同分日期的差異。', 'Compare the weather details across dates with the same score.') : risk(ctx, first.result)}</p></div>
      <b>${number(first.result.score)}<small> / 100</small></b>
    </div>` : '';

    return `${lead}
      <section class="exp-panel">
        ${panelTitle(words(ctx, '預報趨勢', 'Forecast at a glance'), words(ctx, '點選日期，查看當天的完整評分與扣分原因。', 'Select a date for its complete score breakdown.'))}
        <div class="exp-trend" aria-label="${words(ctx, '每日預報分數', 'Daily forecast scores')}" style="--exp-days:${chronology.length}">
          ${chronology.map(({day, result}) => `<button class="exp-day" type="button" data-exp="date" data-value="${safe(day.date)}" ${day.date === ctx.date ? 'aria-current="date"' : ''} aria-label="${dateText(ctx, day.date)} · ${number(result?.score)}">
            <span>${dateText(ctx, day.date, 'week')}</span><strong>${dateText(ctx, day.date, 'short')}</strong>
            ${weather(day.icon, 36)}<span class="exp-mini-chart" aria-hidden="true"><i style="height:${cap(result?.score)}%"></i></span><b>${number(result?.score)}</b>
          </button>`).join('')}
        </div>
      </section>
      <section class="exp-panel">
        ${panelTitle(words(ctx, '日期評分', 'Date rankings'), words(ctx, '依適宜度排序。相同分數會並列，較早日期顯示在前。資料不足的日子會標示。', 'Ordered by suitability. Earlier days appear first when scores tie. Missing scores are labeled.'))}
        <div class="exp-ranking">${ranked.map(({day, result}) => `<button type="button" class="exp-ranking-row" data-exp="date" data-value="${safe(day.date)}">
          <span class="exp-row-weather">${weather(day.icon, 36)}</span><span class="exp-row-date"><strong>${dateText(ctx, day.date)}</strong><small>${Number.isFinite(day.tmin) && Number.isFinite(day.tmax) ? `${day.tmin}–${day.tmax}°C` : '—'} · ${risk(ctx, result)}</small></span>
          <span class="exp-weather-only"><small>${words(ctx, '純天氣分', 'Weather only')}</small><b>${weatherOnly(ctx, day)}</b></span>
          ${levelPill(ctx, result?.level)}<span class="exp-row-score">${number(result?.score)}<small> / 100</small></span>
        </button>`).join('')}</div>
        <p class="exp-note">${icon('info', 17)}<span>${words(ctx, '純天氣分使用氣溫、濕度、雨和風，亦套用活動的風力上限。綜合適宜度會納入可用的空氣質素和警告資料，並在資料缺項時折算。', 'Weather-only scores use temperature, humidity, rain and wind, including any activity wind limit. Suitability also uses available air-quality and warning data and is adjusted for missing inputs.')}</span></p>
      </section>`;
  }

  function places(ctx) {
    const model = window.SkyModel;
    const options = (ctx.data?.days || []).map(day => `<option value="${safe(day.date)}" ${day.date === ctx.date ? 'selected' : ''}>${dateText(ctx, day.date)}</option>`).join('');
    const liveReadings = ctx.data?.state?.air === 'live' ? latestStationReadings(ctx.data.aqhi) : new Map();
    const listing = model.locations.map(location => {
      const reading = ctx.date ? model.stationValue(ctx.data, ctx.date, location.id) : null;
      const aqhi = reading && typeof reading === 'object' ? reading.value : reading;
      const rating = Number.isFinite(aqhi) ? ctx.locationScore(location.id) : null;
      return {location, aqhi, result: rating?.result || rating, latest: Number.isFinite(aqhi) ? null : liveReadings.get(location.station)};
    });
    const complete = listing.filter(item => Number.isFinite(item.result?.score)).sort((a, b) => b.result.score - a.result.score);
    const incomplete = listing.filter(item => !Number.isFinite(item.result?.score));
    return `<section class="exp-panel">
      <div class="exp-place-head">${panelTitle(words(ctx, '監測站與地區', 'Monitoring stations'), words(ctx, '香港各區共用同一份九天天氣預報。地區比較來自所選日期的站點觀測。', 'All districts share the nine-day weather forecast. Place comparisons use observations for the selected date.'))}
        ${options ? `<label class="exp-select"><span>${words(ctx, '預報日期', 'Forecast date')}</span><select data-exp="place-date">${options}</select></label>` : ''}
      </div>
      ${complete.length ? '' : empty('aqhi', words(ctx, '此日期沒有可用的地區排名', 'No place ranking for this date'), words(ctx, '下方列出對應的監測站。當日站點 AQHI 可用時才會顯示地區評分。', 'Mapped stations are listed below. Place scores appear when same-day station AQHI is available.'))}
      <div class="exp-places">${[...complete, ...incomplete].map(({location, aqhi, result, latest}) => {
        const locationName = safe(words(ctx, location.zh, location.en));
        return `<article class="exp-place${location.id === ctx.location ? ' is-current' : ''}">
        <span class="exp-place-icon">${icon('locate', 22)}</span><h3>${locationName}</h3>
        <p>${words(ctx, '對應監測站', 'Mapped station')} · ${safe(words(ctx, location.zh, location.station))}</p>
        <div class="exp-place-data"><span>${words(ctx, '所選日 AQHI', 'Selected-date AQHI')} <b>${aqhiNumber(aqhi)}</b></span><span>${words(ctx, '適宜度', 'Suitability')} <b>${number(result?.score)}</b></span></div>
        ${result ? levelPill(ctx, result.level) : `<span class="exp-place-missing">${Number.isFinite(aqhi) ? words(ctx, '天氣資料不足', 'Insufficient weather data') : words(ctx, '沒有同日觀測', 'No same-day reading')}</span>`}
        ${latest ? `<div class="exp-station-latest"><span>${words(ctx, '站點最新觀測', 'Latest station observation')}</span><b>AQHI ${aqhiNumber(latest.value)}</b><time datetime="${latest.instant.toISOString()}">${stationTime(ctx, latest.instant)}</time></div>` : ''}
        <button class="exp-place-button" type="button" data-exp="location" data-value="${safe(location.id)}" aria-label="${words(ctx, `規劃${locationName}的行程`, `Plan for ${locationName}`)}">${words(ctx, '規劃此地行程', 'Plan for this place')}</button>
      </article>`;
      }).join('')}</div>
      ${listing.some(item => item.latest) ? `<p class="exp-note">${icon('info', 17)}<span>${words(ctx, '站點最新觀測只供參考，未計入所選日的適宜度。', 'Latest observations are shown for reference and excluded from the selected date’s suitability score.')}</span></p>` : ''}
      <p class="exp-note">${icon('info', 17)}<span>${words(ctx, '站點數值代表監測位置，沿途空氣質素可能不同。', 'A station observation represents its monitoring site. Conditions along your route may differ.')}</span></p>
    </section>`;
  }

  function latestStationReadings(readings) {
    const latest = new Map();
    for (const reading of readings || []) {
      if (!Number.isFinite(reading.value) || !reading.time) continue;
      const time = reading.time.trim().replace(' ', 'T');
      const localizedTime = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(time) ? time : time + '+08:00';
      const instant = new Date(localizedTime);
      if (!Number.isFinite(+instant)) continue;
      const previous = latest.get(reading.station);
      if (!previous || instant > previous.instant) latest.set(reading.station, {value: reading.value, instant});
    }
    return latest;
  }

  function stationTime(ctx, instant) {
    const key = ctx.lang + 'station-time';
    if (!format.has(key)) {
      format.set(key, new Intl.DateTimeFormat(words(ctx, 'zh-HK', 'en-GB'), {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Hong_Kong'
      }));
    }
    return safe(format.get(key).format(instant)) + ' HKT';
  }

  function chartRows(items, display, color = '', scale = 0) {
    const maximum = scale || Math.max(...items.map(item => item.value), 1);
    return `<div class="exp-bars${color ? ' ' + color : ''}" role="list">${items.map(item => `<div class="exp-bar-row" role="listitem">
      <span title="${safe(item.name)}">${safe(item.name)}</span><div aria-hidden="true"><i style="width:${cap(item.value / maximum * 100)}%"></i></div><b>${safe(display(item.value))}</b>
    </div>`).join('')}</div>`;
  }

  function group(rows, key) {
    const groups = new Map();
    rows.forEach(item => {
      const name = key(item);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(item);
    });
    return [...groups];
  }

  function historical(ctx) {
    const ids = Object.keys(window.SkyModel.activities);
    const activity = historyState.activity || (ids.includes(ctx.activity) ? ctx.activity : ids[0]);
    const uploadCopy = historyState.busy ? words(ctx, '正在讀取檔案…', 'Reading file…') : words(ctx, '選擇 CSV 檔案', 'Choose a CSV file');
    const scoreHistory = id => historyState.rows.map(row => ({
      row, result: window.SkyModel.score(row, id, {}, {aqhi: row.aqhi})
    })).filter(item => Number.isFinite(item.result.score));
    const results = historyState.rows.length ? scoreHistory(activity) : [];
    const mean = items => items.length ? items.reduce((sum, item) => sum + item.result.score, 0) / items.length : 0;
    const rate = items => items.length ? 100 * items.filter(item => item.result.score >= 60).length / items.length : 0;
    const metric = historyState.metric;
    const months = group(results, ({row}) => row.date.slice(0, 7)).sort(([a], [b]) => a.localeCompare(b)).map(([name, items]) => ({name, value: metric === 'score' ? mean(items) : rate(items)}));
    const levels = group(results, ({result}) => result.level).map(([name, items]) => ({name: label(ctx, levelLabels[name]), value: items.length}));
    const risks = group(results, ({result}) => risk(ctx, result)).map(([name, items]) => ({name, value: items.length})).sort((a, b) => b.value - a.value);
    const scores = group(results, ({result}) => Math.min(90, Math.floor(result.score / 10) * 10)).sort(([a], [b]) => a - b)
      .map(([start, items]) => ({name: `${start}–${start === 90 ? 100 : start + 9}`, value: items.length}));
    const locationGroups = group(results, ({row}) => row.location).map(([name, items]) => ({name, value: mean(items)})).sort((a, b) => b.value - a.value);
    const activities = results.length ? ids.map(id => ({name: title(ctx, id), value: mean(scoreHistory(id))})) : [];
    return `<div class="exp-shell">
      ${heading('chart', words(ctx, '歷史分析', 'Historical analysis'), words(ctx, '用你掌握的天氣和空氣質素紀錄，看不同月份和活動的條件。', 'Explore trends across the weather and air-quality records you supply.'))}
      <section class="exp-panel">
        <div class="exp-history-controls">
          <label class="exp-upload">${icon('upload', 22)}<span>${uploadCopy}</span><input type="file" accept=".csv,text/csv" data-exp="history-file" aria-label="${uploadCopy}" ${historyState.busy ? 'disabled' : ''}></label>
          <label class="exp-select"><span>${words(ctx, '分析活動', 'Activity')}</span><select data-exp="history-activity">${ids.map(id => `<option value="${safe(id)}" ${id === activity ? 'selected' : ''}>${safe(title(ctx, id))}</option>`).join('')}</select></label>
        </div>
        <p class="exp-note">${icon('info', 17)}<span>${words(ctx, '檔案在你的瀏覽器內分析。每行代表一個已過去的日期及地區，請使用有來源的實際紀錄。', 'Your browser processes the file locally. Use sourced observations, with one row per past date and place.')}</span></p>
        <details class="exp-details"><summary>${words(ctx, 'CSV 欄位與格式', 'Required CSV columns and format')}</summary>
          <code>date,location,max_temp,humidity,rain_level,wind_force,aqhi</code>
          <p>${words(ctx, '日期為 YYYY-MM-DD，氣溫為 °C，濕度為百分比，風力用蒲福風級 0–12，AQHI 支援 10+。降雨欄填 Low、Medium Low、Medium、Medium High 或 High。', 'Use YYYY-MM-DD, temperature in °C, humidity in percent, and wind on the Beaufort 0–12 scale. AQHI accepts 10+. Rain categories are Low, Medium Low, Medium, Medium High and High.')}</p>
        </details>
        <div class="exp-upload-result" aria-live="polite">${historyState.error
          ? empty('warning', words(ctx, '無法分析這個檔案', 'This file could not be analyzed'), safe(historyState.error))
          : historyState.name ? `<div class="exp-file">${icon('check', 19)}<span><strong>${safe(historyState.name)}</strong> · ${historyState.rows.length} ${words(ctx, '筆可用紀錄', 'usable records')}${historyState.skipped ? ` · ${historyState.skipped} ${words(ctx, '筆略過', 'skipped')}` : ''}</span><button type="button" data-exp="reset">${words(ctx, '移除檔案', 'Remove file')}</button></div>`
            : ''}</div>
      </section>
      ${results.length ? `<div class="exp-history-stat">
        <div><span>${words(ctx, '已評分紀錄', 'Scored records')}</span><b>${results.length}</b></div><div><span>${words(ctx, '適宜度平均', 'Mean suitability')}</span><b>${number(mean(results))}</b></div><div><span>${words(ctx, '達 60 分比例', 'Scoring 60 or higher')}</span><b>${number(rate(results))}%</b></div>
      </div>
      <section class="exp-panel exp-history-main">
        <div class="exp-place-head">${panelTitle(words(ctx, '月度變化', 'Monthly trend'), words(ctx, '只統計成功評分的上傳紀錄。', 'Calculated from scored uploaded records.'))}
        <label class="exp-select"><span>${words(ctx, '顯示指標', 'Chart metric')}</span><select data-exp="metric"><option value="rate" ${metric === 'rate' ? 'selected' : ''}>${words(ctx, '達 60 分比例', 'Scoring 60 or higher')}</option><option value="score" ${metric === 'score' ? 'selected' : ''}>${words(ctx, '平均分', 'Mean score')}</option></select></label></div>
        ${chartRows(months, value => number(value) + (metric === 'rate' ? '%' : ''), '', 100)}
      </section>
      <div class="exp-history-grid">${[
        [words(ctx, '建議等級', 'Suitability levels'), levels, 'mint'], [words(ctx, '主要風險', 'Leading risks'), risks, 'purple'],
        [words(ctx, '分數分布', 'Score distribution'), scores, 'mint'], [words(ctx, '活動平均分', 'Mean by activity'), activities, '', 100],
        [words(ctx, '地區平均分', 'Mean by place'), locationGroups, '', 100]
      ].map(([name, items, color, scale]) => `<section class="exp-panel">${panelTitle(name)}${chartRows(items, number, color, scale)}</section>`).join('')}</div>
      <p class="exp-note">${icon('info', 17)}<span>${words(ctx, '歷史警告狀態未知，因此套用資料缺項折算。分析使用上傳檔案的紀錄，來源由你確認。', 'Historical warning status is unknown, so the missing-data adjustment applies. Scores use the records supplied in your file.')}</span></p>`
      : empty('book', words(ctx, historyState.name ? '這份檔案沒有可評分紀錄' : '上傳後即可查看分析', historyState.name ? 'No records can be scored' : 'Upload a file to see your analysis'),
        words(ctx, '圖表會顯示適宜率、分數分布、主要風險，以及活動和地區比較。', 'Charts report suitability rates, score distribution, leading risks, and comparisons by activity and place.'))}
    </div>`;
  }

  function methodology(ctx) {
    const rows = [
      ['temperature', '以每日最高溫度計算，低於 16°C 或高於 26°C 的部分每度扣 2 分。', 'The daily maximum costs 2 points per degree below 16°C or above 26°C.'],
      ['humidity', '每日最高相對濕度超過 70%，每增加一個百分點扣 0.4 分。', 'Daily maximum relative humidity costs 0.4 points per percentage point above 70%.'],
      ['rain', '以顯著降雨概率分類扣 0、5、10、18 或 25 分。', 'Significant-rain probability categories incur 0, 5, 10, 18 or 25 points.'],
      ['wind', '取預報文字提及的最高蒲福風級，超過 3 級後每級扣 3 分。', 'Uses the strongest Beaufort force mentioned in the forecast, costing 3 points per force above 3.'],
      ['aqhi', '只使用同一日期的站點觀測，超過 3 後每級扣 3 分。', 'Uses same-date station observations and costs 3 points per level above 3.'],
      ['warning', '生效的警告扣 10 分。黑色暴雨或八號及以上熱帶氣旋信號使分數最高為 39。', 'Active warnings cost 10 points. Black rain or a No. 8 or higher tropical cyclone signal caps the score at 39.']
    ];
    const weights = Object.entries(window.SkyModel.activities);
    const windLimits = window.SkyModel.activities.badminton.windLimits;
    const missingMultiplier = window.SkyModel.incompleteMultiplier;
    return `<div class="exp-shell">
      ${heading('book', words(ctx, '評分方法', 'How scores work'), words(ctx, '每一分都能追溯到天氣、活動特性和你的偏好。', 'Trace each deduction to conditions, your activity, and your preferences.'))}
      <section class="exp-panel exp-formula">
        ${panelTitle(words(ctx, '從 100 分開始', 'Start with 100'), words(ctx, '每項基礎扣分會按活動和偏好乘上權重，總扣分從 100 分扣減。', 'Each base penalty is weighted by activity and preferences, then the total is subtracted from 100.'))}
        <div class="exp-scale">${[['high', '80–100'], ['caution', '60–79.9'], ['low', '40–59.9'], ['avoid', '0–39.9']].map(([level, range]) => `<div class="exp-scale-stop exp-scale-${level}"><b>${range}</b>${levelPill(ctx, level)}</div>`).join('')}</div>
        <p class="exp-note">${icon('info', 17)}<span>${words(ctx, `有資料缺項時，先將按現有資料計算的分數乘以 ${missingMultiplier}，再套用活動上限。氣溫、濕度、降雨或風力缺少兩項或以上時通常不出分。重大的現行警告採用獨立上限。`, `When inputs are missing, the available-factor score is multiplied by ${missingMultiplier} before activity limits apply. Two or more missing core weather inputs normally suppress the score. Active severe warnings use a separate cap.`)}</span></p>
      </section>
      <div class="exp-method-grid">${rows.map(([key, zh, en]) => `<article class="exp-panel exp-factor-info"><div class="exp-factor-image">${window.SkyIcons?.metric(key) || icon(key)}</div><h2>${label(ctx, factorLabels[key])}</h2><p>${words(ctx, zh, en)}</p></article>`).join('')}</div>
      <section class="exp-panel">
        ${panelTitle(words(ctx, '戶外羽毛球風力上限', 'Outdoor badminton wind limits'), words(ctx, '風容易改變羽毛球的飛行路線，即使天晴，較強的風也會限制適宜度。下列門檻是行程規劃規則。', 'Wind easily changes a shuttlecock’s flight, even on a clear day. These limits are planning rules.'))}
        <div class="exp-scale"><div class="exp-scale-stop exp-scale-high"><b>${words(ctx, `風力 0–${windLimits[0].from - 1} 級`, `Force 0–${windLimits[0].from - 1}`)}</b>${words(ctx, '按一般規則計分', 'Standard scoring')}</div>${windLimits.map(({from,cap}, index) => {
          const next = windLimits[index + 1]?.from;
          const range = next === undefined ? from + '+' : next - from === 1 ? String(from) : from + '–' + (next - 1);
          return `<div class="exp-scale-stop exp-scale-${cap < 40 ? 'avoid' : 'low'}"><b>${words(ctx, `風力 ${range} 級`, `Force ${range}`)}</b>${words(ctx, `最高 ${cap} 分`, `Maximum ${cap} points`)}</div>`;
        }).join('')}</div>
      </section>
      <section class="exp-panel">
        ${panelTitle(words(ctx, '活動權重', 'Activity weights'), words(ctx, '熱敏感度影響氣溫和濕度，空氣敏感度影響 AQHI。舒適優先將氣溫和濕度扣分乘以 1.2，安全優先將雨、風和警告扣分乘以 1.25。', 'Heat sensitivity affects temperature and humidity, while air sensitivity affects AQHI. Comfort priority multiplies temperature and humidity penalties by 1.2. Safety priority multiplies rain, wind and warning penalties by 1.25.'))}
        <div class="exp-table-wrap"><table class="exp-table"><thead><tr><th scope="col">${words(ctx, '活動', 'Activity')}</th>${rows.map(([key]) => `<th scope="col">${label(ctx, factorLabels[key])}</th>`).join('')}</tr></thead>
        <tbody>${weights.map(([id, activity]) => `<tr><th scope="row">${safe(title(ctx, id))}</th>${rows.map(([key]) => `<td>${safe(activity.weights?.[key] ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      </section>
      <section class="exp-panel">
        ${panelTitle(words(ctx, '資料與適用範圍', 'Sources and coverage'), words(ctx, '評分用於規劃，也請依照最新官方資料判斷。每日最高溫和濕度可能在不同時間出現，紫外線和能見度未納入模型。', 'Use the score for planning and check the latest official conditions. Daily temperature and humidity maxima can occur at different times. UV and visibility are outside the model.'))}
        <div class="exp-sources"><a href="https://www.hko.gov.hk/en/wxinfo/currwx/fnd.htm" target="_blank" rel="noopener">${icon('cloud-sun', 20)}${words(ctx, '香港天文台九天天氣預報', 'Hong Kong Observatory nine-day forecast')}</a><a href="https://www.aqhi.gov.hk/en.html" target="_blank" rel="noopener">${icon('wind', 20)}${words(ctx, '環境保護署空氣質素健康指數', 'Environmental Protection Department AQHI')}</a></div>
      </section>
    </div>`;
  }

  function render(root, view, ctx) {
    const registration = mounted.get(root);
    if (registration) registration.view = view;
    root.innerHTML = view === 'history' ? historical(ctx) : view === 'method' ? methodology(ctx) : comparison(ctx);
  }

  function bind(root, api) {
    if (mounted.has(root)) return;
    const registration = {view: 'compare'};
    mounted.set(root, registration);
    const repaint = () => render(root, registration.view, api.getContext());
    root.addEventListener('click', event => {
      const button = event.target.closest('button[data-exp]');
      if (!button || !root.contains(button)) return;
      if (button.dataset.exp === 'pane') {
        api.setComparePane(button.dataset.value);
        root.querySelector(`[data-exp="pane"][data-value="${button.dataset.value}"]`)?.focus();
      }
      if (button.dataset.exp === 'date') {
        api.selectDate(button.dataset.value);
        api.setView('planner');
      }
      if (button.dataset.exp === 'location') {
        api.selectLocation(button.dataset.value);
        api.setView('planner');
      }
      if (button.dataset.exp === 'reset') {
        Object.assign(historyState, {name: '', rows: [], skipped: 0, error: ''});
        repaint();
        root.querySelector('[data-exp="history-file"]')?.focus();
      }
    });
    root.addEventListener('change', async event => {
      const input = event.target;
      const action = input.dataset.exp;
      if (action === 'place-date') {
        api.selectDate(input.value);
        root.querySelector('[data-exp="place-date"]')?.focus({preventScroll: true});
      }
      if (action === 'history-activity' || action === 'metric') {
        historyState[action === 'metric' ? 'metric' : 'activity'] = input.value;
        repaint();
        root.querySelector(`[data-exp="${action}"]`)?.focus();
      }
      if (action !== 'history-file' || !input.files?.[0]) return;
      const file = input.files[0];
      Object.assign(historyState, {busy: true, name: file.name, rows: [], skipped: 0, error: ''});
      repaint();
      try {
        const result = window.SkyModel.readHistory(await file.text());
        historyState.rows = result.rows;
        historyState.skipped = result.skipped;
      } catch (error) {
        historyState.error = error.message;
      } finally {
        historyState.busy = false;
        if (registration.view === 'history' && !root.hidden) repaint();
      }
    });
  }

  window.SkyExplore = {bind, render};
})();
