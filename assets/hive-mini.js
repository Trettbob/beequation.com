// The small honeycomb player used on the home page and in Learn pages. Local file, no third-party code.
// HiveMini({svg, msg, next, count, puzzles, countText(i, P), ask(p), nextText, lastText, no, finish})
// Each puzzle: {op: 'add'|'mul', cells: [numbers], answer: index, pair: [index, index]}.
// Learn pages call it through a <section data-hive-mini> block (built by tools/build-learn.py), see the end of this file.
(function () {
  const ROWS = { 4: [1, 2, 1], 5: [2, 1, 2], 7: [2, 3, 2], 9: [1, 2, 3, 2, 1] };
  const SQ3 = Math.sqrt(3), R = 50, W = SQ3 * R;
  const NS = 'http://www.w3.org/2000/svg';
  const pts = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k - Math.PI / 2; return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1); }).join(' ');
  function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }

  function HiveMini(o) {
    const { svg, msg, next, count, puzzles: P } = o;
    let i = 0, done = false;
    function draw() {
      const p = P[i], rows = ROWS[p.cells.length], widest = Math.max(...rows);
      const Wd = widest * W, H = (rows.length - 1) * 1.5 * R + 2 * R;
      svg.setAttribute('viewBox', `0 0 ${Wd} ${H}`);
      svg.replaceChildren();
      let n = 0;
      rows.forEach((cnt, row) => { for (let c = 0; c < cnt; c++, n++) {
        const x = Wd / 2 + (c - (cnt - 1) / 2) * W, y = R + row * 1.5 * R, idx = n, v = String(p.cells[idx]);
        const g = el('g', { class: 'cell', role: 'button', tabindex: '0', 'aria-label': v }, svg);
        el('polygon', { class: 'face', points: pts(x, y, R * 0.94), fill: '#222938' }, g);
        const t = el('text', { x, y: y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': v.length > 2 ? 30 : 36, fill: '#F2F4F8' }, g);
        t.textContent = v;
        g.addEventListener('click', () => tap(idx, g));
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(idx, g); } });
      } });
      count.textContent = o.countText(i, P);
      msg.className = ''; msg.innerHTML = o.ask(p);
      next.hidden = true; done = false;
    }
    // The instruction stays up after a wrong tap, with the nudge underneath it.
    function tap(idx, g) {
      if (done) return;
      const p = P[i], cells = svg.querySelectorAll('.cell');
      if (idx === p.answer) {
        done = true;
        cells.forEach((c, k) => { const f = c.querySelector('polygon'), t = c.querySelector('text');
          if (k === p.answer) { f.setAttribute('fill', '#FFB020'); t.setAttribute('fill', '#12161F'); }
          else if (p.pair.includes(k)) { f.setAttribute('fill', '#4A3A17'); t.setAttribute('fill', '#FFD27A'); } });
        msg.className = 'eq';
        msg.textContent = `${p.cells[p.pair[0]]} ${p.op === 'add' ? '+' : '×'} ${p.cells[p.pair[1]]} = ${p.cells[p.answer]}`;
        next.textContent = i < P.length - 1 ? o.nextText : o.lastText;
        next.hidden = false;
      } else {
        g.classList.remove('shake'); void g.getBBox(); g.classList.add('shake');
        msg.className = ''; msg.innerHTML = o.ask(p); const no = document.createElement('span'); no.className = 'no'; no.textContent = o.no; msg.append(no);
      }
    }
    next.addEventListener('click', () => { if (i < P.length - 1) { i++; draw(); svg.querySelector('.cell').focus(); } else { o.finish(); } });
    draw();
  }
  window.HiveMini = HiveMini;

  // Learn pages: <section data-hive-mini data-ask-add data-ask-mul data-count data-next data-last data-no data-href>
  // with .hm-board, .hm-msg, .hm-next, .hm-count and the puzzles as JSON in <script type="application/json">.
  // The static fallback (.hm-static) is shown until this runs.
  document.querySelectorAll('[data-hive-mini]').forEach(box => {
    const d = box.dataset, q = s => box.querySelector(s);
    const puzzles = JSON.parse(q('script[type="application/json"]').textContent);
    const st = q('.hm-static'); if (st) st.hidden = true;
    q('.hm-live').hidden = false;
    HiveMini({ svg: q('.hm-board'), msg: q('.hm-msg'), next: q('.hm-next'), count: q('.hm-count'), puzzles,
      countText: (i, P) => d.count.replace('{n}', i + 1).replace('{of}', P.length),
      ask: p => p.op === 'add' ? d.askAdd : d.askMul,
      nextText: d.next, lastText: d.last, no: d.no,
      finish: () => { location.href = d.href; } });
  });
})();
