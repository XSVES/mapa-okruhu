// Úvodní průvodce: krok za krokem nechá člověka kliknout na skutečná tlačítka.
const KEY = 'pruvodce-videno';
const $ = (sel) => document.querySelector(sel);
const pressed = (sel) => $(sel)?.getAttribute('aria-pressed') === 'true';
const flying = () => $('#fly')?.textContent === 'Zastavit let';

// at = kam kliknout, done = podle čeho se pozná, že je hotovo (bez něj stačí kliknutí), clear = neztmavovat mapu, info = jen ukázat, dál se jde tlačítkem v bublině
const STEPS = [
  { at: '#type [data-type="rozhledna"]', title: 'Vyber si cíl', text: 'Kam to dnes bude? Klikni na Rozhledny. V mapě zůstanou jen okruhy, které vedou k rozhledně.', done: () => pressed('#type [data-type="rozhledna"]') },
  { at: '#level', title: 'Barva znamená náročnost', text: 'Modrozelená je lehká, oranžová střední a fialová náročná. Klikni na tu, která ti sedí.', done: () => $('#level [aria-pressed="true"]') },
  { at: '#list .card', title: 'Otevři okruh', text: 'Tady jsou okruhy, které teď vidíš v mapě. Klikni na první z nich.', done: () => !$('#detail').hidden },
  { at: '#fly', title: 'Proleť se nad trasou', text: 'Vidíš délku, čas i stoupání. Klikni na Proletět trasu a mapa tě vezme na okruh.', done: flying },
  { at: '#fly', title: 'Letíš!', text: 'Černobílý bod ukazuje, kde na trase jsi. Až se vynadíváš, klikni na Zastavit let.', done: () => !flying(), clear: true },
  { at: '#mapy', title: 'Vezmi si trasu s sebou', text: 'Tohle tlačítko otevře okruh v Mapy.com na nové kartě, v mobilu v aplikaci. Trasa se tam může trochu lišit. Přesnou uložíš přes Stáhnout trasu.', info: true },
  { at: '#base [data-base="letecka"]', title: 'Podívej se na skutečnou krajinu', text: 'Klikni na Letecká a kreslenou mapu vystřídá letecký snímek.', done: () => pressed('#base [data-base="letecka"]'), clear: true },
  { at: '.maplibregl-ctrl-compass', title: 'Přepni pohled', text: 'Kompas přepíná šikmý pohled a pohled shora. Klikni na něj.', clear: true },
  { at: '#back', title: 'Zpátky k výběru', text: 'Klikni na Zpátky na okruhy a vrátíš se k seznamu.', done: () => $('#detail').hidden },
];

let running = false;

/** home vrátí stránku do výchozího stavu, aby každý krok měl na co ukázat. */
export function startTour(home) {
  if (running) return;
  running = true;
  home();
  const make = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const dim = make('div', { id: 'tour-dim' }), ring = make('div', { id: 'tour-ring' });
  const box = make('div', { id: 'tour-box', tabIndex: -1 });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-labelledby', 'tour-title');
  box.setAttribute('aria-describedby', 'tour-text');
  document.body.append(dim, ring, box);
  document.body.classList.add('touring');

  let n = -1, frame = 0, drawn = '';
  const target = () => (STEPS[n] ? $(STEPS[n].at) : null);

  function fill(label, title, text, ...buttons) {
    box.replaceChildren(make('small', { textContent: label }), make('b', { id: 'tour-title', textContent: title }), make('p', { id: 'tour-text', textContent: text }), make('div', { className: 'actions' }, ...buttons));
    drawn = '';
    box.focus({ preventScroll: true });
  }
  const button = (className, textContent, onclick) => make('button', { type: 'button', className, textContent, onclick });

  function go(to) {
    n = to;
    const s = STEPS[n];
    if (!s) {
      home();
      fill('Hotovo', 'A je to, umíš všechno!', 'Okruh otevřeš i kliknutím na barevnou čáru v mapě. Průvodce znovu spustíš tlačítkem Jak na to.', button('go', 'Jdu vybírat výlet', end));
      return;
    }
    target()?.scrollIntoView({ block: 'center', inline: 'center' });
    fill(`Krok ${n + 1} z ${STEPS.length}`, s.title, s.text, ...(s.info ? [button('go', 'Další', () => go(n + 1))] : []), button('skip', 'Přeskočit průvodce', end));
  }

  function end() {
    cancelAnimationFrame(frame);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    dim.remove(); ring.remove(); box.remove();
    document.body.classList.remove('touring');
    running = false;
    try { localStorage.setItem(KEY, '1'); } catch { /* soukromé okno: příště se ukáže znovu */ }
    $('#tour')?.focus({ preventScroll: true });
  }

  // Každý snímek: posunout rámeček za tlačítkem a zjistit, jestli je krok splněný.
  function tick() {
    frame = requestAnimationFrame(tick);
    if (STEPS[n]?.done?.()) go(n + 1);
    const r = target()?.getBoundingClientRect(), W = innerWidth, H = innerHeight, w = box.offsetWidth, h = box.offsetHeight;
    const now = [n, W, H, w, h, r?.left, r?.top, r?.width, r?.height].join();
    if (now === drawn) return;
    drawn = now;
    ring.hidden = !r;
    ring.style.pointerEvents = STEPS[n]?.info ? 'auto' : 'none'; // jen ukázka, kliknutí se nepustí dál
    dim.classList.toggle('clear', !!STEPS[n]?.clear);
    if (!r) {
      dim.style.clipPath = '';
      box.style.transform = `translate(${Math.round((W - w) / 2)}px, ${Math.round((H - h) / 2)}px)`;
      return;
    }
    const pad = 5, gap = 14, edge = 10;
    const x0 = Math.max(0, r.left - pad), y0 = Math.max(0, r.top - pad), x1 = Math.min(W, r.right + pad), y1 = Math.min(H, r.bottom + pad);
    // Výřez propouští kliknutí jen na správné tlačítko.
    dim.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0ZM${x0} ${y0}H${x1}V${y1}H${x0}Z")`;
    Object.assign(ring.style, { transform: `translate(${x0}px, ${y0}px)`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    const midX = (x0 + x1 - w) / 2, midY = (y0 + y1 - h) / 2;
    const [x, y] = [[midX, y1 + gap], [midX, y0 - gap - h], [x1 + gap, midY], [x0 - gap - w, midY]]
      .find(([x, y], i) => (i < 2 ? y >= edge && y + h <= H - edge : x >= edge && x + w <= W - edge)) ?? [midX, H - h - edge];
    box.style.transform = `translate(${Math.round(Math.max(edge, Math.min(x, W - w - edge)))}px, ${Math.round(Math.max(edge, Math.min(y, H - h - edge)))}px)`;
  }

  function onClick(e) {
    const s = STEPS[n];
    if (s && !s.done && !s.info && e.target.closest?.(s.at)) go(n + 1);
  }
  // Klávesnice: Esc průvodce zavře, Tab přechází jen mezi správným tlačítkem a bublinou.
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); end(); return; }
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const at = STEPS[n]?.info ? null : target(), all = [...(at?.matches('button') ? [at] : at?.querySelectorAll('button') ?? []), ...box.querySelectorAll('button')], i = all.indexOf(document.activeElement);
    all[i < 0 ? (e.shiftKey ? all.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
  }
  dim.onclick = () => { for (const e of [ring, box]) e.animate?.([{ translate: '0' }, { translate: '-7px' }, { translate: '7px' }, { translate: '0' }], { duration: 110, iterations: 2 }); };
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);

  fill('Vítej', 'Najdi si výlet na míru', 'Ukážu ti, jak mapa funguje. Stačí klikat tam, kde to bliká. Zabere to asi minutu.', button('go', 'Začít', () => go(0)), button('skip', 'Přeskočit', end));
  tick();
}

export function seenTour() {
  try { return localStorage.getItem(KEY) !== null; } catch { return false; }
}
