/* Adapted: GeoMap: orthographic globe that zooms smoothly down to street-ish scale.
   Brown = water, mint = land (from the globe frame). */
(function () {
  let DATA = null;
  function data() {
    if (DATA) return DATA;
    const tj = window.topojson;
    DATA = {
      land110: tj.feature(window.LAND_110, window.LAND_110.objects.land),
      land50: tj.feature(window.LAND_50, window.LAND_50.objects.land),
      detail: window.LAND_DETAIL,
    };
    const [x0, y0, x1, y1] = DATA.detail.properties.bbox;
    DATA.box = [x0, y0, x1, y1];
    // clockwise ring = small polygon in d3-geo
    DATA.mask = { type: 'Polygon', coordinates: [[[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]]] };
    return DATA;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class GeoMap {
    constructor(svgEl, opts = {}) {
      this.el = svgEl;
      this.o = Object.assign({ interactive: true, topInset: 0, minZoom: 0.85, maxZoom: 900, fit: 0.94, pinScale: 1 }, opts);
      this.center = (opts.center || [-40, 20]).slice();
      this.zoom = opts.zoom || 1;
      this.pins = [];
      this.selectedId = null;
      this.onPinTap = null;
      this.onChange = null;
      this.ptrs = new Map();
      this.w = 0; this.h = 0;

      const ok = !!(window.d3 && window.topojson && window.LAND_110);
      this.ok = ok;
      if (!ok) { svgEl.innerHTML = '<text x="50%" y="50%" text-anchor="middle" fill="#3E211E" font-weight="700">Map data failed to load</text>'; return; }

      this.proj = d3.geoOrthographic().clipAngle(90).precision(0.4);
      this.path = d3.geoPath(this.proj);
      const svg = d3.select(svgEl);
      this.sphere = svg.append('path').attr('class', 'm-water');
      this.land = svg.append('path').attr('class', 'm-land');
      this.gPins = svg.append('g').attr('class', 'm-pins');
      this.gSel = svg.append('g').attr('class', 'm-sel');

      if (this.o.interactive) this.bind();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(svgEl);
      this.resize();
    }

    resize() {
      if (!this.ok) return;
      const r = this.el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.w = r.width; this.h = r.height;
      d3.select(this.el).attr('viewBox', `0 0 ${this.w} ${this.h}`);
      this.render();
    }

    setTheme() {} // colours come from CSS (--map-land / --map-water)
    setPins(pins, selectedId) { this.pins = pins || []; if (selectedId !== undefined) this.selectedId = selectedId; this.render(); }
    select(id) { this.selectedId = id; this.render(); }

    project() {
      const { w, h } = this, top = this.o.topInset;
      const base = (Math.min(w, h - top) / 2) * this.o.fit;
      const t = clamp((this.zoom - 1) / 2.5, 0, 1);
      const cy = (top + (h - top) / 2) * (1 - t) + (h / 2) * t;
      this.proj.scale(base * this.zoom).translate([w / 2, cy])
        .rotate([-this.center[0], -this.center[1]])
        .clipExtent([[-20, -20], [w + 20, h + 20]]);
    }

    render() {
      if (!this.ok || !this.w) return;
      const D = data();
      this.project();
      const R = this.proj.scale(), [tx, ty] = this.proj.translate();
      // farthest viewport corner from the globe centre: if the globe covers it, paint water as a background
      const far = Math.max(Math.hypot(tx, ty), Math.hypot(this.w - tx, ty), Math.hypot(tx, this.h - ty), Math.hypot(this.w - tx, this.h - ty));
      const covers = R > far * 1.02;
      this.el.style.background = covers ? 'var(--map-water)' : '';
      this.sphere.attr('d', covers ? null : this.path({ type: 'Sphere' }));
      // use the detailed coastline only when it fully covers the view
      const [x0, y0, x1, y1] = D.box, [cx, cy] = this.center;
      const spanLat = (far / R) * 180 / Math.PI * 1.15;
      const spanLon = spanLat / Math.max(0.2, Math.cos(cy * Math.PI / 180));
      const useDetail = covers && cx - spanLon > x0 && cx + spanLon < x1 && cy - spanLat > y0 && cy + spanLat < y1;
      this.land.attr('d', this.path(useDetail ? D.detail : this.zoom < 2.4 ? D.land110 : D.land50));
      this.renderPins();
      if (this.onChange) this.onChange(this);
    }

    visible(lon, lat) { return d3.geoDistance([lon, lat], this.center) < Math.PI / 2 - 0.03; }

    renderPins() {
      const s = this.o.pinScale;
      const vis = [];
      for (const p of this.pins) {
        if (!this.visible(p.lon, p.lat)) continue;
        const xy = this.proj([p.lon, p.lat]);
        if (!xy || xy[0] < -40 || xy[1] < -40 || xy[0] > this.w + 40 || xy[1] > this.h + 40) continue;
        vis.push({ p, x: xy[0], y: xy[1] });
      }
      this._vis = vis;
      const sel = d3.select(this.gPins.node()).selectAll('circle').data(vis.filter((v) => v.p.id !== this.selectedId), (v) => v.p.id);
      sel.exit().remove();
      sel.enter().append('circle').merge(sel)
        .attr('cx', (v) => v.x).attr('cy', (v) => v.y)
        .attr('r', (v) => (v.p.r || 8) * s)
        .attr('fill', (v) => v.p.color)
        .attr('stroke', (v) => (v.p.ring ? '#FFFFFF' : null))
        .attr('stroke-width', (v) => (v.p.ring ? 3 : null));

      const chosen = vis.find((v) => v.p.id === this.selectedId);
      const g = d3.select(this.gSel.node());
      g.selectAll('*').remove();
      if (chosen) {
        const { x, y, p } = chosen, R = 26 * s;
        g.append('path')
          .attr('d', `M${x} ${y} L${x - R * 0.55} ${y - R * 1.15} A${R} ${R} 0 1 1 ${x + R * 0.55} ${y - R * 1.15} Z`)
          .attr('fill', p.color).attr('class', 'm-balloon');
        g.append('circle').attr('cx', x).attr("cy", y - R * 1.98).attr('r', R * 0.36).attr('fill', '#FFFFFF').attr('opacity', 0.9);
      }
    }

    pinAt(px, py) {
      if (!this._vis) return null;
      let best = null, bd = 26;
      for (const v of this._vis) {
        const yy = v.p.id === this.selectedId ? v.y - 50 * this.o.pinScale : v.y;
        const d = Math.hypot(v.x - px, yy - py);
        if (d < bd + (v.p.r || 8)) { bd = d; best = v.p; }
      }
      return best;
    }

    setView(center, zoom) {
      this.center = center.slice();
      this.zoom = clamp(zoom, this.o.minZoom, this.o.maxZoom);
      this.render();
    }

    zoomBy(f, ms = 350) { this.flyTo(this.center, this.zoom * f, ms); }

    flyTo(center, zoom, ms = 1100) {
      if (!this.ok) return;
      this.stop();
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { this.lastInteract = performance.now(); this.setView(center, zoom); return; }
      this.lastInteract = performance.now() + ms;
      zoom = clamp(zoom, this.o.minZoom, this.o.maxZoom);
      const c0 = this.center.slice(), z0 = Math.log(this.zoom), z1 = Math.log(zoom);
      const dist = d3.geoDistance(c0, center);
      const ic = d3.geoInterpolate(c0, center);
      const zFit = Math.log(Math.max(this.o.minZoom, Math.min(1.6 / Math.max(dist, 1e-4), 1e9)));
      const zMid = Math.min(zFit, z0, z1);
      const t0 = performance.now();
      const ease = d3.easeCubicInOut;
      const step = (now) => {
        const t = clamp((now - t0) / ms, 0, 1), e = ease(t);
        let z;
        if (zMid < Math.min(z0, z1) - 0.05) z = t < 0.5 ? z0 + (zMid - z0) * ease(t * 2) : zMid + (z1 - zMid) * ease(t * 2 - 1);
        else z = z0 + (z1 - z0) * e;
        this.center = ic(e);
        this.zoom = Math.exp(z);
        this.render();
        if (t < 1) this.raf = requestAnimationFrame(step); else this.raf = null;
      };
      this.raf = requestAnimationFrame(step);
    }

    canSpin() { const now = performance.now(); return (!this.lastInteract || now - this.lastInteract > 2500) && !this.raf && this.zoom < 1.4 && this.ptrs.size === 0; }
    spin(deg) { this.center[0] += deg; this.render(); }

    stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }

    destroy() { this.stop(); if (this.ro) this.ro.disconnect(); }

    bind() {
      const el = this.el;
      const pt = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      el.addEventListener('pointerdown', (e) => {
        this.stop();
        this.lastInteract = performance.now();
        el.setPointerCapture(e.pointerId);
        this.ptrs.set(e.pointerId, pt(e));
        this.moved = 0;
        this.pinchD = null;
      });
      el.addEventListener('pointermove', (e) => {
        if (!this.ptrs.has(e.pointerId)) return;
        const p = pt(e), prev = this.ptrs.get(e.pointerId);
        this.ptrs.set(e.pointerId, p);
        if (this.ptrs.size === 1) {
          const dx = p[0] - prev[0], dy = p[1] - prev[1];
          this.moved += Math.abs(dx) + Math.abs(dy);
          const k = (180 / Math.PI) / this.proj.scale();
          this.center[0] -= dx * k;
          this.center[1] = clamp(this.center[1] + dy * k, -85, 85);
          this.render();
        } else if (this.ptrs.size === 2) {
          const [a, b] = [...this.ptrs.values()];
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (this.pinchD) { this.zoom = clamp(this.zoom * (d / this.pinchD), this.o.minZoom, this.o.maxZoom); this.render(); }
          this.pinchD = d;
          this.moved += 10;
        }
      });
      const up = (e) => {
        if (!this.ptrs.has(e.pointerId)) return;
        const p = this.ptrs.get(e.pointerId);
        this.ptrs.delete(e.pointerId);
        if (this.ptrs.size < 2) this.pinchD = null;
        if (this.moved < 6 && this.ptrs.size === 0) {
          const pin = this.pinAt(p[0], p[1]);
          if (pin && this.onPinTap) this.onPinTap(pin);
          else if (!pin && this.onMapTap) this.onMapTap();
        }
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.stop();
        this.lastInteract = performance.now();
        this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0018), this.o.minZoom, this.o.maxZoom);
        this.render();
      }, { passive: false });
    }
  }

  window.GeoMap = GeoMap;
})();
