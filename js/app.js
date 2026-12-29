// Brouzdání předpočítanými okruhy ve 3D mapě.
import * as maplibregl from 'https://unpkg.com/maplibre-gl@6.23.1/dist/maplibre-gl.mjs';
import './napoveda.js?v=13';
import { startTour, seenTour } from './pruvodce.js?v=14';
import { tidyIcons, iconInfo, placeInfo } from './ikonky.js?v=16';
import { mapyUrl, colouredPoints } from './mapy.js?v=13';
import { toGpx, gpxFileName } from './gpx.js?v=7';

const $ = (id) => document.getElementById(id);
const get = async (url) => {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const svg = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };

const TRAILS = { red: 'červená', blue: 'modrá', green: 'zelená', yellow: 'žlutá', other: 'naučné a místní' };
// Náročnost: každých 100 m stoupání se počítá jako kilometr navíc. Barvy jsou jiné než turistické značky.
const LEVELS = [
  { name: 'lehká', upTo: 11, color: '#00a5b5' },
  { name: 'střední', upTo: 20, color: '#f27a00' },
  { name: 'náročná', upTo: Infinity, color: '#5a189a' },
];
const levelOf = (m, up) => LEVELS.findIndex((x) => m / 1000 + up / 100 < x.upTo);
// Barvy turistických značek. Souběžné značky se kreslí vedle sebe.
const MARKS = { red: '#d8232a', blue: '#1f5fc4', green: '#16883c', yellow: '#f5b800' };
const zoomed = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
// Zblízka jsou okruhy průsvitné, aby vynikly barvy značek.
const VISIBLE = { okruhy: zoomed(10, 1, 13, 0.55), 'okruhy-okraj': zoomed(10, 1, 12, 0) };
const fmtKm = (m) => (m / 1000).toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
const fmtPct = (x) => Math.round(x * 100) + ' %';
const plural = (n) => (n === 1 ? 'okruh' : n >= 2 && n <= 4 ? 'okruhy' : 'okruhů');
// Odhad: 4 km/h a k tomu hodina na každých 600 m stoupání, na půlhodiny.
const fmtTime = (l) => { const h = Math.round((l.m / 4000 + l.prof.up / 600) * 2) / 2; return `${String(h).replace('.', ',')} h`; };
const decode = (a) => { let y = 0, x = 0; const out = []; for (let i = 0; i < a.length; i += 2) { y += a[i]; x += a[i + 1]; out.push([x / 1e5, y / 1e5]); } return out; };
const metres = (a, b) => Math.hypot((b[0] - a[0]) * 72200, (b[1] - a[1]) * 111195);

// Vyřazené okruhy se pamatují v tomhle prohlížeči: { id: důvod }.
const KEY = 'vyrazene-okruhy';
let rejected = {};
try { rejected = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* poškozený záznam začne znovu */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rejected)); } catch { /* soukromé okno: platí do zavření */ } };
const isOut = (l) => rejected[l.id] !== undefined;

let map, before = null, loops = [], selected = null, type = '', level = -1, shown = 24, flight = 0;
const pins = new Map();
let goalMarker, spot, models = null, onColour, note;

async function start() {
  const [region, data, profiles, photos, marks, sights, style] = await Promise.all([
    get('data/plzensky-kraj.json'), get('data/okruhy.json'), get('data/profily.json'), get('data/fotky.json').catch(() => ({})), get('data/znacky.json'), get('data/mista.json'),
    get('https://tiles.openfreemap.org/styles/liberty'),
  ]);
  loops = data.loops.map((l, i) => {
    const line = [...decode(l.out), ...decode(l.back).slice(1)];
    const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
    return { ...l, n: i, line, prof: profiles[l.id], level: levelOf(l.m, profiles[l.id].up), photo: photos[l.goal.id] ?? photos[l.id] ?? null, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  });

  // České názvy míst místo anglických.
  // Silnice šedě, ať se nepletou s okruhy a značkami.
  for (const layer of style.layers) {
    if (layer.type === 'line' && layer['source-layer'] === 'transportation' && /motorway|trunk|primary|secondary|tertiary|link|street|minor|service/.test(layer.id)) layer.paint['line-color'] = /casing/.test(layer.id) ? '#c3c8c3' : '#e9ebe8';
    if (JSON.stringify(layer.layout?.['text-field'] ?? '').includes('name')) layer.layout['text-field'] = ['coalesce', ['get', 'name:cs'], ['get', 'name']];
  }
  const icons = tidyIcons(style);
  style.transition = { duration: 0, delay: 0 }; // s terénem by mapa zůstala napůl v přechodu
  const dem = { type: 'raster-dem', url: 'https://tiles.mapterhorn.com/tilejson.json', encoding: 'terrarium', tileSize: 512, maxzoom: 14 };
  const b = region.bounds;
  map = new maplibregl.Map({
    container: 'map', style, bounds: [b.minlon, b.minlat, b.maxlon, b.maxlat], fitBoundsOptions: { padding: 20 }, maxPitch: 75,
    attributionControl: { compact: true, customAttribution: 'Profily <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a>' },
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  // Kompas přepíná pohled shora a šikmý pohled, sám od sebe by uměl jen cestu zpět.
  $('map').addEventListener('click', (e) => {
    if (!e.target.closest('.maplibregl-ctrl-compass')) return;
    e.stopPropagation();
    stopFlight();
    const flat = map.getPitch() < 5;
    map.easeTo({ pitch: flat ? 60 : 0, bearing: flat ? map.getBearing() : 0, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 });
  }, true);
  // Dokud s mapou nikdo nepohnul, drží při změně velikosti okna v záběru celý kraj.
  let touched = false;
  for (const ev of ['pointerdown', 'wheel', 'keydown']) $('map').addEventListener(ev, () => { touched = true; }, { passive: true, capture: true });
  map.on('resize', () => { if (!touched && !selected && !before) map.fitBounds([[b.minlon, b.minlat], [b.maxlon, b.maxlat]], { padding: 20, duration: 0 }); });
  map.on('error', (e) => console.warn('mapa:', e.error?.message ?? e));
  await new Promise((r) => map.once('load', r));
  document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');

  map.addSource('dem', dem);
  map.addSource('stiny', { ...dem });
  map.setTerrain({ source: 'dem', exaggeration: 1.4 });
  const firstLabel = map.getStyle().layers.find((x) => x.type === 'symbol')?.id;
  map.addLayer({ id: 'stiny', type: 'hillshade', source: 'stiny', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#24433a' } }, firstLabel);
  // Letecké snímky pokrývají jen Česko, za hranicí zůstává mapa.
  map.addSource('letecka', {
    type: 'raster', tiles: ['https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, minzoom: 7, maxzoom: 19, bounds: [12.09, 48.55, 18.87, 51.06],
    attribution: 'Ortofoto <a href="https://cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-prostorovych-dat-CUZK.aspx">ČÚZK, 2026</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.cs">CC BY 4.0</a>)',
  });
  map.addLayer({ id: 'letecka', type: 'raster', source: 'letecka', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 0 } }, firstLabel);
  map.setSky({ 'sky-color': '#8fc1e3', 'horizon-color': '#eaf3f5', 'fog-color': '#eaf3f5', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 });

  const line = (coordinates, id) => ({ type: 'Feature', id, properties: { n: id }, geometry: { type: 'LineString', coordinates } });
  map.addSource('kraj', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: region.lines.map((l) => l.map(([y, x]) => [x, y])) } } });
  map.addLayer({ id: 'kraj', type: 'line', source: 'kraj', paint: { 'line-color': '#17493a', 'line-width': 2, 'line-dasharray': [3, 2] } }, firstLabel);
  map.addSource('okruhy', { type: 'geojson', data: { type: 'FeatureCollection', features: loops.map((l) => { const f = line(l.line, l.n); f.properties.level = l.level; f.properties.m = l.m; // kratší okruhy leží nad delšími
     return f; }) } });
  const round = { 'line-join': 'round', 'line-cap': 'round' };
  const colour = ['match', ['get', 'level'], 0, LEVELS[0].color, 1, LEVELS[1].color, LEVELS[2].color];
  const hot = ['boolean', ['feature-state', 'hot'], false], out = ['boolean', ['feature-state', 'out'], false];
  map.addLayer({ id: 'okruhy-okraj', type: 'line', source: 'okruhy', layout: { ...round, 'line-sort-key': ['-', ['get', 'm']] }, paint: { 'line-color': '#fff', 'line-width': zoomed(8, 4.5, 12, 14), 'line-opacity': VISIBLE['okruhy-okraj'] } }, firstLabel);
  map.addLayer({ id: 'okruhy', type: 'line', source: 'okruhy', layout: { ...round, 'line-sort-key': ['-', ['get', 'm']] }, paint: { 'line-color': ['case', out, '#8b938e', colour], 'line-width': zoomed(8, ['case', hot, 7, 2.8], 12, ['case', hot, 16, 10]), 'line-opacity': VISIBLE.okruhy } }, firstLabel);
  map.addLayer({ id: 'okruhy-klik', type: 'line', source: 'okruhy', layout: { 'line-sort-key': ['-', ['get', 'm']] }, paint: { 'line-color': 'rgba(0,0,0,0)', 'line-width': 18 } });
  // Vybraná trasa je průsvitná, aby pod ní byly vidět barvy značek.
  map.addSource('vybrany', { type: 'geojson', data: line([], 0) });
  map.addLayer({ id: 'vybrany-okraj', type: 'line', source: 'vybrany', layout: round, paint: { 'line-color': colour, 'line-width': 3, 'line-gap-width': 12 } }, firstLabel);
  map.addLayer({ id: 'vybrany', type: 'line', source: 'vybrany', layout: round, paint: { 'line-color': colour, 'line-width': 13, 'line-opacity': 0.5 } }, firstLabel);

  onColour = colouredPoints(marks.lines);
  // Značené stezky leží nad okruhy: i = pořadí barvy, n = kolik barev vede souběžně.
  const trails = Object.entries(marks.lines).flatMap(([key, lines]) => key.split(',').map((c, i, all) => ({
    type: 'Feature', properties: { c, i, n: all.length }, geometry: { type: 'MultiLineString', coordinates: lines.map(decode) },
  })));
  map.addSource('znacky', { type: 'geojson', data: { type: 'FeatureCollection', features: trails }, tolerance: 0.5 });
  const side = (w) => ['*', w, ['-', ['get', 'i'], ['/', ['-', ['get', 'n'], 1], 2]]];
  const under = (w, edge) => ['+', edge, ['*', w, ['get', 'n']]];
  const coloured = ['!=', ['get', 'c'], 'other'];
  map.addLayer({ id: 'znacky-mistni', type: 'line', source: 'znacky', minzoom: 11, filter: ['!', coloured], paint: { 'line-color': '#7b4a1e', 'line-width': zoomed(11, 1, 14, 2), 'line-dasharray': [3, 2] } }, firstLabel);
  map.addLayer({ id: 'znacky-okraj', type: 'line', source: 'znacky', minzoom: 9, filter: ['all', coloured, ['==', ['get', 'i'], 0]], layout: { 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': zoomed(9, under(1, 0.5), 12, under(2.4, 2), 15, under(4, 3)) } }, firstLabel);
  map.addLayer({ id: 'znacky', type: 'line', source: 'znacky', minzoom: 9, filter: coloured, layout: { 'line-join': 'round' }, paint: {
    'line-color': ['match', ['get', 'c'], ...Object.entries(MARKS).flat(), '#7b4a1e'], 'line-width': zoomed(9, 1, 12, 2.4, 15, 4), 'line-offset': zoomed(9, side(1), 12, side(2.4), 15, side(4)),
  } }, firstLabel);
  // 3D modely míst u tras a jejich názvy. Bez nich mapa funguje dál.
  const places = sights.places.map(([kind, name, lat, lon, zoom]) => ({ kind, name, lat, lon, zoom }));
  map.addSource('mista', { type: 'geojson', data: { type: 'FeatureCollection', features: places.map((p, n) => ({ type: 'Feature', properties: { n, name: p.name, zoom: p.zoom }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })) } });
  map.addLayer({ id: 'mista', type: 'symbol', source: 'mista', minzoom: 12, filter: ['step', ['zoom'], ['<=', ['get', 'zoom'], 11.5], ...[12.5, 13, 13.5, 14, 14.5, 15, 15.5].flatMap((z) => [z, ['<=', ['get', 'zoom'], z - 0.4]]), 16, true],
    layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 0.5], 'text-max-width': 9 }, paint: { 'text-color': '#16241d', 'text-halo-color': '#fff', 'text-halo-width': 1.8 } });
  import('./modely.js?v=16').then(({ modelLayer }) => {
    models = modelLayer(maplibregl.MercatorCoordinate, places, [(b.minlon + b.maxlon) / 2, (b.minlat + b.maxlat) / 2], (px) => goalMarker.setOffset([0, -px])); // špendlík sedí na vrcholu modelu
    map.addLayer(models, firstLabel);
    if (selected) models.highlight(selected.goal);
  }).catch((e) => console.warn('3D modely:', e));
  for (const l of loops) if (isOut(l)) map.setFeatureState({ source: 'okruhy', id: l.n }, { out: true });

  goalMarker = new maplibregl.Marker({ color: '#16241d' });
  spot = new maplibregl.Marker({ element: el('div', { className: 'spot' }), opacityWhenCovered: '1' });

  map.on('zoom', () => { for (const m of pins.values()) m.setOffset([0, pinLift()]); });
  // Ikonka má přednost před okruhem pod ní. Pár pixelů navíc, ať se do ní trefí i prst.
  const iconAt = ({ x, y }) => map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: icons })[0];
  // Místo s modelem: buď samotný model, nebo jeho název pod ním.
  const placeAt = (point) => {
    const hit = models?.pick(point);
    if (hit) return hit;
    const label = map.queryRenderedFeatures(point, { layers: ['mista'] })[0];
    return label && { p: places[label.properties.n], height: 0 };
  };
  let placePhotos, turn = 0;
  map.on('click', async (e) => {
    const place = placeAt(e.point), icon = !place && iconAt(e.point), mine = ++turn;
    if (!place && !icon) return;
    const i = place ? placeInfo(place.p) : iconInfo(icon);
    // Seznam fotek se stáhne až při prvním klepnutí na model.
    const photo = place && (await (placePhotos ??= get('data/fotky-mist.json').catch(() => ({}))))[`${place.p.lat},${place.p.lon}`];
    if (mine === turn) showNote(i, photo, place ? place.height : 0);
  });
  // Klepnutí mimo vybraný okruh ho zruší. Když jen zavíralo popisek nebo zastavilo let, okruh zůstane. Chvilka čekání odliší dvojklik na přiblížení.
  let leaving = 0, stopped = false;
  map.getCanvas().addEventListener('pointerdown', () => { stopped = !!flight; }, { passive: true });
  map.on('click', ({ point: { x, y }, point, originalEvent }) => {
    clearTimeout(leaving);
    if (!selected || stopped || note?.isOpen() || originalEvent.target !== map.getCanvas() || placeAt(point) || iconAt(point)) return;
    if (map.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ['vybrany', 'vybrany-okraj'] }).length) return;
    const l = selected;
    leaving = setTimeout(() => { if (selected === l && !flight) close(true); }, 280);
  });
  map.on('dblclick', () => clearTimeout(leaving));
  // Až po předchozím: jinak by klepnutí, které okruh vybere, platilo zároveň jako klepnutí mimo něj.
  map.on('click', 'okruhy-klik', (e) => { if (!selected && !placeAt(e.point) && !iconAt(e.point)) select(loops[e.features[0].properties.n], true); });
  map.on('mousemove', (e) => {
    const hit = placeAt(e.point) || iconAt(e.point) || (!selected && map.queryRenderedFeatures(e.point, { layers: ['okruhy-klik'] }).length);
    map.getCanvas().style.cursor = hit ? 'pointer' : '';
  });
  map.on('moveend', () => { if (!selected && !flight) refresh(); });
  for (const ev of ['pointerdown', 'wheel']) map.getCanvas().addEventListener(ev, stopFlight, { passive: true });

  for (const b of $('type').children) b.onclick = () => {
    type = b.dataset.type;
    for (const o of $('type').children) o.setAttribute('aria-pressed', o === b);
    shown = 24;
    refresh();
  };
  const labels = structuredClone([...style.layers, map.getStyle().layers.find((x) => x.id === 'mista')]);
  for (const b of $('base').children) b.onclick = () => {
    const photo = b.dataset.base === 'letecka';
    for (const o of $('base').children) o.setAttribute('aria-pressed', o === b);
    map.setLayoutProperty('letecka', 'visibility', photo ? 'visible' : 'none');
    map.setLayoutProperty('stiny', 'visibility', photo ? 'none' : 'visible');
    map.setPaintProperty('znacky-mistni', 'line-color', photo ? '#ffd7a1' : '#7b4a1e');
    map.setPaintProperty('kraj', 'line-color', photo ? '#fff' : '#17493a');
    map.setPaintProperty('vybrany-okraj', 'line-color', photo ? '#fff' : colour);
    // Názvy na snímku bíle s tmavým okrajem. Čísla silnic mají vlastní štítek, ta zůstávají.
    for (const { id, type, paint } of labels) if (type === 'symbol' && paint?.['text-halo-color']) {
      map.setPaintProperty(id, 'text-color', photo ? '#fff' : paint['text-color']);
      map.setPaintProperty(id, 'text-halo-color', photo ? '#14201a' : paint['text-halo-color']);
      map.setPaintProperty(id, 'text-halo-width', photo ? 1.6 : paint['text-halo-width']);
    }
  };
  $('base').hidden = false;
  for (const b of $('level').children) {
    b.style.setProperty('--level', LEVELS[b.dataset.level].color);
    b.onclick = () => {
      level = level === +b.dataset.level ? -1 : +b.dataset.level; // druhé klepnutí výběr zruší
      for (const o of $('level').children) o.setAttribute('aria-pressed', +o.dataset.level === level);
      shown = 24;
      refresh();
    };
  }
  for (const id of ['length', 'pub']) $(id).onchange = () => { shown = 24; refresh(); };
  refresh();

  // Průvodce začíná i končí na celém kraji bez filtrů a na kreslené mapě.
  const home = () => {
    if (selected) close();
    if (level >= 0) $('level').children[level].click();
    $('length').selectedIndex = 0;
    $('pub').checked = false;
    $('base').children[0].click();
    map.fitBounds([[b.minlon, b.minlat], [b.maxlon, b.maxlat]], { padding: 20, pitch: 0, bearing: 0, duration: 0 });
    $('type').children[0].click();
  };
  $('tour').hidden = false;
  $('tour').onclick = () => startTour(home);
  if (!seenTour()) startTour(home);
}

/** Kulatá fotka stojí nad 3D modelem, z dálky bez modelů přímo na místě. */
const pinLift = () => (map.getZoom() < 10.8 ? 0 : -50);

function matches(l) {
  const [lo, hi] = $('length').value.split('-').map((x) => x * 1000);
  return l.m >= lo && l.m < hi && (level < 0 || l.level === level) && (!type || [l.goal, ...l.also].some((g) => g.type === type)) && (!$('pub').checked || l.pubs.length > 0);
}

function badge(l) {
  const e = el('span', { className: 'level', textContent: LEVELS[l.level].name });
  e.style.setProperty('--level', LEVELS[l.level].color);
  return e;
}

/** Tvar okruhu jako malá kresba. */
function shape(l) {
  const [x0, y0, x1, y1] = l.box, k = 0.65, w = (x1 - x0) * k, h = y1 - y0, s = 100 / Math.max(w, h);
  const ox = (100 - w * s) / 2, oy = (100 - h * s) / 2, step = Math.max(1, Math.floor(l.line.length / 70));
  const pts = l.line.filter((_, i) => i % step === 0).map(([x, y]) => `${((x - x0) * k * s + ox).toFixed(1)} ${((y1 - y) * s + oy).toFixed(1)}`);
  return svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('path', { d: `M${pts.join('L')}Z` }));
}
function picture(l, big) {
  const p = l.photo, box = el('span', { className: 'photo' + (p ? '' : ' empty') });
  if (p) {
    const img = el('img', { alt: '', loading: big ? 'eager' : 'lazy', src: big && p.w > 960 ? p.src.replace('/500px-', '/960px-') : p.src });
    img.onerror = () => { img.remove(); box.classList.add('empty'); box.querySelector('.credit')?.remove(); };
    box.append(img);
    if (!big) box.append(el('span', { className: 'credit', textContent: `${p.place ? `${p.place}, foto` : 'Foto'}: ${p.author}` }));
  }
  if (!p || !big) box.append(shape(l));
  return box;
}

const credit = (p) => [el('a', { href: p.page, target: '_blank', rel: 'noopener', textContent: p.author }), ', ',
  p.licenseUrl ? el('a', { href: p.licenseUrl, target: '_blank', rel: 'noopener', textContent: p.license }) : p.license, ', Wikimedia Commons'];

/** Popisek místa v mapě: fotka, když ji máme, název a odkaz do Google Maps. lift = výška modelu v pixelech, ať ho popisek nezakryje. */
function showNote(i, photo, lift) {
  note?.remove(); // pokaždé nový, otevřený popisek by se tímhle klepnutím sám zavřel
  const figure = photo && el('figure', {}, el('img', { alt: i.name || i.kind, src: photo.src, onerror: () => figure.remove() }), el('figcaption', {}, 'Foto: ', ...credit(photo)));
  note = new maplibregl.Popup({ maxWidth: '260px', className: 'note', anchor: 'bottom', offset: [0, -lift - 10] })
    .setLngLat(i.at).setDOMContent(el('div', {}, figure, i.name && el('small', { textContent: i.kind }), el('b', { textContent: i.name || i.kind }),
      el('a', { href: i.url, target: '_blank', rel: 'noopener', textContent: photo && !i.url.includes('/search/') ? 'Další fotky v Google Maps' : i.link }))).addTo(map);
  fitNote(note, 3);
}

/** Když popisek přečuhuje z mapy, mapa se posune, ať je vidět celý. V kopcích mapa zastaví o kus vedle, proto se cíl (aim) podle výsledku dorovná. */
function fitNote(which, tries, aim = map.project(which.getLngLat())) {
  if (which !== note || !note.isOpen() || !tries) return;
  const n = note.getElement().getBoundingClientRect(), m = map.getContainer().getBoundingClientRect(), gap = 8;
  const dx = Math.min(0, n.left - m.left - gap) + Math.max(0, n.right - m.right + gap), dy = Math.min(0, n.top - m.top - gap);
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
  const to = { x: aim.x - dx, y: aim.y - dy };
  map.once('moveend', () => fitNote(which, tries - 1, to));
  map.easeTo({ center: note.getLngLat(), offset: [to.x - m.width / 2, to.y - m.height / 2], duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350 });
}

function refresh() {
  const v = map.getBounds(), visible = [];
  const ok = loops.filter(matches);
  const filter = ['in', ['get', 'n'], ['literal', ok.map((l) => l.n)]];
  for (const id of ['okruhy', 'okruhy-okraj', 'okruhy-klik']) map.setFilter(id, filter);
  for (const l of ok) if (l.box[2] > v.getWest() && l.box[0] < v.getEast() && l.box[3] > v.getSouth() && l.box[1] < v.getNorth()) visible.push(l);

  visible.sort((a, b) => !!b.photo - !!a.photo || !!a.photo?.place - !!b.photo?.place || a.n - b.n); // napřed fotky cílů, pak míst u trasy, jinak podle kvality
  $('count').textContent = visible.length ? `V mapě ${visible.length === 1 ? 'je' : visible.length < 5 ? 'jsou' : 'je'} ${visible.length} ${plural(visible.length)}`
    : 'Tady žádný takový okruh není. Posuň mapu nebo změň výběr.';
  const cards = visible.slice(0, shown).map((l) => {
    const b = el('button', { type: 'button', className: 'card' + (isOut(l) ? ' rejected' : '') }, picture(l, false),
      el('b', { textContent: l.goal.name }), badge(l), el('small', { textContent: `${fmtKm(l.m)}, stoupání ${l.prof.up} m, asi ${fmtTime(l)}` }));
    const hot = (on) => map.setFeatureState({ source: 'okruhy', id: l.n }, { hot: on });
    b.onclick = () => { hot(false); select(l, true); };
    b.onmouseenter = () => hot(true);
    b.onmouseleave = () => hot(false);
    return el('li', {}, b);
  });
  if (visible.length > shown) cards.push(el('li', {}, el('button', { type: 'button', className: 'plain', id: 'more', textContent: 'Ukázat další', onclick: () => { shown += 24; refresh(); } })));
  $('list').replaceChildren(...cards);

  // Kulaté fotky přímo v mapě, jen když jich není moc.
  const want = new Set(visible.length <= 30 ? visible.filter((l) => l.photo && !isOut(l)) : []);
  for (const [l, m] of pins) if (!want.has(l)) { m.remove(); pins.delete(l); }
  for (const l of want) if (!pins.has(l)) {
    const img = el('img', { alt: '', src: l.photo.src });
    const pin = el('button', { type: 'button', className: 'pin', title: l.goal.name, ariaLabel: l.goal.name }, img);
    img.onerror = () => img.remove();
    pin.onclick = (e) => { e.stopPropagation(); select(l, true); };
    pins.set(l, new maplibregl.Marker({ element: pin, anchor: 'bottom', offset: [0, pinLift()] }).setLngLat([l.goal.lon, l.goal.lat]).addTo(map));
  }
  showReview();
}

function showReview() {
  const n = Object.keys(rejected).length;
  $('review').hidden = !n;
  $('review-count').textContent = `Vyřazeno: ${n} ${plural(n)}.`;
}

/** Bod na trase v dané vzdálenosti od začátku. */
function along(l, d) {
  l.cum ??= l.line.reduce((a, p, i) => { a.push(i ? a[i - 1] + metres(l.line[i - 1], p) : 0); return a; }, []);
  const total = l.cum.at(-1);
  d = ((d % total) + total) % total;
  let lo = 0, hi = l.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (l.cum[m] <= d) lo = m; else hi = m; }
  const t = (d - l.cum[lo]) / (l.cum[hi] - l.cum[lo] || 1), a = l.line[lo], b = l.line[hi];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
const lengthOf = (l) => { along(l, 0); return l.cum.at(-1); };

function profile(l) {
  const { p, min, max } = l.prof, span = Math.max(max - min, 60), W = 300, H = 90;
  const pts = p.map((v, i) => `${((i / (p.length - 1)) * W).toFixed(1)} ${(H - ((v - min) / span) * (H - 8)).toFixed(1)}`);
  const at = svg('line', { class: 'at', y1: 0, y2: H, x1: -9, x2: -9 });
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `Výškový profil od ${min} do ${max} metrů nad mořem` },
    svg('path', { class: 'area', d: `M0 ${H}L${pts.join('L')}L${W} ${H}Z` }), svg('path', { class: 'edge', d: `M${pts.join('L')}` }), at);
  const text = el('span', { textContent: `${min} až ${max} m n. m.` });
  const box = el('div', { className: 'profile' }, s, el('p', {}, text, el('span', { textContent: `stoupání celkem ${l.prof.up} m` })));
  // Za letu ukazatel patří letu, myš nad profilem ho nesmí přesunout ani schovat.
  s.onpointermove = (e) => {
    if (flight) return;
    const r = s.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    at.setAttribute('x1', t * W); at.setAttribute('x2', t * W);
    text.textContent = `${fmtKm(t * l.m)}: ${p[Math.round(t * (p.length - 1))]} m n. m.`;
    spot.setLngLat(along(l, Math.min(t, 0.9999) * lengthOf(l))).addTo(map);
  };
  s.onpointerleave = () => { if (flight) return; at.setAttribute('x1', -9); at.setAttribute('x2', -9); text.textContent = `${min} až ${max} m n. m.`; spot.remove(); };
  return box;
}

function frame(l) {
  map.fitBounds([[l.box[0], l.box[1]], [l.box[2], l.box[3]]], { padding: 50, pitch: 55, bearing: -20, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1800 });
}

function select(l, fit) {
  stopFlight();
  note?.remove();
  if (!selected) before = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  if (selected !== l) { spot.remove(); $('panel').scrollTop = 0; }
  selected = l;
  for (const m of pins.values()) m.remove();
  pins.clear();
  for (const id of Object.keys(VISIBLE)) map.setPaintProperty(id, 'line-opacity', 0.03);
  map.getSource('vybrany').setData({ type: 'Feature', properties: { level: l.level }, geometry: { type: 'LineString', coordinates: l.line } });
  goalMarker.setLngLat([l.goal.lon, l.goal.lat]).addTo(map);
  models?.highlight(l.goal);

  const fly = el('button', { type: 'button', className: 'go', id: 'fly', textContent: 'Proletět trasu' });
  fly.onclick = () => (flight ? stopFlight() : startFlight(l));
  const gpx = el('button', { type: 'button', className: 'plain', id: 'gpx', textContent: 'Stáhnout trasu' });
  gpx.onclick = () => {
    const url = URL.createObjectURL(new Blob([toGpx({ name: l.goal.name, line: l.line, heights: l.prof.p, goal: l.goal })], { type: 'application/gpx+xml' }));
    el('a', { href: url, download: gpxFileName(l.goal.name) }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const mapy = el('a', { className: 'plain', id: 'mapy', href: mapyUrl(l.line, onColour), target: '_blank', rel: 'noopener', textContent: 'Otevřít v Mapy.com' });
  const dl = el('dl', { className: 'stats' }, ...[['Délka', fmtKm(l.m)], ['Čas', `asi ${fmtTime(l)}`], ['Po značkách', fmtPct(l.marked)], ['Překryv', fmtPct(l.overlap)]]
    .map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
  const facts = [`Cíl: ${l.goal.type}${l.goal.ele ? `, ${l.goal.ele} m n. m.` : '.'}`];
  if (l.off > 60) facts.push(`Cíl leží asi ${Math.round(l.off / 10) * 10} m stranou, okruh vede kolem.`);
  if (l.also.length) facts.push(`Cestou ještě: ${l.also.map((g) => g.name).join(', ')}.`);
  if (l.colours.length) facts.push(`Značky: ${l.colours.map((c) => TRAILS[c]).join(', ')}.`);
  if (l.pubs.length) facts.push(`Restaurace u trasy: ${l.pubs.join(', ')}.`);

  const p = l.photo;
  const licence = p && el('p', { className: 'source' }, p.place ? `U trasy: ${p.place}. Foto: ` : 'Foto: ', ...credit(p));

  const wasOut = isOut(l);
  const reason = el('textarea', { id: 'reason', rows: 2, value: rejected[l.id] ?? '', placeholder: 'Třeba: vede po silnici' });
  reason.oninput = () => { if (isOut(l)) { rejected[l.id] = reason.value; save(); } };
  const toggle = el('button', { type: 'button', className: 'plain', id: 'toggle', textContent: wasOut ? 'Vrátit mezi okruhy' : 'Vyřadit okruh' });
  toggle.onclick = () => {
    if (wasOut) delete rejected[l.id]; else rejected[l.id] = reason.value;
    save();
    map.setFeatureState({ source: 'okruhy', id: l.n }, { out: !wasOut });
    showReview();
    select(l, false);
  };
  $('detail').style.setProperty('--level', LEVELS[l.level].color);
  $('detail').replaceChildren(...[el('button', { type: 'button', className: 'plain', id: 'back', textContent: 'Zpátky na okruhy', onclick: close }), picture(l, true), licence,
    el('h2', { textContent: l.goal.name }), badge(l), dl, el('div', { className: 'actions' }, fly, mapy, gpx), profile(l), ...facts.map((t) => el('p', { textContent: t })),
    el('details', { open: wasOut }, el('summary', { textContent: wasOut ? 'Okruh je vyřazený' : 'Okruh se mi nelíbí' }), el('label', { htmlFor: 'reason', textContent: 'Co je na něm špatně?' }), reason, toggle)].filter(Boolean));
  $('detail').hidden = false;
  $('browse').hidden = true;
  if (fit) frame(l);
}

function startFlight(l) {
  const total = lengthOf(l), speed = total / Math.min(110000, Math.max(20000, total * 4)); // 4 s na kilometr, celkem 20 až 110 s
  const heading = (d) => { const a = along(l, d - 150), b = along(l, d + 450); return (Math.atan2((b[0] - a[0]) * 0.65, b[1] - a[1]) * 180) / Math.PI; };
  let t0 = null, bearing = heading(0);
  const begin = () => {
    const tick = (now) => {
      if (!flight) return;
      t0 ??= now;
      const d = (now - t0) * speed;
      if (d >= total) { stopFlight(); frame(l); return; }
      bearing += (((heading(d) - bearing + 540) % 360) - 180) * 0.03;
      const at = along(l, d);
      map.jumpTo({ center: at, bearing, pitch: 66, zoom: 14.3 });
      spot.setLngLat(at);
      const mark = document.querySelector('.profile .at');
      for (const x of ['x1', 'x2']) mark?.setAttribute(x, (d / total) * 300);
      flight = requestAnimationFrame(tick);
    };
    flight = requestAnimationFrame(tick);
  };
  $('fly').textContent = 'Zastavit let';
  flight = -1;
  spot.setLngLat(along(l, 0)).addTo(map);
  map.stop(); // doběhne předchozí pohyb, jinak by let začal bez nájezdu
  map.once('moveend', () => flight && begin());
  map.easeTo({ center: along(l, 0), bearing, pitch: 66, zoom: 14.3, duration: 1500 });
}
function stopFlight() {
  if (!flight) return;
  cancelAnimationFrame(flight);
  flight = 0;
  map.stop();
  spot.remove();
  for (const x of ['x1', 'x2']) document.querySelector('.profile .at')?.setAttribute(x, -9);
  if ($('fly')) $('fly').textContent = 'Proletět trasu';
}

/** stay = true nechá mapu, kde je. Jinak se vrátí tam, kde člověk brouzdal před výběrem. */
function close(stay) {
  stopFlight();
  note?.remove();
  selected = null;
  spot.remove();
  goalMarker.remove();
  models?.highlight(null);
  map.getSource('vybrany').setData({ type: 'FeatureCollection', features: [] });
  for (const [id, v] of Object.entries(VISIBLE)) map.setPaintProperty(id, 'line-opacity', v);
  $('detail').hidden = true;
  $('browse').hidden = false;
  if (stay !== true) map.jumpTo(before);
  refresh();
}

$('copy').onclick = async () => {
  const known = new Map(loops.map((l) => [l.id, l]));
  const text = JSON.stringify(Object.entries(rejected).map(([id, duvod]) => ({ id, nazev: known.get(id)?.goal.name, duvod })), null, 1);
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'Zkopírováno';
    setTimeout(() => { $('copy').textContent = 'Zkopírovat seznam vyřazených'; }, 2000);
  } catch {
    $('copy-text').hidden = false;
    $('copy-text').value = text;
    $('copy-text').select();
  }
};

start().catch((e) => {
  console.error(e);
  $('count').textContent = /webgl/i.test(e.message ?? '') ? 'Tenhle prohlížeč neumí 3D mapu. Zkus prosím jiný.' : 'Okruhy se nepodařilo načíst. Zkontroluj připojení a obnov stránku.';
});