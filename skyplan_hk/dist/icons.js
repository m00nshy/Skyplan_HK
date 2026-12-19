(function (root) {
  "use strict";

  const cloud = "M5.5 18h12a4.5 4.5 0 0 0 .1-9 6 6 0 0 0-11.5 1.1A4 4 0 0 0 5.5 18Z";
  const droplet = "M12 3c-1.6 3.1-6 7.8-6 11.2a6 6 0 0 0 12 0C18 10.8 13.6 6.1 12 3Z";
  const pin = "M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z";
  const lineIcons = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    cloud: '<path d="' + cloud + '"/>',
    "cloud-sun": '<path d="M3.2 11a4.5 4.5 0 0 1 5.7-6.4M4 2l.8 1.6M1.6 6l1.6.6M10 3l-.8 1.3M6.2 19h11.2a4 4 0 0 0 .1-8 5.4 5.4 0 0 0-10.3.7 3.7 3.7 0 1 0-1 7.3Z"/>',
    locate: '<path d="' + pin + '"/><circle cx="12" cy="10" r="2.5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2"/>',
    calendar: '<rect x="3.3" y="5" width="17.4" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3.5 10h17m-13 4h1m3.5 0h1m3.5 0h1m-10 3h1m3.5 0h1"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-left": '<path d="m15 6-6 6 6 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8.5h.01"/>',
    refresh: '<path d="M20 6v5h-5m5-.5A8 8 0 0 0 6 5.5M4 18v-5h5m-5 .5a8 8 0 0 0 14 5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.5 2.3-1.6.9-2.2-.7-2 3.5 1.7 1.6v1.8l-1.7 1.6 2 3.5 2.2-.7 1.6.9.5 2.3h4l.5-2.3 1.6-.9 2.2.7 2-3.5-1.7-1.6v-1.8l1.7-1.6-2-3.5-2.2.7-1.6-.9L14 3z" transform="translate(0 .5)"/>',
    chart: '<path d="M4 4v15a1 1 0 0 0 1 1h15m-13-4 4-5 3 2 5-6"/><circle cx="19" cy="7" r="1"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    "arrow-up": '<path d="M12 20V5m-6 6 6-6 6 6"/>',
    running: '<circle cx="15.4" cy="4.6" r="2"/><path d="m10.2 10-2.5 2.2-3.2-.8m10.1-2.7-2 4.2 4.6 2.2 1 4.5m-5.6-6.7-2.8 4.8-4.6 2.1m9-11.2 2.8 2.8 2.8-.3"/><path d="M10.2 10c1.2-1.7 2.8-2.5 4.4-1.3"/>',
    hiking: '<circle cx="13" cy="4.5" r="2"/><path d="m13 8-2 5 3.6 2.1 1.3 4.6m-4.9-6.7-1.9 3.9L6 20m7-12 2.6 3.2h3.2m.1-2-.9 10.6M10 8l-2.1.4-1.5 3.9 2.7.7"/>',
    cycling: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><circle cx="14.7" cy="4.7" r="1.8"/><path d="m12 8-3.1 3.1L13 14v3.5m-1-9.5 3.3 2.5H19m-2.5 0 2 6M8.9 11l-3.4 5.5"/>',
    picnic: '<path d="M4.6 10h14.8l-1 8a2 2 0 0 1-2 1.8H7.6a2 2 0 0 1-2-1.8l-1-8Zm-1.4 0h17.6M8 10V8a4 4 0 0 1 8 0v2m-7.2 3.5v3m3.2-3v3m3.2-3v3"/>',
    photography: '<path d="M8.7 5.8 7.3 8H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2.3l-1.4-2.2A1.8 1.8 0 0 0 13.8 5h-3.6a1.8 1.8 0 0 0-1.5.8Z"/><circle cx="12" cy="14" r="3.2"/>',
    badminton: '<path d="m12.2 14.1-2.3 2.3a2.4 2.4 0 0 0 3.4 3.4l2.3-2.3m-3.4-3.4L16 4l4 1 1 4-5.4 8.5-3.4-3.4ZM13.5 15.4 20 5M3.5 11.5l4-4m-2 7.5 2.7-2.7"/>',
    basketball: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8m0-12.8L5.6 18.4M3.2 10.1a9 9 0 0 0 10.7-6.9M10.1 20.8a9 9 0 0 1 10.7-6.9"/>',
    football: '<circle cx="12" cy="12" r="9"/><path d="m12 8 3.8 2.7-1.4 4.5H9.6l-1.4-4.5L12 8Zm0 0V3m3.8 7.7 4.6-1.5m-6 6 2.8 3.9m-7.6-3.9-2.8 3.9m1.4-8.4L3.6 9.2"/>',
    tennis: '<ellipse cx="14.5" cy="8.6" rx="5.1" ry="6.4" transform="rotate(43 14.5 8.6)"/><path d="m10.2 13.1-5.9 6.2a1.4 1.4 0 0 0 2 2l6.1-6.3m.1-9.5 6 5.7m-7.5-2.6 5.5 5.2m1.8-8.9-7.4 7.8"/>',
    temperature: '<path d="M14.7 14.7V5a2.7 2.7 0 1 0-5.4 0v9.7a4 4 0 1 0 5.4 0ZM12 10v6.8m5.6-10h2m-2 3h2"/><circle cx="12" cy="17.7" r="1.1" fill="currentColor" stroke="none"/>',
    humidity: '<path d="' + droplet + '"/><path d="M9.2 15.3a3 3 0 0 0 2.8 2.1"/>',
    droplet: '<path d="' + droplet + '"/>',
    rain: '<path d="M6 14.5h12a3.6 3.6 0 0 0-.1-7.2A5 5 0 0 0 8 8.6 3 3 0 1 0 6 14.5Zm2.6 2.6-1 2.2m4.9-2.2-1 2.2m4.9-2.2-1 2.2"/>',
    wind: '<path d="M3 8h11.7a2.7 2.7 0 1 0-2.7-2.7M3 12h15.5a2.5 2.5 0 1 1-2.5 2.5M3 16h7.2a2.2 2.2 0 1 1-2.2 2.2"/>',
    aqhi: '<path d="M6 17.5c0-7 4.3-11.2 12.5-11.7.1 8.1-4.1 12.7-11.5 12.6m-2.5 2 8-8m-8.6 1.6C4 9 6.5 5.4 11 4"/>',
    warning: '<path d="m10.3 4.7-7.4 13a1.8 1.8 0 0 0 1.6 2.7h15a1.8 1.8 0 0 0 1.6-2.7l-7.4-13a1.9 1.9 0 0 0-3.4 0Z"/><path d="M12 9v4.5m0 3h.01"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    book: '<path d="M12 6.5c-2.6-2-5.4-2.4-9-1.5v13c3.6-.9 6.4-.5 9 1.5 2.6-2 5.4-2.4 9-1.5V5c-3.6-.9-6.4-.5-9 1.5Zm0 0v13"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    download: '<path d="M12 4v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    external: '<path d="M12 5h7v7m-7 0 7-7m-3 8v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z"/>',
    sliders: '<path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
    sparkles: '<path d="M10.8 3.5 12.6 9l5.6 1.8-5.6 1.8-1.8 5.6-1.8-5.6-5.6-1.8L9 9l1.8-5.5ZM19 14v5m-2.5-2.5h5M17 3v4m-2-2h4"/>',
    map: '<path d="m3.5 6 5.7-2 5.6 2 5.7-2v14l-5.7 2-5.6-2-5.7 2V6Zm5.7-2v14m5.6-12v14"/>',
    mountain: '<path d="m3 19 7.6-12 4.1 6.4 2.2-3.4 5 9H3Zm5-7.9 2.6 1.7 2.2-1.4"/>',
    shield: '<path d="M12 3 4.5 6v4.6c0 4.1 3 7.6 7.5 10.4 4.5-2.8 7.5-6.3 7.5-10.4V6L12 3Z"/><path d="m8.5 12 2.4 2.4 4.6-4.8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
    "minus": '<path d="M5 12h14"/>',
    "plus": '<path d="M5 12h14m-7-7v14"/>',
  };

  const aliases = {
    location: "locate", pin: "locate", air: "aqhi", camera: "photography", photo: "photography",
    hike: "hiking", run: "running", bike: "cycling", settings2: "sliders", history: "chart", trend: "chart",
    leaf: "aqhi", cloudSun: "cloud-sun", "arrow-right": "arrow", "bar-chart": "chart",
  };

  function dimension(size, fallback) {
    return typeof size === "number" && Number.isFinite(size) && size > 0 ? size : fallback;
  }

  function icon(name, size = 24) {
    const path = lineIcons[aliases[name] || name];
    const width = dimension(size, 24);
    return `<svg class="ui-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${width}" height="${width}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${typeof path === "string" ? path : lineIcons.info}</svg>`;
  }

  let sequence = 0;

  function gradient(id, start, stop, axis = 'x1="0" x2="1" y1="0" y2="1"') {
    return `<linearGradient id="${id}" ${axis}><stop stop-color="${start}"/><stop offset="1" stop-color="${stop}"/></linearGradient>`;
  }

  const metricColors = {
    temperature: ["#fff0df", "#ffc88d", "#ffad81", "#ed725f", "#cb5b54"],
    humidity: ["#e9f9ff", "#b3e7ff", "#a9f0ff", "#4dbbea", "#3689cb"],
    rain: ["#e9f1ff", "#bacefa", "#eff7ff", "#8cabed", "#4e7bc7"],
    wind: ["#e8fdff", "#aee5eb", "#ddfcff", "#65cbdc", "#379eaf"],
    aqhi: ["#edfff6", "#bcebd6", "#c4fce2", "#66caa3", "#358d72"],
    warning: ["#fff5e2", "#f8deac", "#fff6bd", "#f4bc68", "#bd8141"],
  };

  function metric(name) {
    const colors = metricColors[name];
    if (!Array.isArray(colors)) return icon(name, 52);
    const [haloLight, haloDeep, titleLight, titleDeep, accent] = colors;
    const rootId = `metric-${++sequence}`;
    const halo = `${rootId}-halo`;
    const fill = `${rootId}-fill`;
    const glass = `url(#${fill})`;
    const graphic = {
      temperature: `<path d="M34 37V20a5 5 0 0 0-10 0v17a8.5 8.5 0 1 0 10 0Z" fill="#fff" fill-opacity=".68" stroke="#fff" stroke-width="1.6"/><path d="M29 39V24" stroke="${titleDeep}" stroke-width="4" stroke-linecap="round"/><circle cx="29" cy="44" r="5" fill="${glass}"/><path d="M38 22h4m-4 5h2.5m-2.5 5h4" stroke="${accent}" stroke-opacity=".65" stroke-width="1.45" stroke-linecap="round"/><path d="M27.3 42.5c.4-.7 1-1 1.8-1" fill="none" stroke="#fff" stroke-opacity=".72" stroke-linecap="round"/>`,
      humidity: `<path d="M32 14c-2.5 5.8-13 16.5-13 24.5a13 13 0 0 0 26 0C45 30.5 34.5 19.8 32 14Z" fill="${glass}" stroke="#fff" stroke-opacity=".82" stroke-width="1.4"/><path d="M24 38c0 4 2.9 7 6.6 7.8" fill="none" stroke="#fff" stroke-width="2" stroke-opacity=".83" stroke-linecap="round"/><path d="M39 36.4a6.5 6.5 0 0 1-1.2 7" fill="none" stroke="${accent}" stroke-width="1.3" stroke-opacity=".5" stroke-linecap="round"/><circle cx="44" cy="20" r="2" fill="#fff" fill-opacity=".85"/>`,
      rain: `<path d="M21.4 36.8h21a6.2 6.2 0 0 0 .3-12.4 9.5 9.5 0 0 0-18.3-1.1 7 7 0 0 0-3 13.5Z" fill="${glass}" stroke="#fff" stroke-opacity=".9" stroke-width="1.2"/><path d="m25.3 41.1-2.3 5.4m9.7-5.4-2.3 5.4m9.7-5.4-2.3 5.4" stroke="${accent}" stroke-width="2.1" stroke-linecap="round"/><path d="M26.3 27.3c.9-3.2 3.2-4.6 5.5-4.6" fill="none" stroke="#fff" stroke-width="1.55" stroke-opacity=".9" stroke-linecap="round"/>`,
      wind: `<path d="M17 26h21a4.5 4.5 0 1 0-4.5-4.5m-17.4 12h27.4a4 4 0 1 1-4 4m-22 3.3h11a3.5 3.5 0 1 1-3.5 3.5" fill="none" stroke="#fff" stroke-width="5.3" stroke-opacity=".72" stroke-linecap="round"/><path d="M17 26h21a4.5 4.5 0 1 0-4.5-4.5m-17.4 12h27.4a4 4 0 1 1-4 4m-22 3.3h11a3.5 3.5 0 1 1-3.5 3.5" fill="none" stroke="${glass}" stroke-width="3.1" stroke-linecap="round"/><circle cx="20" cy="20" r="2" fill="#fff" fill-opacity=".8"/>`,
      aqhi: `<path d="M22 43c-5.2-14.8 5.3-22.5 23.9-25 1.4 15.3-7.3 26-20.2 25.6-1.3-.1-2.5-.3-3.7-.6Z" fill="${glass}" stroke="#fff" stroke-opacity=".85" stroke-width="1.35"/><path d="M18.6 47.1 37 28.7m-8.7 8.6.6-6.2m-.6 6.2 6.2.4" fill="none" stroke="${accent}" stroke-width="1.55" stroke-linecap="round"/><path d="M23.2 35.5c.4-3 2.4-6 4.7-7.6" fill="none" stroke="#fff" stroke-width="1.4" stroke-opacity=".85" stroke-linecap="round"/><circle cx="44" cy="44" r="2.4" fill="#fff" fill-opacity=".95"/>`,
      warning: `<path d="M28.7 18.7a3.8 3.8 0 0 1 6.6 0l12.2 21a4 4 0 0 1-3.5 6H20a4 4 0 0 1-3.5-6Z" fill="${glass}" stroke="#fff" stroke-opacity=".98" stroke-width="1.35"/><path d="M32 27.4v7.4" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="40.3" r="1.35" fill="${accent}"/><path d="m24.5 28.7 4.4-7.4" fill="none" stroke="#fff" stroke-width="1.3" stroke-opacity=".8" stroke-linecap="round"/>`,
    };

    return `<svg class="metric-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52" aria-hidden="true" focusable="false"><defs>
      ${gradient(halo, haloLight, haloDeep)}${gradient(fill, titleLight, titleDeep)}
      </defs><rect x="4" y="4" width="56" height="56" rx="19" fill="url(#${halo})" stroke="#fff" stroke-opacity=".9" stroke-width="1.3"/>
      <path d="M10 22A12 12 0 0 1 22 10h14" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="1.15" stroke-linecap="round"/>
      <ellipse cx="32" cy="53.2" rx="14" ry="2.6" fill="${accent}" fill-opacity=".11"/>${graphic[name]}</svg>`;
  }

  const moonPhases = {
    70: '<circle cx="22" cy="21" r="10" fill="#829acb" fill-opacity=".45" stroke="#758bb7" stroke-width="1.3"/>',
    71: '<path d="M19 10a11 11 0 1 1-8 18 12 12 0 0 0 8-18Z" fill="#e8d380" stroke="#c9b971" stroke-width="1"/>',
    72: '<path d="M21 10a11 11 0 0 1 0 22Z" fill="#f3d988" stroke="#c9b971" stroke-width="1"/>',
    73: '<circle cx="22" cy="21" r="10" fill="#f4dfa0" stroke="#dbc580" stroke-width="1"/>',
    74: '<path d="M23 10a11 11 0 1 0 0 22Z" fill="#f3d988" stroke="#c9b971" stroke-width="1"/>',
    75: '<path d="M24 10a11 11 0 1 0 8 18 12 12 0 0 1-8-18Z" fill="#e8d380" stroke="#c9b971" stroke-width="1"/>',
  };

  function weather(code, size = 36) {
    const value = Number(code);
    const width = dimension(size, 36);
    const weatherId = `weather-${++sequence}`;
    const sunId = `${weatherId}-sun`;
    const cloudId = `${weatherId}-cloud`;
    const overcastId = `${weatherId}-overcast`;
    const sunAt = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0-16v3.2M0 16v-3.2m-16-12.8h3.2m28.8 0h-3.2m-24.1-11.3 2.3 2.3m20.3 20.3L9 9m-20.3 2.3L-9 9m20.3-20.3L9-9" fill="none" stroke="#edae3b" stroke-width="1.65" stroke-linecap="round"/><circle r="9.9" fill="url(#${sunId})" stroke="#f5bd4e" stroke-width=".7"/></g>`;
    const cloudAt = (x, y, dark = false) => `<g transform="translate(${x} ${y})"><path d="M6.4 24.5h23.1a6.2 6.2 0 1 0-.1-12.4 8.7 8.7 0 0 0-16.3-2.7 7.9 7.9 0 1 0-6.7 15.1Z" fill="url(#${dark ? overcastId : cloudId})" stroke="${dark ? "#829fc6" : "#a9cbe5"}" stroke-width=".95"/><path d="M13.7 12.7a6.1 6.1 0 0 1 5.3-4" fill="none" stroke="#fff" stroke-width=".95" stroke-linecap="round" stroke-opacity=".88"/></g>`;
    const rainfall = (count, y = 36) => {
      const positions = [[25], [20, 28], [17, 24, 31], [14, 21, 28, 35]][count - 1];
      return `<path d="${positions.map(x => `M${x} ${y}l-2.5 5.4`).join(" ")}" fill="none" stroke="#489adf" stroke-width="1.65" stroke-linecap="round"/>`;
    };

    let graphic;
    if (value === 50) {
      graphic = sunAt(24, 24);
    } else if (value >= 51 && value <= 54) {
      graphic = sunAt(17, 17) + cloudAt(11, value === 51 ? 15 : 12) + (value >= 53 ? rainfall(value === 53 ? 1 : 2, 39) : "");
    } else if (value >= 60 && value <= 65) {
      graphic = cloudAt(7, value < 62 ? 10 : 7, value === 61 || value >= 64);
      if (value >= 62 && value <= 64) graphic += rainfall(value - 61, 35);
      if (value === 65) graphic += '<path d="m24 30-5 8h5l-2 7 8-11h-5l2-4Z" fill="#f7bb51" stroke="#dba145" stroke-width=".65" stroke-linejoin="round"/>';
    } else if (value >= 70 && value <= 77) {
      const stars = '<path d="M33 10v5m-2.5-2.5h5M37 23v3m-1.5-1.5h3" stroke="#829bcc" fill="none" stroke-width="1.3" stroke-linecap="round"/>';
      graphic = (moonPhases[value] || moonPhases[75]) + stars;
      if (value === 76) graphic += cloudAt(11, 13);
    } else if (value === 80) {
      graphic = '<path d="M8 16h23a4.5 4.5 0 1 0-4.5-4.5M6 23h30a4.1 4.1 0 1 1-4.1 4.1M9 31h13a3.9 3.9 0 1 1-3.9 3.9" fill="none" stroke="#58aeca" stroke-width="2.15" stroke-linecap="round"/>';
    } else if (value === 81 || value === 82) {
      graphic = value === 81 ? sunAt(24, 21) : '<path d="M24 8c-2.8 6.1-12.5 16.2-12.5 23a12.5 12.5 0 0 0 25 0C36.5 24.2 26.8 14.1 24 8Z" fill="#98d7f7" stroke="#68b7e6" stroke-width="1.1"/><path d="M16.1 32a8 8 0 0 0 4.3 5.5" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>';
    } else if (value >= 83 && value <= 85) {
      graphic = cloudAt(7, 5) + '<path d="M8 29h34M11 34h27M15 39h21" fill="none" stroke="#86a8c5" stroke-width="1.65" stroke-linecap="round"/>';
    } else if (value >= 90 && value <= 93) {
      const accent = value <= 91 ? "#ec8c59" : "#619fdd";
      graphic = `<path d="M27 28V13a3.8 3.8 0 0 0-7.6 0v15a6.5 6.5 0 1 0 7.6 0Z" fill="#f3f9ff" stroke="#8baac8" stroke-width="1.4"/><path d="M23.2 33V${value <= 91 ? 16 : 25}" stroke="${accent}" stroke-width="3" stroke-linecap="round"/><circle cx="23.2" cy="34" r="4" fill="${accent}"/><path d="M31 15h4m-4 5h3m-3 5h4" stroke="#88a9bf" stroke-width="1.3" stroke-linecap="round"/>`;
    } else {
      graphic = '<path d="M10 24h5m18 0h5" stroke="#9db4ca" stroke-width="1.6" stroke-linecap="round"/><circle cx="24" cy="24" r="3.2" fill="#a2b9cc"/>';
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" class="weather-art" viewBox="0 0 48 48" width="${width}" height="${width}" aria-hidden="true" focusable="false"><defs>
      ${gradient(sunId, "#fff0a9", "#ffc65a")}${gradient(cloudId, "#fff", "#d8ebfa")}${gradient(overcastId, "#d9e7f8", "#9cb8db")}
      </defs>${graphic}</svg>`;
  }

  const icons = { icon, metric, weather };
  if (typeof module !== "undefined" && module.exports) module.exports = icons;
  else root.SkyIcons = icons;
})(typeof globalThis === "object" ? globalThis : this);
