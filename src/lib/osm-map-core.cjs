'use strict';
/** Web-Mercator helpers shared by the app's OpenStreetMap view (same maths as the site). */
const TILE = 256;
function project(latitude, longitude, zoom) {
  const size = TILE * 2 ** zoom;
  const lat = Math.max(-85.051128, Math.min(85.051128, latitude));
  const sin = Math.sin(lat * Math.PI / 180);
  return { x: (longitude + 180) / 360 * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}
function unproject(x, y, zoom) {
  const size = TILE * 2 ** zoom;
  return { longitude: x / size * 360 - 180,
    latitude: 180 / Math.PI * (2 * Math.atan(Math.exp(Math.PI * (1 - 2 * y / size))) - Math.PI / 2) };
}
/** Tiles covering a width×height view centred on the point. */
function tilesFor(center, zoom, width, height) {
  const c = project(center.latitude, center.longitude, zoom);
  const left = c.x - width / 2, top = c.y - height / 2, max = 2 ** zoom, tiles = [];
  for (let x = Math.floor(left / TILE); x <= Math.floor((left + width) / TILE); x++) {
    for (let y = Math.floor(top / TILE); y <= Math.floor((top + height) / TILE); y++) {
      if (y < 0 || y >= max) continue;
      const wx = ((x % max) + max) % max;
      tiles.push({ key: zoom + '-' + x + '-' + y, url: 'https://tile.openstreetmap.org/' + zoom + '/' + wx + '/' + y + '.png',
        left: x * TILE - left, top: y * TILE - top });
    }
  }
  return tiles;
}
/** Pins in view, merged when closer than `gap` px. */
function pinsFor(items, center, zoom, width, height, gap) {
  const c = project(center.latitude, center.longitude, zoom);
  const left = c.x - width / 2, top = c.y - height / 2, pins = [];
  for (const item of items) {
    if (!Number.isFinite(item.latitude) || !Number.isFinite(item.longitude)) continue;
    const p = project(item.latitude, item.longitude, zoom);
    const x = p.x - left, y = p.y - top;
    if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue;
    const near = pins.find(pin => Math.hypot(pin.x - x, pin.y - y) < (gap || 34));
    if (near) near.items.push(item); else pins.push({ x, y, items: [item] });
  }
  return pins;
}
/** Region (centre + deltas) for "search in this area". */
function regionFor(center, zoom, width, height) {
  const c = project(center.latitude, center.longitude, zoom);
  const nw = unproject(c.x - width / 2, c.y - height / 2, zoom), se = unproject(c.x + width / 2, c.y + height / 2, zoom);
  return { latitude: center.latitude, longitude: center.longitude,
    latitudeDelta: Math.abs(nw.latitude - se.latitude), longitudeDelta: Math.abs(se.longitude - nw.longitude) };
}
module.exports = { TILE, project, unproject, tilesFor, pinsFor, regionFor };
