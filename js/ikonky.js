// Ikonky míst z podkladové mapy: nechají se jen ty užitečné pro výlet a po kliknutí odkážou na Google Maps.
// true = podnik nebo zastávka, hledá se podle jména. false = místo v krajině, otevře se nejbližší snímek.
const KINDS = {
  attraction: ['Zajímavost', false], castle: ['Hrad, zámek nebo zřícenina', false], art_gallery: ['Umělecké dílo', false], place_of_worship: ['Kostel nebo kaple', false],
  museum: ['Muzeum', true], restaurant: ['Restaurace', true], cafe: ['Kavárna', true], beer: ['Hospoda', true], fast_food: ['Občerstvení', true],
  lodging: ['Ubytování', true], campsite: ['Tábořiště nebo kemp', true], bus: ['Autobusová zastávka', true], rail: ['Nádraží', true], railway: ['Nádraží', true],
};
// Stejně pro 3D modely.
const MODELS = {
  rozhledna: ['Rozhledna', true], hrad: ['Hrad', true], zamek: ['Zámek', true], zricenina: ['Zřícenina', true], muzeum: ['Muzeum', true], zoo: ['Zoo', true], hospoda: ['Restaurace', true],
  naucna: ['Naučná stezka', false], vyhlidka: ['Vyhlídka', false], vrchol: ['Vrchol', false], vodopad: ['Vodopád', false], jeskyne: ['Jeskyně', false], skala: ['Skála', false], hradiste: ['Hradiště', false],
  zajimavost: ['Zajímavost', false], kaple: ['Kaple', false], strom: ['Památný strom', false], kostel: ['Kostel', false], taboriste: ['Tábořiště', false], pristresek: ['Přístřešek', false],
  pomnik: ['Pomník', false], pramen: ['Pramen', false], dul: ['Důl nebo štola', false], voda: ['Voda', false], mlyn: ['Mlýn', false],
};

/** Upraví styl před vytvořením mapy a vrátí vrstvy, na které jde kliknout. */
export function tidyIcons(style) {
  const layers = style.layers.filter((l) => l['source-layer'] === 'poi');
  const known = ['in', ['get', 'class'], ['literal', Object.keys(KINDS)]];
  for (const l of layers) l.filter = l.filter ? ['all', l.filter, known] : known;
  return layers.map((l) => l.id);
}

// Samotné „Sedlo“ by Google našel jinde v republice, „rozhledna Sedlo“ najde správně. Druh se přidá, jen když v názvu ještě není.
const HAS_KIND = /rozhledn|věž|turm|hrad|zám[eč]|zříc|tvrz|kostel|kapl|klášter|mlýn|burg|muze|galeri|zoo|restaur|hospod|hostin|hotel|penzion|pension|pivov|chata|krčm|bistr|bufet|kiosek|občerstv|caf|kavár|cukrár|pizz|gast|casin/i;

/** Popisek místa s odkazem. Oficiální odkaz map_action=pano nepotřebuje klíč: https://developers.google.com/maps/documentation/urls/get-started */
function info(kind, search, name, lat, lon) {
  const byName = search && name;
  return {
    at: [lon, lat],
    kind,
    name,
    link: byName ? 'Najít v Google Maps' : 'Fotka z okolí v Google Maps',
    url: byName ? `https://www.google.com/maps/search/${encodeURIComponent(HAS_KIND.test(name) ? name : `${kind.toLowerCase()} ${name}`)}/@${lat.toFixed(5)},${lon.toFixed(5)},17z`
      : `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(5)},${lon.toFixed(5)}`,
  };
}

export function iconInfo({ properties: p, geometry }) {
  const [lon, lat] = geometry.coordinates, [kind, search] = KINDS[p.class];
  return info(p.subclass === 'viewpoint' ? 'Vyhlídka' : kind, search, p['name:cs'] ?? p.name, lat, lon);
}

export function placeInfo({ kind, name, lat, lon }) {
  return info(...MODELS[kind], name, lat, lon);
}
