(function () {
  'use strict';
  const M = window.SkyModel;
  const { icon, metric, weather } = window.SkyIcons;
  const $ = (id) => document.getElementById(id);
  const metrics = ['temperature', 'humidity', 'rain', 'wind', 'aqhi', 'warning'];
  const initialPrefs = { heat: 1, air: 1, mode: 'balanced' };
  const views = { planner: 'compass', compare: 'chart', history: 'calendar', method: 'book' };
  const metricNames = {
    temperature: ['Temperature', '氣溫'], humidity: ['Humidity', '濕度'], rain: ['Rain chance', '降雨機率'],
    wind: ['Wind', '風力'], aqhi: ['Air quality', '空氣質素'], warning: ['Weather warnings', '天氣警告'],
  };
  const levels = {
    high: ['Highly suitable', '非常適合'], caution: ['Suitable with caution', '適合，需留意'],
    low: ['Not recommended', '不建議'], avoid: ['Avoid outdoor activity', '避免戶外活動'],
    unavailable: ['Insufficient data', '資料不足'],
  };
  const rain = { low: ['Low', '低'], 'medium low': ['Medium low', '中低'],
    medium: ['Medium', '中'], 'medium high': ['Medium high', '中高'], high: ['High', '高'] };
  const demoDescriptions = ['天晴乾燥，早上稍涼。', '大致天晴，日間乾燥。', '部分時間有陽光，晚間有一兩陣驟雨。',
    '大致多雲，有幾陣驟雨。', '初時多雲，日間有陽光。', '大致多雲，局部地區有微雨。',
    '初時多雲，日間部分時間有陽光。', '短暫時間有陽光。', '早上清涼，日間天晴及非常乾燥。'];
  const viewNames = { planner: ['Planner', '規劃'], compare: ['Compare', '比較'], history: ['History', '歷史'], method: ['Method', '評分方法'] };
  const secondaryTitles = {
    compare: [['Compare days', 'and places.'], ['比較日期', '與地點。']],
    history: [['Explore past', 'conditions.'], ['探索過往', '天氣走勢。']],
    method: [['Understand', 'your score.'], ['了解你的', '適宜度評分。']],
  };
  const secondaryDescriptions = {
    compare: ['See how conditions change across forecast dates and monitoring stations.', '查看預報日期的天氣變化，以及各監測站的空氣質素。'],
    history: ['See how past conditions would have scored using your own observations.', '匯入你自己的觀測資料，回顧各活動的適宜度。'],
    method: ['See what changes the score and how missing data affect it.', '查看各項扣分規則，以及資料缺失如何影響評分。'],
  };
  const state = {
    lang: getSaved('language') === 'zh' ? 'zh' : 'en',
    view: readView(), activity: 'hiking', location: 'central', date: null,
    prefs: { ...initialPrefs }, prefsOpen: false, comparePane: 'dates',
    data: M.demoSources(), loading: false, demo: getSaved('source') === 'demo',
  };
  state.date = state.data.days[0].date;
  let sourceRequest = 0;
  let detail = null;
  let returnFocus = null;

  function getSaved(name) {
    try { return localStorage.getItem('skyplan-' + name); } catch { return null; }
  }

  function save(name, value) {
    try { localStorage.setItem('skyplan-' + name, value); } catch { /* The current session still works. */ }
  }

  function readView() {
    const hash = window.location.hash.slice(1);
    return Object.hasOwn(views, hash) ? hash : 'planner';
  }

  const t = (en, zh) => state.lang === 'zh' ? zh : en;
  const langText = (item) => item[state.lang === 'zh' ? 1 : 0];
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
  const number = (val) => val == null ? '—' : new Intl.NumberFormat(state.lang === 'zh' ? 'zh-HK' : 'en-HK', { maximumFractionDigits: 1 }).format(val);

  function dateLabel(date, options) {
    return new Intl.DateTimeFormat(state.lang === 'zh' ? 'zh-HK' : 'en-GB', { ...options, timeZone:'UTC' }).format(new Date(date + 'T00:00:00Z'));
  }

  function timestamp(value) {
    if (!value) return t('Timestamp unavailable', '時間未提供');
    const cleaned = String(value).trim().replace(' ', 'T');
    const instant = new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(cleaned) ? cleaned : cleaned + '+08:00');
    if (Number.isNaN(instant.getTime())) return String(value);
    return new Intl.DateTimeFormat(state.lang === 'zh' ? 'zh-HK' : 'en-GB', {
      month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', timeZone:'Asia/Hong_Kong',
    }).format(instant) + ' HKT';
  }

  function selectedDay() {
    return state.data.days.find((day) => day.date === state.date) ?? state.data.days[0];
  }

  function scoreFor(day, location = state.location) {
    return M.score(day, state.activity, state.prefs, M.forDate(state.data, day.date, location));
  }

  function currentContext() {
    const ranked = state.data.days.map((day) => ({ day, result: scoreFor(day) }))
      .sort((first, second) => (second.result.score ?? -1) - (first.result.score ?? -1)
        || first.day.date.localeCompare(second.day.date));
    return {
      lang: state.lang, data: state.data, activity: state.activity, date: state.date, location: state.location,
      comparePane: state.comparePane, prefs: state.prefs, ranked,
      locationScore: (id) => scoreFor(selectedDay(), id),
    };
  }

  function sourceStatus() {
    if (state.loading) return { label: t('Connecting', '連接中'), cls: 'loading' };
    if (state.data.demo) return { label: t('Demo data', '示範資料'), cls: 'demo' };
    return Object.values(state.data.state).every((entry) => entry === 'live')
      ? { label: t('Live data', '即時資料'), cls: 'live' }
      : { label: t('Partial data', '部分資料'), cls: 'partial' };
  }

  function renderHeader() {
    $('brand-subtitle').textContent = t('HONG KONG OUTDOORS', '香港戶外活動規劃');
    $('navigation').setAttribute('aria-label', t('Main navigation', '主導覽'));
    $('navigation').innerHTML = Object.entries(views).map(([view, symbol]) =>
      `<a href="#${view}" class="nav-item" data-view="${view}" ${state.view === view ? 'aria-current="page"' : ''}>${icon(symbol,15)}${langText(viewNames[view])}</a>`
    ).join('');
    const status = sourceStatus();
    $('source-button').innerHTML = `<span class="source-dot ${status.cls}"></span>${status.label}`;
    $('source-button').setAttribute('aria-label', t('Data sources and status', '資料來源和狀態') + ' · ' + status.label);
    $('locale-button').setAttribute('aria-label', t('Switch to Traditional Chinese', '切換至英文'));
    $('locale-button').innerHTML = icon('globe', 16) + t('繁中', 'EN');
  }

  function renderScore(day, result) {
    const scoreTitle = t('Suitability score', '活動適宜度');
    const setting = M.activities[state.activity][state.lang];
    const color = { high:'#298e7d', caution:'#267ece', low:'#c47436', avoid:'#b34f42', unavailable:'#6c8ca4' }[result.level];
    const main = result.critical ? t('Active severe warning', '嚴重警告生效')
      : result.main ? langText(metricNames[result.main]) : t('No scored concern', '未見可量化的風險');
    const note = result.critical ? t('Follow the current official advice.', '請遵照官方即時指引。')
      : result.activityLimit ? activityLimitText(day, result.activityLimit)
      : result.main ? t('Largest deduction for this activity.', '這項活動的最大扣分因素。')
      : result.missing.length ? t('Some conditions remain unknown.', '部分天氣或空氣資料仍未提供。')
      : t('No factor crossed a scoring threshold.', '各項指標均未觸及扣分門檻。');
    return `<section class="score-card glass" aria-label="${scoreTitle}">
      <div class="score-card-top"><h2>${scoreTitle}</h2><span class="score-context">${dateLabel(day.date,{day:'numeric',month:'short'})} · ${setting}</span></div>
      <div class="score-content">
        <div class="score-ring" ${result.score != null ? `role="meter" aria-label="${scoreTitle}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${result.score}"` : ''} style="--progress:${result.score ?? 0};--gauge-color:${color}">
          <span class="score-value"><strong>${number(result.score)}</strong><small>/ 100</small></span>
        </div>
        <div class="score-copy"><span class="score-state ${result.level}">${langText(levels[result.level])}</span><strong>${esc(main)}</strong><p>${note}</p></div>
      </div>
      <div class="score-card-footer"><span class="quiet">${state.data.demo ? t('Illustrative scenario', '示範情境') : result.missing.length ? t('Partial inputs', '部分資料缺失') : t('All score inputs available', '評分資料齊備')}</span>
      <button class="text-button" type="button" data-action="score">${icon('info', 15)}${t('Score details', '查看扣分')}</button></div>
    </section>`;
  }

  function renderHero(day, result) {
    const planner = state.view === 'planner';
    const [line, accent] = planner ? t(['Find your day', 'to get outside.'], ['趁天晴，', '去戶外。']) : langText(secondaryTitles[state.view]);
    const caption = planner
      ? t('Pick a day and see which outdoor activities suit Hong Kong’s weather and air quality.', '選一天，看看香港當日的天氣和空氣質素最適合哪些戶外活動。')
      : langText(secondaryDescriptions[state.view]);
    $('hero').classList.toggle('compact', !planner);
    $('hero').innerHTML = `<div class="hero-copy">
      <div class="hero-location">${icon('locate', 15)}${t('Hong Kong', '香港')}</div>
      <h1 id="hero-title">${line} <span>${accent}</span></h1>
      <p>${caption}</p>
      ${planner ? `<div class="hero-actions">
        <button type="button" class="primary-button" data-action="start">${icon('compass', 18)}${t('Plan an outing', '規劃行程')}</button>
        <a class="plain-button" href="#activities" data-action="discover">${icon('chart', 17)}${t('Activity scores', '活動評分')}</a>
      </div>` : ''}
    </div>${planner ? renderScore(day, result) : ''}`;
  }

  function renderAlert() {
    const warnings = state.data.currentWarnings || [];
    const area = $('weather-alert');
    area.hidden = !warnings.length;
    area.innerHTML = warnings.length ? icon('warning',20)
      + '<strong>' + t('Active HKO warnings', '現行香港天文台警告') + '</strong> · '
      + warnings.map(({name,code}) => esc(name || code)).join(' · ') : '';
  }

  function field(id, label, symbol, options) {
    return `<label class="control-field"><span>${label}</span><span class="control-shell">${icon(symbol, 18)}
      <select id="${id}" name="${id}">${options.map(([value,name]) => `<option value="${value}" ${state[id] === value ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
      ${icon('chevron',15)}</span></label>`;
  }

  function segment(key, label, options) {
    return `<div class="preference"><span id="label-${key}" class="control-label">${label}</span><div class="segmented" role="group" aria-labelledby="label-${key}">
      ${options.map(([value,name]) => `<button type="button" data-action="pref" data-key="${key}" data-value="${value}" aria-pressed="${state.prefs[key] === value}">${name}</button>`).join('')}
    </div></div>`;
  }

  function renderControls() {
    const sensitivities = [[1,t('Standard', '一般')],[2,t('Moderate', '較敏感')],[3,t('High', '高敏感')]];
    const modes = [['balanced',t('Balanced', '平衡')],['comfort',t('Comfort', '舒適優先')],['safety',t('Safety', '安全優先')]];
    $('controls').innerHTML = `<div class="panel-head"><div class="panel-title">${icon('sliders', 20)}<h2 id="controls-title">${t('Your plan', '你的行程')}</h2></div>
      <button type="button" class="text-button" data-action="reset">${t('Reset', '重設')}</button></div>
      <div class="control-fields">${field('activity',t('Activity to inspect','查看單項活動'),state.activity,Object.entries(M.activities).map(([id,item])=> [id,item[state.lang]]))}
      ${field('location',t('Area','地區'),'locate',M.locations.map((item)=> [item.id,item[state.lang]]))}</div>
      <details class="prefs" id="prefs" ${state.prefsOpen ? 'open' : ''}><summary><span>${icon('settings',16)}${t('Adjust preferences', '調整偏好')}</span>${icon('chevron',16)}</summary>
        ${segment('mode',t('Priority', '優先考慮'),modes)}
        ${segment('heat',t('Heat sensitivity', '炎熱敏感度'),sensitivities)}
        ${segment('air',t('Air quality sensitivity', '空氣質素敏感度'),sensitivities)}
      </details>
      <a href="#activities" class="activity-preview" data-action="discover" aria-label="${t('Browse all activity scores', '瀏覽所有活動評分')}">
        <img src="assets/${state.activity}.webp" width="480" height="300" alt="">
        <span>${icon('chart',16)}${t('Compare activities', '比較活動')}</span>
      </a>`;
  }

  function dayName(date) {
    return date === M.today() ? t('Today', '今日') : dateLabel(date,{weekday:'short'});
  }

  function dayButton(day) {
    const degrees = (val) => val == null ? '—' : number(val) + '°';
    const label = dateLabel(day.date,{weekday:'long',month:'long',day:'numeric'})
      + ', ' + t('high', '最高') + ' ' + degrees(day.tmax) + ', ' + t('low', '最低') + ' ' + degrees(day.tmin);
    return `<button type="button" class="day-card" data-action="date" data-value="${day.date}" aria-label="${esc(label)}" aria-pressed="${day.date === state.date}">
      <span>${dayName(day.date)}</span><span class="day-date">${dateLabel(day.date,{day:'numeric',month:'short'})}</span>
      ${weather(day.icon,37)}<strong>${degrees(day.tmax)} <small>${degrees(day.tmin)}</small></strong></button>`;
  }

  function renderForecast() {
    const rail = $('forecast').querySelector('.day-rail');
    const scroll = rail?.scrollLeft ?? 0;
    $('forecast').innerHTML = `<div class="panel-head"><div><h2 id="forecast-title">${t('9-day outlook', '九天天氣展望')}</h2>
      <p class="panel-note">${state.data.demo ? t('Demo forecast · Pick a date to score every activity', '示範預報 · 選擇日期查看所有活動評分') :
      t('Hong Kong forecast · Pick a date to score every activity', '全港預報 · 選擇日期查看所有活動評分')}</p></div>
      <a class="text-button" href="#compare" data-view="compare">${icon('chart',16)}${t('Compare', '比較')}</a></div>
      <div class="day-rail" aria-label="${t('Forecast dates', '預報日期')}">${state.data.days.map(dayButton).join('')}</div>`;
    $('forecast').querySelector('.day-rail').scrollLeft = scroll;
  }

  function metricContent(day) {
    const { aqhi, warnings, warningKnown } = M.forDate(state.data, day.date, state.location);
    const location = M.locations.find((entry) => entry.id === state.location);
    return {
      temperature: {
        value: day.tmax == null ? '—' : number(day.tmax) + '°C',
        hint: day.tmin == null ? t('Daily maximum', '全日最高') : t('Low ', '最低 ') + number(day.tmin) + '°C',
        detail: t('The score uses the daily maximum temperature. The minimum is shown for planning.', '評分採用全日最高氣溫，最低氣溫供規劃參考。'),
      },
      humidity: { value: day.humidity == null ? '—' : number(day.humidity) + '%', hint: t('Daily maximum', '全日最高'),
        detail: t('The daily maximum relative humidity is a conservative estimate. It may occur at a different time from the highest temperature.', '全日最高相對濕度是較保守的參考值，出現時間可能與最高氣溫不同。') },
      rain: { value: rain[day.rain] ? langText(rain[day.rain]) : '—', hint: t('Significant rain', '顯著降雨'),
        detail: t('The Hong Kong Observatory reports a category for the probability of significant rain. The category does not measure rainfall in millimetres.', '香港天文台提供顯著降雨的概率級別，以反映當日降雨可能性。') },
      wind: { value: day.wind == null ? '—' : t('Force ', '') + number(day.wind) + t('', ' 級'), hint: t('Maximum in forecast', '預報提及的最高風力'),
        detail: t('The score uses the highest Beaufort force in the forecast, which may describe offshore or exposed areas.', '評分採用預報提及的最高蒲福風級，有時指離岸或高地等較當風位置。')
          + (day.windText && !(state.data.demo && state.lang === 'zh') ? ' ' + day.windText : '') },
      aqhi: { value: aqhi == null ? '—' : aqhi === 11 ? '10+' : number(aqhi), hint: aqhi == null ? t('No same-day reading', '沒有同日讀數') : location[state.lang],
        detail: t('The score uses an observation from the mapped station only if it matches the selected date. Station readings describe that station at the time of observation.', '只有配對監測站在所選日期有觀測讀數時，才計入評分。讀數反映該站於觀測時的空氣質素。') },
      warning: { value: !warningKnown ? t('Unknown', '未知') : warnings.length ? t(`${warnings.length} active`, `${warnings.length} 項生效`) : t('None active', '沒有生效'),
        hint: warningKnown ? (state.data.demo ? t('Demo status', '示範狀態') : t('Current HKO status', '天文台即時狀態')) : t('Current warnings only', '只提供現行警告'),
        detail: t('Live warnings are applied to the current Hong Kong date. Future warning status is unknown.', '現行警告僅計入香港當日評分，未來警告狀態未知。')
          + (warnings.length ? ' ' + warnings.map(({name,code})=> name || code).join(' · ') : '') },
    };
  }

  function renderMetrics(day) {
    const info = metricContent(day);
    const dayIndex = state.data.days.indexOf(day);
    const summary = state.data.demo && state.lang === 'zh' ? demoDescriptions[dayIndex] : day.weatherText;
    $('metrics').innerHTML = `<div class="section-head"><h2 id="metrics-title">${t('Weather at a glance', '天氣一覽')}</h2>
      <span class="weather-summary">${esc(summary)}</span></div>
      <div class="metric-grid">${metrics.map((key) => {
        const {value,hint} = info[key];
        return `<button type="button" class="metric-card glass" data-action="metric" data-value="${key}" aria-haspopup="dialog">
          <span class="metric-glyph ${key}">${metric(key)}</span>
          <span class="metric-copy"><span class="metric-name">${langText(metricNames[key])}</span><strong class="metric-value">${esc(value)}</strong>
          <span class="metric-hint">${esc(hint)}</span></span>${icon('info',15)}</button>`;
      }).join('')}</div>`;
  }

  function activityLimitText(day, limit) {
    return t(`Force ${number(day.wind)} wind · max ${limit.cap}`, `風力 ${number(day.wind)} 級 · 最高 ${limit.cap} 分`);
  }

  function activityReason(day, result) {
    if (result.critical) return t('Active severe warning', '嚴重警告生效');
    if (result.score == null) return langText(levels.unavailable);
    if (result.activityLimit) return activityLimitText(day, result.activityLimit);
    return result.main ? t('Main factor · ', '主要因素 · ') + langText(metricNames[result.main])
      : t('No scored deductions', '沒有扣分項目');
  }

  function renderActivities(day) {
    const inputs = M.forDate(state.data, day.date, state.location);
    const results = Object.entries(M.activities).map(([id,item]) => ({
      id, name: item[state.lang], result: M.score(day, id, state.prefs, inputs),
    })).sort((first, second) => (second.result.score ?? -1) - (first.result.score ?? -1));
    const area = M.locations.find((entry) => entry.id === state.location);
    const context = [dateLabel(day.date,{weekday:'short',month:'short',day:'numeric'}), area[state.lang]];
    if (state.data.demo) context.push(t('Demo data', '示範資料'));
    if (results.some(({result}) => result.missing.length)) context.push(t('Partial inputs', '部分資料缺失'));
    $('activities').innerHTML = `<div class="section-head activity-heading">
        <div><h2 id="activities-title" tabindex="-1">${t('Activity scores', '活動評分')}</h2>
          <p class="panel-note activity-context">${esc(context.join(' · '))}</p></div>
        <span class="quiet activity-scale">${t('Out of 100', '滿分 100')}</span>
      </div>
      <div class="activity-grid">${results.map(({id,name,result}) => `<button type="button" class="activity-card glass"
        data-action="activity" data-value="${id}" aria-haspopup="dialog" ${state.activity === id ? 'aria-current="true"' : ''}>
        <span class="activity-photo"><img src="assets/${id}.webp" alt="" width="480" height="300" decoding="async" loading="lazy"></span>
        <span class="activity-summary">
          <span class="activity-name">${icon(id,17)}<strong>${esc(name)}</strong></span>
          <span class="activity-rating ${result.level}" title="${langText(levels[result.level])}">
            <span class="activity-number">${number(result.score)}</span><span class="sr-only"> ${langText(levels[result.level])}</span>
          </span>
          <span class="activity-reason ${result.activityLimit && !result.critical ? 'activity-limit' : ''}">${esc(activityReason(day,result))}</span>
        </span>
      </button>`).join('')}</div>`;
  }

  function renderFooter() {
    $('footer').innerHTML = `<p>${t('Skyplan · Hong Kong outdoor planning. Scores are a planning guide.', '晴行 Skyplan · 香港戶外活動規劃。評分供行程參考。')}</p>
      <div><a href="https://www.hko.gov.hk/en/wxinfo/currwx/fnd.htm" target="_blank" rel="noopener noreferrer">${t('Hong Kong Observatory','香港天文台')}</a>
      <a href="https://www.aqhi.gov.hk/en.html" target="_blank" rel="noopener noreferrer">${t('EPD air quality','環保署空氣質素')}</a></div>`;
  }

  function focusKey(element) {
    if (!element || element === document.body) return null;
    return { id: element.id, view: element.dataset.view, action: element.dataset.action, value: element.dataset.value, key: element.dataset.key };
  }

  function restoreFocus(key) {
    if (!key || $('detail-dialog').open) return;
    const corrected = key.id ? $(key.id)
      : [...document.querySelectorAll('main button:not([disabled]), .navigation a')].find((element) =>
        key.view ? (element.dataset.view === key.view) :
        key.action && element.dataset.action === key.action && element.dataset.value === key.value && element.dataset.key === key.key);
    corrected?.focus({ preventScroll: true });
  }

  function render(preserveFocus = true) {
    const active = preserveFocus ? focusKey(document.activeElement) : null;
    const day = selectedDay();
    const result = scoreFor(day);
    document.documentElement.lang = t('en', 'zh-Hant');
    document.title = t('Skyplan · Hong Kong Outdoor Planner', '晴行 Skyplan · 香港戶外活動規劃');
    document.querySelector('.skip-link').textContent = t('Skip to content', '跳至內容');
    renderHeader();
    renderHero(day,result);
    renderAlert();
    $('planner').hidden = state.view !== 'planner';
    $('secondary').hidden = state.view === 'planner';
    if (state.view === 'planner') {
      renderControls();
      renderForecast();
      renderActivities(day);
      renderMetrics(day);
    } else {
      window.SkyExplore.render($('secondary'), state.view, currentContext());
    }
    renderFooter();
    if (detail) renderDialog();
    restoreFocus(active);
  }

  function announceScore() {
    const result = scoreFor(selectedDay());
    $('announcement').textContent = M.activities[state.activity][state.lang] + ' · ' + dateLabel(state.date,{month:'short',day:'numeric'})
      + ' · ' + (result.score == null ? langText(levels.unavailable) : number(result.score) + ' / 100 · ' + langText(levels[result.level]));
  }

  function selectDate(date) {
    if (!state.data.days.some((item) => item.date === date)) return;
    state.date = date;
    if (state.view === 'planner') {
      render();
      $('announcement').textContent = t('Activity scores updated for ', '已更新以下日期的活動評分：') + dateLabel(date,{month:'short',day:'numeric'});
    } else {
      window.SkyExplore.render($('secondary'), state.view, currentContext());
    }
  }

  function selectLocation(id) {
    if (!M.locations.some((item) => item.id === id)) return;
    state.location = id;
    if (state.view === 'planner') render();
  }

  function setView(view) {
    if (!Object.hasOwn(views, view)) return;
    const changed = view !== state.view;
    state.view = view;
    if (location.hash !== '#' + view) history.pushState(null, '', '#' + view);
    if (changed) {
      render(false);
      window.scrollTo({top:0, behavior:'instant'});
      $('main').focus({preventScroll:true});
    }
  }

  function setComparePane(pane) {
    if (pane !== 'dates' && pane !== 'places') return;
    state.comparePane = pane;
    window.SkyExplore.render($('secondary'), state.view, currentContext());
  }

  function sourceRows() {
    const labels = { weather: t('9-day forecast · HKO', '九天預報 · 香港天文台'), air: t('Station AQHI · EPD', '監測站 AQHI · 環保署'), warnings: t('Warnings · HKO', '天氣警告 · 香港天文台') };
    const display = { live: t('Live source', '即時資料'), demo: t('Demo', '示範'), unavailable: t('Unavailable', '無法連接') };
    return Object.entries(labels).map(([key,label]) => {
      const current = state.data.state[key];
      const time = state.data.times[key];
      return `<div class="detail-item"><dt>${esc(label)}</dt><dd>${display[current]}${time && current === 'live' ? `<small>${esc(timestamp(time))}</small>` : ''}</dd></div>`;
    }).join('');
  }

  function renderDialog() {
    const dialog = $('detail-dialog');
    const active = dialog.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    const day = selectedDay();
    const result = scoreFor(day);
    let title;
    let body;
    if (detail === 'sources') {
      title = t('Data sources', '資料來源');
      const note = state.loading ? t('Checking the official sources. The displayed values may be from the demo while we connect.', '正在連接官方來源，連接期間可能暫時顯示示範資料。')
        : state.data.demo ? t('This illustrative scenario uses sample conditions. Its dates and station readings are for demonstration.', '此情境採用樣本天氣，所列日期和站點讀數供演示。')
        : t('Weather, air quality and warning feeds are checked independently. Dates and times are shown in Hong Kong time.', '天氣、空氣質素和警告資料獨立更新。日期及時間均採用香港時間。');
      body = `<p class="dialog-lead">${note}</p><dl class="detail-list">${sourceRows()}</dl>
        <div class="dialog-actions">
          <button type="button" class="primary-button" data-action="use-live" ${state.loading ? 'disabled' : ''}>${icon('refresh',17)}${t('Refresh live data', '更新即時資料')}</button>
          <button type="button" class="plain-button" data-action="use-demo" ${state.demo ? 'disabled' : ''}>${icon('cloud-sun',17)}${t('Use demo data', '使用示範資料')}</button>
        </div>`;
    } else if (detail === 'score') {
      title = M.activities[state.activity][state.lang] + ' · ' + t('Score details', '評分明細');
      const caption = t('The score starts at 100. Each deduction reflects your activity and preferences.', '評分由 100 分開始，各項扣分按活動類型和個人偏好計算。');
      const deductions = metrics.map((key) => `<div class="detail-item"><dt>${icon(key,17)}${langText(metricNames[key])}</dt>
        <dd>${result.penalties[key] == null ? t('Unavailable', '未有資料') : result.penalties[key] === 0 ? '0' : '−' + number(result.penalties[key])}</dd></div>`).join('');
      const note = result.critical ? t('An active severe warning limits the score to 39.', '嚴重警告生效時，評分最高為 39 分。')
        : result.score == null ? t('Too many weather inputs are missing to calculate a score.', '缺少足夠的天氣資料，未能計算評分。')
        : result.missing.length ? t('With missing inputs, the available-factor score is multiplied by 0.79 before any activity limit applies.',
          '有資料缺項時，先將按現有資料計算的分數乘以 0.79，再套用活動上限。') : '';
      const limit = result.activityLimit ? `<p class="activity-limit-note">${icon('wind',18)}${esc(activityLimitText(day,result.activityLimit))}</p>` : '';
      const scoreContext = [dateLabel(day.date,{weekday:'short',month:'short',day:'numeric'}),
        M.locations.find((entry) => entry.id === state.location)[state.lang]];
      if (state.data.demo) scoreContext.push(t('Demo data', '示範資料'));
      body = `<div class="score-dialog-summary"><strong>${number(result.score)} <small>/ 100</small></strong><span class="score-state ${result.level}">${langText(levels[result.level])}</span></div>
        <p class="panel-note">${esc(scoreContext.join(' · '))}</p>
        <p class="dialog-lead">${caption}</p>${limit}<dl class="detail-list">${deductions}</dl>
        ${note ? `<p class="detail-note">${note}</p>` : ''}
        <div class="dialog-actions"><a href="#method" class="text-button" data-view="method">${icon('book',16)}${t('Read the methodology', '查看評分方法')}</a></div>`;
    } else {
      title = langText(metricNames[detail]);
      const info = metricContent(day)[detail];
      body = `<div class="dialog-metric"><span class="metric-glyph ${detail}">${metric(detail)}</span>
        <div><strong>${esc(info.value)}</strong><div class="quiet">${esc(info.hint)}</div></div></div>
        <p class="dialog-lead">${esc(info.detail)}</p>
        <dl class="detail-list"><div class="detail-item"><dt>${t('Deduction for your plan', '此行程扣分')}</dt>
        <dd>${result.penalties[detail] == null ? t('Unavailable', '未有資料') : number(result.penalties[detail])}</dd></div></dl>`;
    }
    dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button type="button" autofocus class="icon-button" data-action="close" aria-label="${t('Close', '關閉')}">${icon('close',20)}</button></div>${body}`;
    dialog.setAttribute('aria-labelledby','dialog-title');
    if (active) dialog.querySelector(`[data-action="${active.action}"]:not([disabled])`)?.focus({preventScroll:true});
  }

  function openDialog(name) {
    returnFocus = focusKey(document.activeElement);
    detail = name;
    renderDialog();
    if (!$('detail-dialog').open) $('detail-dialog').showModal();
  }

  async function refreshSources(demo = state.demo) {
    const request = ++sourceRequest;
    state.demo = demo;
    state.loading = !demo;
    save('source', demo ? 'demo' : 'live');
    if (!demo) render();
    const response = await M.loadSources({demo, lang:state.lang});
    if (request !== sourceRequest) return;
    state.data = response;
    state.loading = false;
    if (!response.days.some(({date}) => date === state.date)) state.date = response.days[0].date;
    render();
    $('announcement').textContent = sourceStatus().label;
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action],[data-view]');
    if (!target) return;
    if (target.dataset.view) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if ($('detail-dialog').open) $('detail-dialog').close();
      setView(target.dataset.view);
      return;
    }
    const { action, value, key } = target.dataset;
    switch (action) {
      case 'discover':
        event.preventDefault();
        $('forecast').scrollIntoView({block:'start'});
        $('activities-title').focus({preventScroll:true});
        break;
      case 'start':
        $('controls').scrollIntoView({ block:'center' });
        $('activity').focus({ preventScroll:true });
        break;
      case 'date':
        selectDate(value);
        break;
      case 'activity':
        state.activity = value;
        render();
        announceScore();
        openDialog('score');
        break;
      case 'pref':
        state.prefs[key] = key === 'mode' ? value : Number(value);
        render();
        announceScore();
        break;
      case 'reset':
        state.prefs = {...initialPrefs};
        state.activity = 'hiking';
        state.location = 'central';
        state.date = state.data.days[0].date;
        render();
        announceScore();
        break;
      case 'language':
        state.lang = t('zh', 'en');
        save('language', state.lang);
        render();
        if (!state.demo && !state.data.demo) refreshSources();
        break;
      case 'metric':
        openDialog(value);
        break;
      case 'sources':
      case 'score':
        openDialog(action);
        break;
      case 'close':
        $('detail-dialog').close();
        break;
      case 'use-demo':
        refreshSources(true);
        break;
      case 'use-live':
        refreshSources(false);
        break;
    }
  });

  document.addEventListener('change', (event) => {
    if (event.target.id !== 'activity' && event.target.id !== 'location') return;
    state[event.target.id] = event.target.value;
    render();
    announceScore();
  });

  document.addEventListener('toggle', (event) => {
    if (event.target.id === 'prefs' && event.target.isConnected) state.prefsOpen = event.target.open;
  }, true);

  $('detail-dialog').addEventListener('click', (event) => {
    if (event.target !== $('detail-dialog')) return;
    const rect = event.target.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.target.close();
  });
  $('detail-dialog').addEventListener('close', () => {
    detail = null;
    restoreFocus(returnFocus);
    returnFocus = null;
  });
  window.addEventListener('hashchange', () => {
    state.view = readView();
    render(false);
  });
  window.SkyExplore.bind($('secondary'), {selectDate, selectLocation, setView, setComparePane, getContext:currentContext});
  render();
  refreshSources();
})();
