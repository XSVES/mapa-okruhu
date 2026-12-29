// Nápověda k tlačítkům při najetí myší nebo výběru klávesnicí. [selektor, co to je, k čemu to je]
const TIPS = [
  ['.maplibregl-ctrl-zoom-in', 'Přiblížit', 'Ukáže menší území podrobněji. Jde to i kolečkem myši.'],
  ['.maplibregl-ctrl-zoom-out', 'Oddálit', 'Ukáže větší území a víc okruhů najednou.'],
  ['.maplibregl-ctrl-compass', 'Kompas a náklon', 'Klepnutím přepneš mezi pohledem shora a šikmým 3D pohledem. Tažením mapu otočíš a nakloníš.'],
  ['#base [data-base="mapa"]', 'Kreslená mapa', 'Přehledná mapa se stínovaným terénem.'],
  ['#base [data-base="letecka"]', 'Letecký snímek', 'Skutečný pohled shora na lesy, louky a cesty. Okruhy a značky zůstanou vidět.'],
  ['.maplibregl-ctrl-attrib-button', 'Zdroje mapy', 'Ukáže, odkud jsou mapa, terén a výšky.'],
  ['#type [data-type=""]', 'Všechny okruhy', 'Zruší výběr podle cíle.'],
  ['#type [data-type="naučná stezka"]', 'Naučné stezky', 'Jen okruhy, které vedou na naučnou stezku nebo kolem ní.'],
  ['#type [data-type="vrchol"]', 'Vrcholy', 'Jen okruhy přes pojmenovaný vrchol.'],
  ['#type [data-type="rozhledna"]', 'Rozhledny', 'Jen okruhy k rozhledně.'],
  ['#type [data-type="hrad"]', 'Hrady', 'Jen okruhy k hradu nebo zřícenině.'],
  ['#type [data-type="vyhlídka"]', 'Vyhlídky', 'Jen okruhy k místu s výhledem.'],
  ['#level [data-level="0"]', 'Lehké okruhy', 'Třeba 8 km se stoupáním do 300 m. Ukáže jen je, dalším klepnutím zase všechny.'],
  ['#level [data-level="1"]', 'Středně náročné okruhy', 'Třeba 14 km se stoupáním do 600 m. Ukáže jen je, dalším klepnutím zase všechny.'],
  ['#level [data-level="2"]', 'Náročné okruhy', 'Třeba 17 km se stoupáním přes 300 m. Ukáže jen je, dalším klepnutím zase všechny.'],
  ['#detail .level', 'Náročnost', 'Počítá se z délky a stoupání: každých 100 m nahoru jako kilometr navíc. Terén a povrch v tom nejsou.'],
  ['#length', 'Délka okruhu', 'Ukáže jen okruhy ve zvoleném rozmezí.'],
  ['.check', 'Restaurace u trasy', 'Jen okruhy, které mají restauraci nebo hospodu do 120 m od cesty.'],
  ['#tour', 'Jak na to', 'Spustí průvodce, který tě mapou provede krok za krokem.'],
  ['#back', 'Zpátky na okruhy', 'Zavře detail a vrátí mapu tam, kde jsi brouzdal.'],
  ['#fly', 'Průlet nad trasou', 'Mapa tě provede celým okruhem z ptačí perspektivy. Dalším klepnutím let zastavíš.'],
  ['#mapy', 'Otevřít v Mapy.com', 'Otevře trasu v turistické mapě na nové kartě, v mobilu v aplikaci. Mapy.com ji mezi body plánují samy, místy se může trochu lišit.'],
  ['#gpx', 'Trasa do mobilu (GPX)', 'Uloží trasu jako soubor GPX. Ten otevřeš v turistické aplikaci nebo v hodinkách.'],
  ['#toggle', 'Vyřazení okruhu', 'Přidá okruh na seznam vyřazených i s důvodem, nebo ho vrátí zpátky.'],
  ['#copy', 'Kopírovat vyřazené', 'Zkopíruje seznam i s důvody, abys ho mohl vložit do chatu.'],
  ['#more', 'Ukázat další', 'Přidá do seznamu dalších 24 okruhů.'],
];

const box = Object.assign(document.createElement('div'), { id: 'tip', role: 'tooltip', hidden: true });
document.body.append(box);
let current = null;

function show(target, [, name, use]) {
  current = target;
  // Vlastní popisek prohlížeče by se ukázal přes naši nápovědu.
  if (target.title) { target.setAttribute('aria-label', name); target.removeAttribute('title'); }
  target.setAttribute('aria-describedby', 'tip');
  box.replaceChildren(Object.assign(document.createElement('b'), { textContent: name }), use);
  box.hidden = false;
  const r = target.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, gap = 8;
  const inMap = target.closest('#map');
  let x = inMap ? r.left - w - gap : r.left, y = inMap ? r.top + r.height / 2 - h / 2 : r.bottom + gap;
  if (!inMap && y + h > innerHeight - gap) y = r.top - h - gap;
  x = Math.max(gap, Math.min(x, innerWidth - w - gap));
  y = Math.max(gap, Math.min(y, innerHeight - h - gap));
  box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}
function hide() {
  current?.removeAttribute('aria-describedby');
  current = null;
  box.hidden = true;
}
function find(node) {
  for (const tip of TIPS) { const t = node.closest?.(tip[0]); if (t) return [t, tip]; }
  return null;
}

document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const hit = find(e.target);
  if (!hit) return hide();
  if (hit[0] !== current) { hide(); show(...hit); }
});
document.addEventListener('focusin', (e) => {
  const hit = e.target.matches(':focus-visible') && find(e.target);
  if (hit) { hide(); show(...hit); }
});
document.addEventListener('focusout', hide);
document.addEventListener('pointerdown', hide);
document.addEventListener('scroll', hide, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
document.documentElement.addEventListener('pointerleave', hide);
