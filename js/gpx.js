// Okruh jako soubor GPX pro mapy v mobilu a hodinky.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** line: [[lon, lat], …], heights: výšky rovnoměrně po délce trasy, goal: { name, lat, lon } */
export function toGpx({ name, line, heights, goal }) {
  const cum = [0];
  for (let i = 1; i < line.length; i++) {
    const [aLon, aLat] = line[i - 1], [bLon, bLat] = line[i];
    cum.push(cum[i - 1] + Math.hypot((bLon - aLon) * 72200, (bLat - aLat) * 111195));
  }
  const height = (d) => {
    const x = (d / (cum.at(-1) || 1)) * (heights.length - 1), i = Math.min(Math.floor(x), heights.length - 2);
    return (heights[i] + (heights[i + 1] - heights[i]) * (x - i)).toFixed(1);
  };
  const points = line.map(([lon, lat], i) => `<trkpt lat="${lat.toFixed(5)}" lon="${lon.toFixed(5)}"><ele>${height(cum[i])}</ele></trkpt>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Výletní okruhy" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${esc(name)}</name><copyright author="OpenStreetMap contributors"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>
<wpt lat="${goal.lat}" lon="${goal.lon}"><name>${esc(goal.name)}</name></wpt>
<trk><name>${esc(name)}</name><trkseg>
${points.join('\n')}
</trkseg></trk>
</gpx>
`;
}

/** Název souboru bez diakritiky, ať si s ním poradí každý telefon. */
export const gpxFileName = (name) => `${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'okruh'}.gpx`;
