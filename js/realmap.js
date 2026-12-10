/* ADAPTED: RealMap: a real street map (OpenStreetMap data via OpenFreeMap, drawn by MapLibre GL).
   Starts as a globe and turns into a flat street map as you zoom in. Same API as GeoMap (map.js),
   which stays as the offline fallback. Zoom values use GeoMap units (1 = whole globe fits). */
(function () {
  // Colour sets, matching the Mine/Community toggle. Every map in the app uses one of these:
  // community is yellow land on plum water, mine is plum land on pink water.
  const THEMES = {
    community: {
      land: '#F2F074', town: '#EAE866', green: '#CEDE78', water: '#5E1C3F',
      build: '#E0DE5C', buildLine: '#D2D04E', road: '#F7F7F7', major: '#F7F7F7', ice: '#F7F7F7',
    },
    mine: {
      land: '#5E1C3F', town: '#66234A', green: '#6F2B52', water: '#F059A0',
      build: '#74314F', buildLine: '#7E3B5A', road: '#F2D9FB', major: '#F2D9FB', ice: '#F2D9FB',
    },
  };
  const C = THEMES.community;
  // which paint property of which layer takes which theme colour (used to switch themes live)
  const PAINT = [
    ['land', 'background-color', 'land'], ['landcover-green', 'fill-color', 'green'], ['landcover-ice', 'fill-color', 'land'],
    ['landcover-sand', 'fill-color', 'land'], ['landuse-town', 'fill-color', 'town'], ['landuse-green', 'fill-color', 'green'],
    ['park', 'fill-color', 'green'], ['water', 'fill-color', 'water'], ['waterway', 'line-color', 'water'],
    ['aeroway', 'fill-color', 'road'], ['building', 'fill-color', 'build'], ['building', 'fill-outline-color', 'buildLine'],
    ['path', 'line-color', 'road'], ['rail', 'line-color', 'water'], ['road-minor', 'line-color', 'road'],
    ['road-main', 'line-color', 'road'], ['road-motorway', 'line-color', 'major'], ['border', 'line-color', 'water'],
  ];
  const isClass = (list) => ['match', ['get', 'class'], list, true, false];
  const zw = (pairs) => ['interpolate', ['exponential', 1.6], ['zoom'], ...pairs];

  const STYLE = {
    version: 8,
    projection: { type: 'globe' },
    sky: { 'atmosphere-blend': 0 },
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': C.land } },
      { id: 'landcover-green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: isClass(['wood', 'grass', 'wetland', 'farmland']), paint: { 'fill-color': C.green, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.35, 12, 0.7] } },
      { id: 'landcover-ice', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: isClass(['ice', 'glacier']), paint: { 'fill-color': C.ice, 'fill-opacity': 0.8 } },
      { id: 'landcover-sand', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: isClass(['sand']), paint: { 'fill-color': C.major, 'fill-opacity': 0.45 } },
      { id: 'landuse-town', type: 'fill', source: 'omt', 'source-layer': 'landuse', minzoom: 8, filter: isClass(['residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail']), paint: { 'fill-color': C.town, 'fill-opacity': 0.8 } },
      { id: 'landuse-green', type: 'fill', source: 'omt', 'source-layer': 'landuse', filter: isClass(['cemetery', 'pitch', 'stadium', 'playground', 'garden']), paint: { 'fill-color': C.green } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': C.green, 'fill-opacity': 0.85 } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': C.water } },
      { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', minzoom: 8, paint: { 'line-color': C.water, 'line-width': zw([8, 0.6, 18, 8]) } },
      { id: 'aeroway', type: 'fill', source: 'omt', 'source-layer': 'aeroway', minzoom: 11, paint: { 'fill-color': C.road, 'fill-opacity': 0.5 } },
      { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': C.build, 'fill-outline-color': C.buildLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 1] } },
      { id: 'path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 15, filter: isClass(['path']), paint: { 'line-color': C.road, 'line-width': 1.2, 'line-dasharray': [2, 1.5], 'line-opacity': 0.8 } },
      { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 11, filter: isClass(['rail', 'transit']), paint: { 'line-color': C.water, 'line-width': zw([11, 0.6, 18, 2]), 'line-opacity': 0.55 } },
      { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 12, filter: isClass(['minor', 'service', 'track']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.road, 'line-width': zw([12, 0.5, 18, 12]) } },
      { id: 'road-main', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 6, filter: isClass(['tertiary', 'secondary', 'primary', 'trunk']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.road, 'line-width': zw([6, 0.4, 18, 20]) } },
      { id: 'road-motorway', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 5, filter: isClass(['motorway']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.major, 'line-width': zw([5, 0.5, 18, 22]) } },
      { id: 'border', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': C.water, 'line-width': zw([2, 0.5, 10, 1.4]), 'line-opacity': 0.45, 'line-dasharray': [3, 2] } },
    ],
  };

  const BASE_R = 512 / (2 * Math.PI); // globe radius in px at MapLibre zoom 0

  function hasWebGL() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  class RealMap {
    static supported() { return !!window.maplibregl && hasWebGL(); }

    constructor(el, opts = {}) {
      this.el = el;
      this.o = Object.assign({ interactive: true, fit: 0.94, pinScale: 1, minZoom: 0.85 }, opts);
      this.pins = [];
      this.selectedId = null;
      this.onPinTap = null;
      this.onMapTap = null;
      this.lastInteract = 0;
      this.ready = false;
      this.ok = true;
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.reduce = reduce;

      const T = THEMES[this.o.theme] || C;
      this.theme = THEMES[this.o.theme] ? this.o.theme : 'community';
      const style = Object.assign({}, STYLE, { layers: STYLE.layers.map((l) => Object.assign({}, l, { paint: Object.assign({}, l.paint) })) });
      PAINT.forEach(([id, prop, key]) => { const l = style.layers.find((x) => x.id === id); if (l) l.paint[prop] = T[key]; });
      const m = this.map = new maplibregl.Map({
        container: el, style,
        center: opts.center || [-40, 20], zoom: this.toZ(opts.zoom || 1),
        minZoom: this.toZ(this.o.minZoom), maxZoom: 18.5,
        interactive: this.o.interactive, attributionControl: false,
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
        fadeDuration: reduce ? 0 : 200,
      });
      if (this.o.interactive) m.touchZoomRotate.disableRotation();
      // no credit button on the map: OpenStreetMap / OpenFreeMap are credited under Profile, Credits

      this.gz = opts.zoom || 1;
      m.on('style.load', () => {
        m.addSource('pins', { type: 'geojson', data: this.geo() });
        m.addLayer({
          id: 'pins', type: 'circle', source: 'pins',
          paint: {
            'circle-color': ['get', 'color'],
            'circle-radius': ['*', ['coalesce', ['get', 'r'], 8], this.o.pinScale],
            'circle-stroke-color': '#FFFFFF',
            'circle-stroke-width': ['case', ['==', ['get', 'ring'], true], 3, 0],
          },
        });
        this.ready = true;
        this.flush();
      });
      // once the globe is drawn, measure its real size so zoom levels match the old globe exactly
      m.once('load', () => {
        this.calibrate();
      });
      m.on('resize', () => { if (!m.isMoving()) m.jumpTo({ zoom: this.toZ(this.gz) }); });
      m.on('moveend', () => { this.gz = this.zoom; });
      m.on('movestart', (e) => { if (e.originalEvent) this.lastInteract = performance.now(); });
      m.on('zoomstart', (e) => { if (e.originalEvent) this.lastInteract = performance.now(); });
      m.on('click', (e) => {
        if (!this.ready) return;
        const { x, y } = e.point, t = 16;
        const f = m.queryRenderedFeatures([[x - t, y - t], [x + t, y + t]], { layers: ['pins'] })[0];
        const p = f && this.pins.find((q) => String(q.id) === String(f.properties.id));
        if (p && this.onPinTap) this.onPinTap(p);
        else if (!p && this.onMapTap) this.onMapTap();
      });
      m.on('mouseenter', 'pins', () => { m.getCanvas().style.cursor = 'pointer'; });
      m.on('mouseleave', 'pins', () => { m.getCanvas().style.cursor = ''; });
    }

    // GeoMap zoom (1 = globe fills the box) <-> MapLibre zoom
    base() { const r = this.el.getBoundingClientRect(); return (Math.min(r.width, r.height) / 2 || 160) * this.o.fit; }
    toZ(z) { return Math.log2((this.base() * z) / (this.k || BASE_R)); }
    get zoom() { return (Math.pow(2, this.map.getZoom()) * (this.k || BASE_R)) / this.base(); }
    calibrate() {
      const m = this.map, z = m.getZoom();
      if (z > 5) return;
      const c = m.getCenter(), lat2 = c.lat > 0 ? c.lat - 60 : c.lat + 60;
      const a = m.project(c), b = m.project([c.lng, lat2]);
      const R = Math.hypot(a.x - b.x, a.y - b.y) / Math.sin(Math.PI / 3);
      if (!(R > 1)) return;
      const gz = this.gz;
      this.k = R / Math.pow(2, z);
      m.setMinZoom(this.toZ(this.o.minZoom));
      m.jumpTo({ zoom: this.toZ(gz) });
    }
    get center() { const c = this.map.getCenter(); return [c.lng, c.lat]; }
    get raf() { return this.map.isMoving() ? 1 : null; }

    geo() {
      return {
        type: 'FeatureCollection',
        features: this.pins.map((p) => ({
          type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
          properties: { id: String(p.id), color: p.color, r: p.r || 8, ring: !!p.ring },
        })),
      };
    }

    flush() {
      if (!this.ready) return;
      this.map.getSource('pins').setData(this.geo());
      this.map.setFilter('pins', ['!=', ['get', 'id'], String(this.selectedId ?? '')]);
      const sel = this.pins.find((p) => p.id === this.selectedId);
      if (!sel) { if (this.marker) { this.marker.remove(); this.marker = null; } return; }
      if (!this.marker) {
        const el = document.createElement('button');
        el.className = 'm-balloon-pin';
        el.setAttribute('aria-label', 'Selected pin');
        el.innerHTML = '<i></i>';
        el.addEventListener('click', (e) => { e.stopPropagation(); const p = this.pins.find((q) => q.id === this.selectedId); if (p && this.onPinTap) this.onPinTap(p); });
        this.marker = new maplibregl.Marker({ element: el, anchor: 'bottom' });
      }
      this.marker.getElement().style.setProperty('--c', sel.color);
      this.marker.setLngLat([sel.lon, sel.lat]).addTo(this.map);
    }

    // fade the map to the other colour set (community | mine)
    setTheme(name) {
      if (!THEMES[name] || name === this.theme) return;
      this.theme = name;
      const T = THEMES[name], m = this.map;
      const apply = () => PAINT.forEach(([id, prop, key]) => {
        if (!m.getLayer(id)) return;
        m.setPaintProperty(id, prop + '-transition', { duration: this.reduce ? 0 : 450, delay: 0 });
        m.setPaintProperty(id, prop, T[key]);
      });
      if (m.isStyleLoaded()) apply(); else m.once('style.load', apply);
    }

    setPins(pins, selectedId) { this.pins = pins || []; if (selectedId !== undefined) this.selectedId = selectedId; this.flush(); }
    select(id) { this.selectedId = id; this.flush(); }
    resize() { this.map.resize(); }
    render() {}

    setView(center, zoom) { this.map.jumpTo({ center, zoom: this.toZ(zoom) }); }
    zoomBy(f, ms = 350) {
      this.lastInteract = performance.now() + ms;
      this.map.easeTo({ zoom: this.map.getZoom() + Math.log2(f), duration: this.reduce ? 0 : ms });
    }
    flyTo(center, zoom, ms = 1100) {
      this.lastInteract = performance.now() + ms;
      if (this.reduce) { this.map.jumpTo({ center, zoom: this.toZ(zoom) }); return; }
      this.map.flyTo({ center, zoom: this.toZ(zoom), duration: ms, essential: true });
    }
    stop() { this.map.stop(); }

    canSpin() { return this.ready && !this.map.isMoving() && this.zoom < 1.4 && performance.now() - this.lastInteract > 2500; }
    spin(deg) { const c = this.map.getCenter(); this.map.jumpTo({ center: [c.lng + deg, c.lat] }); }

    destroy() { if (this.marker) this.marker.remove(); this.map.remove(); }
  }

  // Use the real map when possible; fall back to the drawn globe (map.js) without WebGL.
  window.makeMap = function (container, opts) {
    if (RealMap.supported()) {
      try { return new RealMap(container, opts); } catch (e) { container.innerHTML = ''; }
    }
    container.innerHTML = '<svg class="map-svg"></svg>';
    return new window.GeoMap(container.firstChild, opts);
  };
  window.RealMap = RealMap;
})();
