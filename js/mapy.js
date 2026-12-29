// Odkaz, který okruh otevře rovnou v Mapy.com.
// https://developer.mapy.com/further-uses-of-mapycz/mapy-cz-url/ (bez klíče, nejvýš 15 průjezdních bodů)
const POINTS = 16; // 15 průjezdních a společný začátek s koncem

export const pointKey = ([lon, lat]) => `${Math.round(lon * 1e5)},${Math.round(lat * 1e5)}`;

/** Body barevných značek ze znacky.json. Místní stezky (other) Mapy.com znát nemusí. */
export function colouredPoints(lines) {
  const set = new Set();
  for (const [colours, group] of Object.entries(lines)) if (colours !== 'other') {
    for (const a of group) for (let i = 0, x = 0, y = 0; i < a.length; i += 2) { y += a[i]; x += a[i + 1]; set.add(`${x},${y}`); }
  }
  return set;
}

/**
 * line: [[lon, lat], …], začíná a končí ve stejném bodě. Trasu mezi body plánují Mapy.com samy.
 * Okruh se rozdělí na stejné díly a z každého se vezme bod uprostřed úseku, přednostně na barevné značce:
 * k pěšině, kterou Mapy.com neznají, by vznikla odbočka tam a zpět.
 */
export function mapyUrl(line, coloured) {
  const spots = [];
  let total = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], d = Math.hypot((b[0] - a[0]) * 72200, (b[1] - a[1]) * 111195);
    spots.push({ at: total + d / 2, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], sure: coloured.has(pointKey(a)) && coloured.has(pointKey(b)) });
    total += d;
  }
  const step = total / POINTS;
  const slots = Array.from({ length: POINTS }, (_, k) => {
    const inside = spots.filter((s) => Math.floor(s.at / step) === k), sure = inside.filter((s) => s.sure);
    const off = (s) => Math.abs(s.at - (k + 0.5) * step);
    return (sure.length ? sure : inside).reduce((x, y) => (!x || off(y) < off(x) ? y : x), null);
  });
  // Dva stejné body za sebou se vynechají, i když je to poslední bod a cíl.
  const [start, ...rest] = slots.filter(Boolean).map((s) => s.p.map((x) => x.toFixed(5)).join(',')).filter((p, i, all) => p !== all.at(i - 1));
  return `https://mapy.com/fnc/v1/route?mapset=outdoor&routeType=foot_hiking&start=${start}&end=${start}&waypoints=${rest.join(';')}`;
}
