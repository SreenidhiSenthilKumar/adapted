/* Adapted: flat illustrations (200×200, drawn to sit inside a circle) and UI icons. */
(function () {
  const INK = '#1E1E1E', WHITE = '#FFFFFF', CORAL = '#F26245', BROWN = '#3E211E',
        PLUM = '#5E1C3F', PINK = '#F059A0', MINT = '#B4F8B4', YELLOW = '#F2F074', CYAN = '#9BECF5';
  const r1 = (n) => Math.round(n * 10) / 10;
  const pol = (cx, cy, r, a) => [r1(cx + r * Math.cos(a)), r1(cy + r * Math.sin(a))];

  const G = {
    droplet() {
      let bumps = 'M18 160 V132';
      for (let i = 0; i < 8; i++) bumps += ' a10.5 10.5 0 0 1 21 0';
      bumps += ' V160 Z';
      return `<path d="${bumps}" fill="${CORAL}"/>
        <circle cx="100" cy="88" r="38" fill="${WHITE}"/>
        <path d="M78 74 A26 26 0 0 1 96 60" stroke="${CORAL}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    },
    setae() {
      let s = '';
      [-56, -28, 0, 28, 56].forEach((a) => {
        s += `<g transform="rotate(${a} 100 140)"><rect x="87" y="44" width="26" height="92" rx="13" fill="${BROWN}"/>`;
        for (let y = 52; y < 84; y += 7) s += `<line x1="92" x2="108" y1="${y}" y2="${y}" stroke="${WHITE}" stroke-width="3" stroke-linecap="round"/>`;
        s += '</g>';
      });
      return s + `<circle cx="100" cy="146" r="32" fill="${BROWN}"/>`;
    },
    spiral() {
      let d = '';
      for (let t = 0; t <= 5.4 * Math.PI; t += 0.15) {
        const r = 4 + 4.2 * t;
        const [x, y] = pol(104, 84, r, t + Math.PI);
        d += (d ? ' L' : 'M') + x + ' ' + y;
      }
      const last = d.split(' L').pop().split(' ');
      d += ` Q${r1(+last[0] + 10)} 150 ${r1(+last[0] - 6)} 186`;
      return `<path d="${d}" stroke="${BROWN}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="104" cy="84" r="7" fill="${BROWN}"/>`;
    },
    scales() {
      let s = `<ellipse cx="100" cy="104" rx="50" ry="72" fill="${BROWN}"/>`;
      for (let y = 46, k = 0; y < 170; y += 15, k++) {
        const w = 50 * Math.sqrt(Math.max(0, 1 - ((y - 104) / 72) ** 2)) * 0.92;
        const n = Math.max(1, Math.round(w / 16));
        for (let i = 0; i < n; i++) {
          const x0 = 100 - w + (2 * w / n) * i + (k % 2 ? w / n : 0) * 0;
          const x1 = x0 + 2 * w / n;
          s += `<path d="M${r1(x0)} ${y} Q${r1((x0 + x1) / 2)} ${y + 13} ${r1(x1)} ${y}" stroke="${YELLOW}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
        }
      }
      return s + `<rect x="94" y="22" width="12" height="16" rx="4" fill="${BROWN}"/>`;
    },
    samara() {
      return `<path d="M64 140 C70 90 120 40 172 34 C176 70 140 120 84 154 Z" fill="${CORAL}"/>
        <path d="M76 140 C100 110 130 76 160 48 M88 138 C112 116 138 92 164 68 M80 128 C96 98 118 70 146 44" stroke="${PLUM}" stroke-width="3" fill="none" opacity=".55"/>
        <ellipse cx="62" cy="150" rx="26" ry="22" fill="${BROWN}"/>`;
    },
    hooks() {
      let s = '';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const [x1, y1] = pol(100, 100, 30, a), [x2, y2] = pol(100, 100, 70, a);
        const [qx, qy] = pol(100, 100, 80, a + 0.1), [ex, ey] = pol(100, 100, 70, a + 0.17);
        s += `<path d="M${x1} ${y1} L${x2} ${y2} Q${qx} ${qy} ${ex} ${ey}" stroke="${PLUM}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      }
      return s + `<circle cx="100" cy="100" r="38" fill="${PLUM}"/>`;
    },
    phyllo() {
      let s = `<circle cx="100" cy="100" r="80" fill="${BROWN}"/>`;
      const N = 150, c = 74 / Math.sqrt(N), ga = 137.508 * Math.PI / 180;
      for (let i = 1; i < N; i++) {
        const [x, y] = pol(100, 100, c * Math.sqrt(i), i * ga);
        s += `<circle cx="${x}" cy="${y}" r="${r1(2 + i * 0.014)}" fill="${i % 3 ? YELLOW : CORAL}"/>`;
      }
      return s;
    },
    hex() {
      let s = '';
      const R = 19, w = Math.sqrt(3) * R;
      for (let row = -4; row <= 4; row++) {
        for (let col = -4; col <= 4; col++) {
          const cx = 100 + col * w + (row % 2 ? w / 2 : 0), cy = 100 + row * 1.5 * R;
          if (Math.hypot(cx - 100, cy - 100) > 66) continue;
          let d = '';
          for (let k = 0; k < 6; k++) { const [x, y] = pol(cx, cy, R - 3, Math.PI / 6 + k * Math.PI / 3); d += (k ? 'L' : 'M') + x + ' ' + y; }
          const fill = (row * 7 + col * 3) % 4 === 0 ? CORAL : BROWN;
          s += `<path d="${d}Z" fill="${fill}"/>`;
        }
      }
      return s;
    },
    web() {
      let s = '';
      const n = 12;
      for (let i = 0; i < n; i++) { const [x, y] = pol(100, 100, 82, (i / n) * Math.PI * 2); s += `<line x1="100" y1="100" x2="${x}" y2="${y}" stroke="${PLUM}" stroke-width="3"/>`; }
      for (let r = 14; r <= 78; r += 11) {
        let d = '';
        for (let i = 0; i <= n; i++) { const [x, y] = pol(100, 100, r, (i / n) * Math.PI * 2); d += (i ? 'L' : 'M') + x + ' ' + y; }
        s += `<path d="${d}" stroke="${PLUM}" stroke-width="2.5" fill="none"/>`;
      }
      return s + `<circle cx="134" cy="66" r="6" fill="${WHITE}"/><circle cx="70" cy="128" r="5" fill="${WHITE}"/><circle cx="100" cy="100" r="7" fill="${PLUM}"/>`;
    },
    denticles() {
      let s = '';
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const x = 46 + col * 36 + (row % 2) * 18, y = 52 + row * 32;
          if (Math.hypot(x - 100, y - 100) > 72) continue;
          s += `<path d="M${x - 15} ${y - 10} Q${x} ${y - 18} ${x + 15} ${y - 10} L${x + 10} ${y + 12} Q${x} ${y + 22} ${x - 10} ${y + 12} Z" fill="${BROWN}"/>`;
          s += `<path d="M${x - 6} ${y - 10} L${x - 4} ${y + 12} M${x} ${y - 12} L${x} ${y + 16} M${x + 6} ${y - 10} L${x + 4} ${y + 12}" stroke="${CYAN}" stroke-width="2.4" stroke-linecap="round"/>`;
        }
      }
      return s;
    },
    beak() {
      return `<path d="M20 150 q15 -10 30 0 t30 0 t30 0 t30 0 t30 0 t30 0" stroke="${BROWN}" stroke-width="6" fill="none" stroke-linecap="round"/>
        <circle cx="70" cy="86" r="36" fill="${CORAL}"/>
        <path d="M96 70 L184 96 L96 104 Z" fill="${INK}"/>
        <circle cx="78" cy="78" r="7" fill="${WHITE}"/><circle cx="80" cy="78" r="3.5" fill="${INK}"/>`;
    },
    mound() {
      return `<path d="M30 178 C44 150 54 110 70 84 C80 50 92 24 100 22 C110 24 120 50 132 84 C148 110 156 150 170 178 Z" fill="${BROWN}"/>
        <path d="M100 160 V48 M100 128 C84 118 78 104 76 92 M100 110 C116 100 122 88 124 74 M100 146 C120 140 134 132 140 122" stroke="${YELLOW}" stroke-width="5" fill="none" stroke-linecap="round"/>
        <path d="M100 36 v-16 m-8 8 l8 -8 l8 8" stroke="${WHITE}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    },
    wing() {
      const lobe = (cx, cy, rx, ry, rot) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#3C6CF0"/>`;
      let s = lobe(64, 76, 42, 30, -30) + lobe(136, 76, 42, 30, 30) + lobe(72, 134, 28, 22, 30) + lobe(128, 134, 28, 22, -30);
      for (let i = 0; i < 5; i++) {
        s += `<path d="M98 ${96 + i * 2} Q${66 - i * 8} ${70 - i * 6} ${36 + i * 4} ${54 + i * 8}" stroke="${CYAN}" stroke-width="2" fill="none"/>`;
        s += `<path d="M102 ${96 + i * 2} Q${134 + i * 8} ${70 - i * 6} ${164 - i * 4} ${54 + i * 8}" stroke="${CYAN}" stroke-width="2" fill="none"/>`;
      }
      return s + `<rect x="94" y="62" width="12" height="96" rx="6" fill="${INK}"/>`;
    },
    fin() {
      const bx = 40, by = 168, tx = 172, ty = 38, L = Math.hypot(tx - bx, ty - by);
      const dx = (tx - bx) / L, dy = (ty - by) / L, nx = dy, ny = -dx;
      let d = `M${bx} ${by}`;
      const steps = 7;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, w = 30 * (1 - t) + 3;
        const x = bx + dx * L * t + nx * w * -1, y = by + dy * L * t + ny * w * -1;
        d += ` A${r1(10 - t * 5)} ${r1(10 - t * 5)} 0 0 1 ${r1(x)} ${r1(y)}`;
      }
      d += ` L${tx} ${ty}`;
      for (let i = steps; i >= 0; i--) {
        const t = i / steps, w = 16 * (1 - t) + 2;
        d += ` L${r1(bx + dx * L * t + nx * w)} ${r1(by + dy * L * t + ny * w)}`;
      }
      return `<path d="${d} Z" fill="${PLUM}"/>`;
    },
    shell() {
      let s = `<path d="M62 168 C30 140 40 60 100 30 C150 34 166 90 142 140 C126 168 92 180 62 168 Z" fill="${PLUM}"/>`;
      for (let k = 1; k <= 4; k++) s += `<path d="M${62 + k * 4} ${168 - k * 6} C${40 + k * 8} ${140 - k * 4} ${52 + k * 8} ${70 + k * 6} ${100} ${34 + k * 14}" stroke="${CYAN}" stroke-width="3" fill="none" opacity=".7"/>`;
      return s + `<path d="M140 150 L176 172 M146 140 L182 150 M132 160 L160 186" stroke="${BROWN}" stroke-width="3"/>
        <circle cx="176" cy="172" r="5" fill="${CORAL}"/><circle cx="182" cy="150" r="5" fill="${CORAL}"/><circle cx="160" cy="186" r="5" fill="${CORAL}"/>`;
    },
    spines() {
      let s = `<ellipse cx="100" cy="112" rx="58" ry="70" fill="#4FA66A"/>`;
      const pts = [[70, 70], [120, 62], [90, 104], [136, 108], [64, 138], [108, 150], [100, 70], [70, 102]];
      pts.forEach(([x, y], i) => {
        s += `<path d="M${x} ${y} l-10 -14 M${x} ${y} l2 -18 M${x} ${y} l14 -12" stroke="${YELLOW}" stroke-width="3" stroke-linecap="round"/>`;
        if (i % 2 === 0) s += `<circle cx="${x + 2}" cy="${y - 20}" r="4" fill="${WHITE}"/>`;
      });
      return s;
    },
    bamboo() {
      let s = '';
      [[62, 22, 150], [100, 12, 170], [138, 34, 140]].forEach(([x, top, h]) => {
        s += `<rect x="${x - 12}" y="${top}" width="24" height="${h + 20}" rx="6" fill="#4FA66A"/>`;
        for (let y = top + 34; y < top + h; y += 36) s += `<rect x="${x - 14}" y="${y}" width="28" height="6" rx="3" fill="${BROWN}"/>`;
      });
      return s + `<path d="M112 60 q30 -20 54 -8 q-30 12 -54 8 Z M88 96 q-30 -18 -54 -6 q30 12 54 6 Z" fill="${YELLOW}"/>`;
    },
    feather() {
      let comb = '';
      for (let i = 0; i < 9; i++) { const x = 52 + i * 12, y = 150 - i * 13; comb += ` L${x + 3} ${y - 10} L${x + 8} ${y - 4}`; }
      return `<path d="M44 166 C60 110 100 50 168 30 C160 80 120 140 60 170 Z" fill="${BROWN}"/>
        <path d="M44 166${comb}" stroke="${YELLOW}" stroke-width="4" fill="none" stroke-linejoin="round"/>
        <path d="M30 182 L160 40" stroke="${WHITE}" stroke-width="4" stroke-linecap="round"/>`;
    },
    pappus() {
      let s = '';
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI + (i / 21) * Math.PI;
        const [x, y] = pol(100, 96, 66, a);
        s += `<line x1="100" y1="96" x2="${x}" y2="${y}" stroke="${PLUM}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="4" fill="${WHITE}"/>`;
      }
      return s + `<line x1="100" y1="96" x2="100" y2="170" stroke="${PLUM}" stroke-width="3"/><ellipse cx="100" cy="174" rx="6" ry="12" fill="${BROWN}"/>`;
    },
    glow() {
      return `<circle cx="100" cy="100" r="78" fill="${YELLOW}" opacity=".35"/><circle cx="100" cy="100" r="56" fill="${YELLOW}" opacity=".6"/>
        <circle cx="100" cy="100" r="34" fill="${YELLOW}"/>
        <path d="M100 52 v-20 M100 168 v-20 M52 100 h-20 M168 100 h-20 M66 66 l-14 -14 M134 134 l14 14 M134 66 l14 -14 M66 134 l-14 14" stroke="${WHITE}" stroke-width="5" stroke-linecap="round"/>`;
    },
    network() {
      const nodes = [[60, 60], [140, 54], [100, 100], [52, 140], [150, 140], [100, 168], [30, 100], [172, 96]];
      const edges = [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [0, 6], [6, 3], [1, 7], [7, 4], [0, 1]];
      let s = '';
      edges.forEach(([a, b], i) => { s += `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" stroke="${BROWN}" stroke-width="${i % 3 ? 4 : 8}" stroke-linecap="round"/>`; });
      nodes.forEach(([x, y], i) => { s += `<circle cx="${x}" cy="${y}" r="${i === 2 ? 14 : 9}" fill="${i === 2 ? CORAL : BROWN}"/>`; });
      return s;
    },
    leaf() {
      return `<path d="M100 20 C160 50 170 130 100 182 C30 130 40 50 100 20 Z" fill="#4FA66A"/>
        <path d="M100 30 V178 M100 70 L130 52 M100 70 L70 52 M100 104 L138 84 M100 104 L62 84 M100 138 L134 120 M100 138 L66 120" stroke="${MINT}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    },
    lily() {
      let s = `<circle cx="100" cy="100" r="80" fill="#4FA66A"/><circle cx="100" cy="100" r="80" fill="none" stroke="${CORAL}" stroke-width="8"/>`;
      for (let i = 0; i < 14; i++) { const [x, y] = pol(100, 100, 74, (i / 14) * Math.PI * 2); s += `<line x1="100" y1="100" x2="${x}" y2="${y}" stroke="${MINT}" stroke-width="4"/>`; }
      for (let r = 28; r < 76; r += 18) s += `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${MINT}" stroke-width="2"/>`;
      return s;
    },
  };

  /* Public: glyph svg markup. */
  window.glyphSVG = function (type, extraClass) {
    const fn = G[type] || G.leaf;
    return `<svg class="glyph ${extraClass || ''}" viewBox="0 0 200 200" aria-hidden="true">${fn()}</svg>`;
  };

  /* Wide diagram for the Mechanism section (droplet over bumps etc.) */
  window.diagramSVG = function (type) {
    return `<svg class="diagram" viewBox="0 0 200 200" aria-hidden="true">${(G[type] || G.leaf)()}</svg>`;
  };

  const S = (d, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  window.ICON = {
    globe: S('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5s1.3-6.7 3.9-9.5z"/>', 1.8),
    camera: S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    grid: S('<circle cx="7.6" cy="7.6" r="2.8"/><circle cx="16.4" cy="7.6" r="2.8"/><circle cx="7.6" cy="16.4" r="2.8"/><circle cx="16.4" cy="16.4" r="2.8"/>', 2.2),
    filter: S('<path d="M4 7h16M7 12h10M10 17h4"/>', 2.6),
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" aria-hidden="true"><path d="M12 4.5v15M4.5 12h15"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" aria-hidden="true"><path d="M4.5 12h15"/></svg>',
    locate: S('<circle cx="12" cy="12" r="6"/><path d="M12 2v3.3M12 18.7V22M2 12h3.3M18.7 12H22"/>', 2.2),
    user: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7" fill="currentColor"/><path d="M6 36c2-8 8-12 14-12s12 4 14 12z" fill="currentColor"/></svg>',
    close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
    flash: S('<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', 1.6),
    flip: S('<path d="M4.6 13.5A7.5 7.5 0 0 1 17.8 7.6M18.6 3.4V8h-4.6M19.4 10.5A7.5 7.5 0 0 1 6.2 16.4M5.4 20.6V16H10"/>', 2.2),
    share: S('<path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7"/>', 1.8),
    bookmark: S('<path d="M6 3h12v18l-6-5-6 5z"/>', 1.8),
    back: S('<path d="M15 5l-7 7 7 7"/>', 2.2),
    search: S('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', 2),
    chevron: S('<path d="M6 9l6 6 6-6"/>', 2.4),
    arrow: S('<path d="M5 12h14M13 6l6 6-6 6"/>', 2.6),
    upRight: S('<path d="M7 17L17 7M8 7h9v9"/>', 2.2),
    shuffle: S('<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>', 2),
    check: S('<path d="M5 12l5 5 9-10"/>', 2.6),
    pencil: S('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 2),
    image: S('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>', 1.8),
  };
})();
