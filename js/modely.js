// Jednoduché 3D modely zajímavých míst jako vrstva mapy. Nejsou to věrné kopie staveb, jen typ místa.
import * as THREE from 'https://unpkg.com/three@0.180.0/build/three.module.min.js';

const STONE = '#b9b2a4', DARK = '#8d8678', WALL = '#f0e2c0', ROOF = '#b5452c', WOOD = '#8a5a33', LIGHT = '#c08a55', WHITE = '#f7f4ec', GREEN = '#3f7d3a', SLATE = '#4d5a63', WATER = '#3d8fc4';

// Díly se skládají ve výšce y od země, celý model má výšku zhruba 1.
function part(geometry, color, x = 0, y = 0, z = 0, turn = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (turn) g.rotateY(turn);
  return { g: g.translate(x, y, z), color: new THREE.Color(color) };
}
const box = (w, h, d, color, x = 0, y = 0, z = 0, turn = 0) => part(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, turn);
const tube = (r0, r1, h, color, x = 0, y = 0, z = 0, n = 12) => part(new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0), color, x, y, z);
const pyramid = (r, h, color, x = 0, y = 0, z = 0) => part(new THREE.ConeGeometry(r, h, 4).translate(0, h / 2, 0), color, x, y, z, Math.PI / 4);
/** Sedlová střecha podél osy x. */
const gable = (w, h, d, color, x = 0, y = 0, z = 0, turn = 0) => {
  const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
  return part(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), color, x, y, z, turn);
};
const teeth = (r, y, x, z, color) => Array.from({ length: 6 }, (_, i) => box(0.06, 0.07, 0.06, color, x + Math.cos(i * 1.047) * r, y, z + Math.sin(i * 1.047) * r));

const BUILD = {
  rozhledna: () => [
    box(0.42, 0.06, 0.42, STONE),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.05, 0.72, 0.05, WOOD, x * 0.13, 0.04, z * 0.13)),
    tube(0.06, 0.06, 0.7, LIGHT, 0, 0.04), box(0.32, 0.03, 0.32, LIGHT, 0, 0.3), box(0.32, 0.03, 0.32, LIGHT, 0, 0.52),
    box(0.46, 0.04, 0.46, WOOD, 0, 0.75), box(0.46, 0.09, 0.02, LIGHT, 0, 0.79, 0.22), box(0.46, 0.09, 0.02, LIGHT, 0, 0.79, -0.22), box(0.02, 0.09, 0.46, LIGHT, 0.22, 0.79), box(0.02, 0.09, 0.46, LIGHT, -0.22, 0.79),
    box(0.22, 0.2, 0.22, WOOD, 0, 0.79), pyramid(0.38, 0.24, ROOF, 0, 0.98),
  ],
  hrad: () => [
    box(0.95, 0.24, 0.06, STONE, 0, 0, 0.4), box(0.95, 0.24, 0.06, STONE, 0, 0, -0.4), box(0.06, 0.24, 0.8, STONE, 0.45), box(0.06, 0.24, 0.8, STONE, -0.45), box(0.16, 0.17, 0.08, WOOD, 0, 0, 0.41),
    ...[[-1, 1], [1, 1], [1, -1], [-1, -1]].flatMap(([x, z]) => [tube(0.12, 0.11, 0.42, STONE, x * 0.45, 0, z * 0.4), part(new THREE.ConeGeometry(0.15, 0.2, 12).translate(0, 0.1, 0), ROOF, x * 0.45, 0.42, z * 0.4)]),
    box(0.4, 0.34, 0.26, WALL, 0.12, 0, -0.18), gable(0.42, 0.16, 0.3, ROOF, 0.12, 0.34, -0.18),
    tube(0.15, 0.14, 0.82, STONE, -0.2, 0, -0.12), ...teeth(0.13, 0.82, -0.2, -0.12, STONE),
  ],
  zricenina: () => [
    tube(0.17, 0.15, 0.6, STONE, -0.22, 0, -0.1, 9), box(0.14, 0.2, 0.1, STONE, -0.3, 0.58, -0.14, 0.3), box(0.07, 0.1, 0.12, DARK, -0.12, 0.58, -0.05, 0.5),
    box(0.4, 0.38, 0.07, STONE, 0.18, 0, -0.32), box(0.16, 0.16, 0.07, STONE, 0.07, 0.38, -0.32), box(0.07, 0.24, 0.5, DARK, 0.4, 0, -0.08), box(0.07, 0.14, 0.18, STONE, 0.4, 0.24, -0.22),
    box(0.3, 0.12, 0.07, STONE, 0.05, 0, 0.32), box(0.12, 0.09, 0.12, DARK, 0.32, 0, 0.3, 0.6), box(0.1, 0.07, 0.1, STONE, -0.3, 0, 0.32, 0.9),
  ],
  zamek: () => [
    box(1, 0.36, 0.3, WALL), gable(1.04, 0.2, 0.36, ROOF, 0, 0.36), box(0.24, 0.36, 0.5, WALL, -0.4, 0, 0.12), box(0.24, 0.36, 0.5, WALL, 0.4, 0, 0.12),
    gable(0.54, 0.18, 0.28, ROOF, -0.4, 0.36, 0.12, Math.PI / 2), gable(0.54, 0.18, 0.28, ROOF, 0.4, 0.36, 0.12, Math.PI / 2),
    box(0.2, 0.62, 0.2, WHITE, 0, 0, 0.1), pyramid(0.17, 0.26, SLATE, 0, 0.62, 0.1), box(0.09, 0.16, 0.02, WOOD, 0, 0, 0.205),
    ...[-0.24, -0.14, 0.14, 0.24].flatMap((x) => [box(0.045, 0.08, 0.02, SLATE, x, 0.06, 0.15), box(0.045, 0.08, 0.02, SLATE, x, 0.21, 0.15)]),
  ],
  vrchol: () => [
    part(new THREE.DodecahedronGeometry(0.2), DARK, 0, 0.08), part(new THREE.DodecahedronGeometry(0.13), STONE, 0.2, 0.05, 0.1), part(new THREE.DodecahedronGeometry(0.12), STONE, -0.18, 0.04, 0.12),
    box(0.05, 0.75, 0.05, WOOD, 0, 0.15), box(0.34, 0.05, 0.05, WOOD, 0, 0.66),
  ],
  vyhlidka: () => [
    box(0.8, 0.07, 0.5, LIGHT, 0, 0.14), ...[[-0.35, -0.2], [0.35, -0.2], [-0.35, 0.2], [0.35, 0.2]].map(([x, z]) => box(0.06, 0.45, 0.06, WOOD, x, 0, z)), box(0.06, 0.45, 0.06, WOOD, 0, 0, 0.2),
    box(0.76, 0.05, 0.05, WOOD, 0, 0.42, 0.2), box(0.76, 0.04, 0.04, WOOD, 0, 0.31, 0.2), box(0.05, 0.05, 0.4, WOOD, 0.35, 0.42), box(0.05, 0.05, 0.4, WOOD, -0.35, 0.42),
    box(0.4, 0.04, 0.12, WOOD, 0, 0.29, -0.1), box(0.05, 0.1, 0.1, WOOD, -0.15, 0.2, -0.1), box(0.05, 0.1, 0.1, WOOD, 0.15, 0.2, -0.1),
  ],
  naucna: () => [
    box(0.06, 0.62, 0.06, WOOD, -0.27), box(0.06, 0.62, 0.06, WOOD, 0.27), box(0.6, 0.36, 0.04, WHITE, 0, 0.24, 0.02), box(0.2, 0.14, 0.01, GREEN, -0.15, 0.4, 0.045), box(0.2, 0.03, 0.01, SLATE, 0.14, 0.5, 0.045), box(0.2, 0.03, 0.01, SLATE, 0.14, 0.43, 0.045), box(0.48, 0.03, 0.01, SLATE, 0, 0.32, 0.045),
    gable(0.76, 0.14, 0.24, WOOD, 0, 0.62),
  ],
  kaple: () => [box(0.38, 0.36, 0.34, WHITE), gable(0.42, 0.2, 0.4, ROOF, 0, 0.36), box(0.02, 0.2, 0.11, WOOD, 0.19), box(0.12, 0.2, 0.12, WHITE, 0.05, 0.48), pyramid(0.11, 0.16, SLATE, 0.05, 0.68), box(0.02, 0.14, 0.02, SLATE, 0.05, 0.82), box(0.02, 0.02, 0.08, SLATE, 0.05, 0.9)],
  kostel: () => [box(0.7, 0.36, 0.34, WHITE, 0.12), gable(0.74, 0.24, 0.4, ROOF, 0.12, 0.36), box(0.24, 0.68, 0.24, WHITE, -0.34), pyramid(0.2, 0.34, SLATE, -0.34, 0.68), box(0.02, 0.14, 0.02, SLATE, -0.34, 1), box(0.02, 0.02, 0.09, SLATE, -0.34, 1.07), ...[0, 0.2, 0.4].map((x) => box(0.06, 0.16, 0.01, SLATE, x, 0.12, 0.172))],
  strom: () => [tube(0.08, 0.05, 0.4, WOOD), part(new THREE.IcosahedronGeometry(0.3, 1), GREEN, 0, 0.62), part(new THREE.IcosahedronGeometry(0.2, 1), '#56984a', 0.18, 0.5, 0.1), part(new THREE.IcosahedronGeometry(0.2, 1), '#4a8b42', -0.18, 0.52, -0.05)],
  vodopad: () => [box(0.7, 0.75, 0.25, DARK, 0, 0, -0.2), box(0.2, 0.6, 0.2, STONE, -0.36, 0, 0, 0.3), box(0.2, 0.5, 0.2, STONE, 0.36, 0, 0, 0.5), box(0.28, 0.77, 0.05, '#bfe4f5', 0, 0, -0.06), tube(0.36, 0.36, 0.05, WATER, 0, 0, 0.15), part(new THREE.IcosahedronGeometry(0.09, 1), WHITE, -0.07, 0.06, 0.02), part(new THREE.IcosahedronGeometry(0.08, 1), WHITE, 0.08, 0.06, 0.03)],
  jeskyne: () => [part(new THREE.DodecahedronGeometry(0.42), DARK, 0, 0.15, -0.08), part(new THREE.DodecahedronGeometry(0.24), STONE, 0.36, 0.08, 0.05), part(new THREE.DodecahedronGeometry(0.22), STONE, -0.36, 0.08, 0.05), part(new THREE.SphereGeometry(0.2, 12, 8).scale(1, 1.25, 0.6), '#17130f', 0, 0.12, 0.25)],
  skala: () => [box(0.26, 0.8, 0.26, STONE, 0, 0, 0, 0.3), box(0.24, 0.55, 0.24, DARK, 0.22, 0, 0.06, 0.8), box(0.22, 0.42, 0.24, STONE, -0.22, 0, 0.08, 0.1), box(0.3, 0.1, 0.28, DARK, 0.01, 0.78, 0, 0.6), part(new THREE.DodecahedronGeometry(0.1), DARK, -0.1, 0.04, 0.32)],
  muzeum: () => [box(0.86, 0.08, 0.6, STONE), box(0.72, 0.38, 0.4, WALL, 0, 0.08, -0.06), ...[-0.3, -0.1, 0.1, 0.3].map((x) => tube(0.035, 0.035, 0.38, WHITE, x, 0.08, 0.22)), box(0.8, 0.05, 0.6, WHITE, 0, 0.46), gable(0.6, 0.2, 0.82, ROOF, 0, 0.51, 0, Math.PI / 2)],
  zoo: () => [box(0.42, 0.2, 0.18, '#d9a441', 0, 0.22), ...[[-0.16, -0.06], [0.16, -0.06], [-0.16, 0.06], [0.16, 0.06]].map(([x, z]) => box(0.05, 0.24, 0.05, '#d9a441', x, 0, z)), box(0.08, 0.46, 0.08, '#d9a441', 0.2, 0.36), box(0.2, 0.1, 0.1, '#d9a441', 0.27, 0.8), box(0.09, 0.07, 0.19, WOOD, -0.08, 0.36), box(0.07, 0.08, 0.085, WOOD, 0.2, 0.6), box(0.02, 0.08, 0.02, WOOD, 0.22, 0.9, 0.03), box(0.02, 0.08, 0.02, WOOD, 0.22, 0.9, -0.03)],
  hradiste: () => [tube(0.5, 0.36, 0.2, GREEN, 0, 0, 0, 16), ...Array.from({ length: 9 }, (_, i) => box(0.05, 0.26, 0.05, WOOD, Math.cos(i * 0.698) * 0.31, 0.2, Math.sin(i * 0.698) * 0.31)), box(0.14, 0.34, 0.09, STONE, 0, 0.2, 0, 0.4)],
  zajimavost: () => [box(0.07, 0.95, 0.07, WOOD), box(0.46, 0.13, 0.04, '#f2b21c', 0.14, 0.72, 0.04), box(0.42, 0.13, 0.04, WHITE, -0.12, 0.52, 0.04), tube(0.16, 0.12, 0.08, STONE)],
  voda: () => [tube(0.5, 0.5, 0.04, '#c9b98d', 0, 0, 0, 18), tube(0.45, 0.45, 0.06, WATER, 0, 0, 0, 18), ...[[-0.3, 0.2], [-0.24, 0.26], [-0.34, 0.12]].flatMap(([x, z]) => [box(0.02, 0.34, 0.02, GREEN, x, 0, z), box(0.04, 0.1, 0.04, WOOD, x, 0.3, z)]), box(0.26, 0.06, 0.12, LIGHT, 0.12, 0.06, -0.05, 0.5)],
  pristresek: () => [...[[-0.28, -0.18], [0.28, -0.18], [-0.28, 0.18], [0.28, 0.18]].map(([x, z]) => box(0.05, 0.42, 0.05, WOOD, x, 0, z)), gable(0.74, 0.24, 0.56, WOOD, 0, 0.42), box(0.3, 0.03, 0.16, LIGHT, 0, 0.18), box(0.04, 0.18, 0.04, WOOD), box(0.4, 0.03, 0.07, LIGHT, 0, 0.1, 0.16), box(0.4, 0.03, 0.07, LIGHT, 0, 0.1, -0.16)],
  pramen: () => [tube(0.3, 0.3, 0.16, STONE), tube(0.23, 0.23, 0.17, WATER), box(0.34, 0.42, 0.1, DARK, 0, 0, -0.26), box(0.05, 0.05, 0.16, SLATE, 0, 0.3, -0.16), box(0.04, 0.16, 0.03, '#bfe4f5', 0, 0.16, -0.09), gable(0.42, 0.12, 0.2, WOOD, 0, 0.42, -0.26)],
  mlyn: () => [box(0.5, 0.36, 0.36, WALL), gable(0.58, 0.26, 0.46, ROOF, 0, 0.36), part(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 14).rotateX(Math.PI / 2), WOOD, 0.1, 0.24, 0.25), ...[0, 1, 2, 3].map((i) => part(new THREE.BoxGeometry(0.56, 0.05, 0.1).rotateZ((i * Math.PI) / 4), LIGHT, 0.1, 0.24, 0.25)), box(0.8, 0.03, 0.18, WATER, 0.1, 0, 0.28)],
  pomnik: () => [box(0.4, 0.08, 0.4, STONE), box(0.28, 0.12, 0.28, DARK, 0, 0.08), part(new THREE.CylinderGeometry(0.06, 0.12, 0.6, 4).translate(0, 0.3, 0), STONE, 0, 0.2, 0, Math.PI / 4), pyramid(0.06, 0.08, STONE, 0, 0.8)],
  dul: () => [part(new THREE.DodecahedronGeometry(0.36), DARK, 0, 0.12, -0.15), box(0.07, 0.42, 0.07, WOOD, -0.18, 0, 0.18), box(0.07, 0.42, 0.07, WOOD, 0.18, 0, 0.18), box(0.5, 0.08, 0.09, WOOD, 0, 0.42, 0.18), box(0.3, 0.4, 0.05, '#17130f', 0, 0, 0.16), box(0.18, 0.12, 0.14, SLATE, 0, 0.05, 0.34)],
  taboriste: () => [gable(0.5, 0.42, 0.56, '#e08a2e', 0, 0, 0, Math.PI / 2), gable(0.01, 0.3, 0.26, '#5d3412', 0, 0, 0.255, Math.PI / 2), tube(0.09, 0.09, 0.05, STONE, 0.42, 0, 0.25), part(new THREE.ConeGeometry(0.06, 0.16, 6).translate(0, 0.08, 0), '#e2431e', 0.42, 0.04, 0.25)],
  hospoda: () => [box(0.62, 0.3, 0.4, WALL), gable(0.7, 0.28, 0.5, WOOD, 0, 0.3), box(0.1, 0.19, 0.01, WOOD, 0, 0, 0.202), box(0.1, 0.09, 0.01, SLATE, -0.19, 0.11, 0.202), box(0.1, 0.09, 0.01, SLATE, 0.19, 0.11, 0.202), box(0.07, 0.2, 0.07, STONE, 0.18, 0.42, -0.08), tube(0.05, 0.05, 0.11, '#f2b21c', 0.44, 0, 0.14), tube(0.055, 0.055, 0.04, WHITE, 0.44, 0.11, 0.14)],
};

function geometryOf(parts) {
  const pos = [], nor = [], col = [];
  for (const { g, color } of parts) {
    g.computeVertexNormals();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(color.r, color.g, color.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out.rotateX(Math.PI / 2); // v mapě míří nahoru osa z
}

const MINOR = new Set(['kaple', 'kostel', 'strom', 'hospoda', 'voda', 'pristresek', 'pramen', 'mlyn', 'pomnik', 'dul', 'taboriste']);
const PX = 46; // přibližná výška modelu na obrazovce

/** places: [{ kind, name, lat, lon, zoom }], zoom = od jakého přiblížení se místo ukáže. Vrátí vrstvu pro map.addLayer; highlight(místo) jedno zvětší, pick(bod) najde model pod myší nebo prstem, onTop(px) hlásí jeho výšku na obrazovce. */
export function modelLayer(MercatorCoordinate, places, centre, onTop) {
  const o = MercatorCoordinate.fromLngLat(centre), unit = o.meterInMercatorCoordinateUnits();
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8b9a86', 2.1));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.4);
  sun.position.set(-1, 1.2, 1.6);
  scene.add(sun);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const shapes = Object.fromEntries(Object.entries(BUILD).map(([k, f]) => [k, geometryOf(f())]));
  const items = places.map((p) => {
    const c = MercatorCoordinate.fromLngLat([p.lon, p.lat]), mesh = new THREE.Mesh(shapes[p.kind], material);
    mesh.position.set((c.x - o.x) / unit, -(c.y - o.y) / unit, 0);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { p, mesh };
  });
  const base = new THREE.Matrix4().makeTranslation(o.x, o.y, 0).scale(new THREE.Vector3(unit, -unit, unit));
  for (const g of Object.values(shapes)) g.computeBoundingBox();
  let map, renderer, main = null, top = -1;
  const report = (px) => { if (Math.abs(px - top) >= 0.5) { top = px; onTop(px); } };
  return {
    id: 'modely', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(gl, args) {
      const zoom = map.getZoom();
      if (zoom < 10.8) { report(0); return; }
      const c = map.getCenter(), metre = (40075016 * Math.cos((c.lat * Math.PI) / 180)) / (512 * 2 ** zoom);
      const cc = MercatorCoordinate.fromLngLat(c), cx = (cc.x - o.x) / unit, cy = -(cc.y - o.y) / unit, reach = 1300 * metre;
      for (const { p, mesh } of items) {
        const isMain = p === main;
        const ground = (isMain || zoom > p.zoom) && Math.hypot(mesh.position.x - cx, mesh.position.y - cy) < reach ? map.queryTerrainElevation([p.lon, p.lat]) : null;
        mesh.visible = ground !== null;
        if (!mesh.visible) continue;
        const size = Math.max(22, PX * metre) * (isMain ? 1.5 : MINOR.has(p.kind) ? 0.75 : 1);
        mesh.scale.setScalar(size);
        mesh.position.z = ground - size * 0.03;
      }
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(base);
      const shown = items.find((x) => x.p === main && x.mesh.visible);
      if (shown) {
        const { x, y, z } = shown.mesh.position, up = shown.mesh.geometry.boundingBox.max.z * shown.mesh.scale.z;
        const row = (h) => new THREE.Vector3(x, y, z + h).applyMatrix4(camera.projectionMatrix).y;
        report(Math.min(200, Math.max(0, ((row(up) - row(0)) / 2) * map.getCanvas().clientHeight)));
      } else report(0);
      renderer.resetState();
      renderer.render(scene, camera);
      renderer.resetState();
    },
    pick({ x, y }) {
      if (!renderer || map.getZoom() < 10.8) return null;
      const { clientWidth: W, clientHeight: H } = map.getCanvas(), v = new THREE.Vector4();
      const screen = (px, py, pz) => { v.set(px, py, pz, 1).applyMatrix4(camera.projectionMatrix); return v.w > 0 ? [((v.x / v.w + 1) / 2) * W, ((1 - v.y / v.w) / 2) * H] : null; };
      let best = null;
      for (const { p, mesh } of items) {
        if (!mesh.visible) continue;
        const { x: a, y: b, z: c } = mesh.position, size = mesh.scale.z, foot = screen(a, b, c);
        if (!foot || Math.hypot(foot[0] - x, foot[1] - y) > 300) continue;
        const top = screen(a, b, c + mesh.geometry.boundingBox.max.z * size), sides = [screen(a + size / 2, b, c), screen(a, b + size / 2, c)];
        if (!top || !sides[0] || !sides[1]) continue;
        const r = Math.max(12, ...sides.map((s) => Math.hypot(s[0] - foot[0], s[1] - foot[1])));
        const dx = top[0] - foot[0], dy = top[1] - foot[1], t = Math.max(0, Math.min(1, ((x - foot[0]) * dx + (y - foot[1]) * dy) / (dx * dx + dy * dy || 1)));
        const off = Math.hypot(foot[0] + dx * t - x, foot[1] + dy * t - y) / r;
        if (off <= 1 && (!best || off < best.off)) best = { p, off, height: Math.max(0, -dy) };
      }
      return best;
    },
    highlight(goal) {
      const far = (p) => Math.hypot((p.lat - goal.lat) * 111195, (p.lon - goal.lon) * 72200);
      main = goal && places.reduce((a, p) => (far(p) < far(a) ? p : a));
      if (main && far(main) > 150) main = null;
      map?.triggerRepaint();
    },
  };
}
