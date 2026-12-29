// Ikonky míst z podkladové mapy: nechají se jen ty užitečné pro výlet a po kliknutí odkážou na Google Maps.
// true = podnik nebo zastávka, hledá se podle jména. false = místo v krajině, otevře se nejbližší snímek.
const KINDS = {
  attraction: ['Zajímavost', false], castle: ['Hrad, zámek nebo zřícenina', false], art_gallery: ['Umělecké dílo', false], place_of_worship: ['Kostel nebo kaple', false],
  museum: ['Muzeum', true], restaurant: ['Restaurace', true], cafe: ['Kavárna', true], beer: ['Hospoda', true], fast_food: ['Občerstvení', true],
  lodging: ['Ubytování', true], campsite: ['Tábořiště nebo kemp', true], bus: ['Autobusová zastávka', true], rail: ['Nádraží', true], railway: ['Nádraží', true],
};

/** Upraví styl před vytvořením mapy a vrátí vrstvy, na které jde kliknout. */
export function tidyIcons(style) {
  const layers = style.layers.filter((l) => l['source-layer'] === 'poi');
  const known = ['in', ['get', 'class'], ['literal', Object.keys(KINDS)]];
  for (const l of layers) l.filter = l.filter ? ['all', l.filter, known] : known;
  return layers.map((l) => l.id);
}

/** Popisek ikonky s odkazem. Oficiální odkaz map_action=pano nepotřebuje klíč: https://developers.google.com/maps/documentation/urls/get-started */
export function iconInfo({ properties: p, geometry }) {
  const [lon, lat] = geometry.coordinates, name = p['name:cs'] ?? p.name;
  const [kind, search] = KINDS[p.class];
  const byName = search && name;
  return {
    at: [lon, lat],
    kind: p.subclass === 'viewpoint' ? 'Vyhlídka' : kind,
    name,
    link: byName ? 'Najít v Google Maps' : 'Fotka z okolí v Google Maps',
    url: byName ? `https://www.google.com/maps/search/${encodeURIComponent(name)}/@${lat.toFixed(5)},${lon.toFixed(5)},17z`
      : `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(5)},${lon.toFixed(5)}`,
  };
}
