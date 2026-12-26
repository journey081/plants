/* Plant inventory + Avery 5167 / 5160 multi-copy label printer.
   Counts are kept in localStorage; a shared link carries non-zero counts in the URL hash.
   Created with AI assistance for Journey018. */
(function () {
  'use strict';
  var PLANTS = (window.PLANTS_DATA || []).slice().sort(function (a, b) {
    return a.common.localeCompare(b.common, 'en', { sensitivity: 'base' }) || a.slug.localeCompare(b.slug);
  });
  var KEY = 'plants-inventory-v1';
  var bySlug = {};
  PLANTS.forEach(function (p, i) { bySlug[p.slug] = p; p._i = i; });
  var counts = {};

  function $(id) { return document.getElementById(id); }
  var list = $('list');

  function currentTemplate() {
    var sel = $('template');
    return LabelPDF.getTemplate(sel ? sel.value : '5167');
  }
  function isValidTemplate(id) {
    return Boolean(LabelPDF.TEMPLATES && Object.prototype.hasOwnProperty.call(LabelPDF.TEMPLATES, id));
  }
  function clampCount(v) {
    var n = Math.floor(Number(v));
    if (!isFinite(n) || n < 0) n = 0;
    if (n > 999) n = 999;
    return n;
  }
  function loadLocal() {
    try { var s = localStorage.getItem(KEY); if (s) return JSON.parse(s) || {}; } catch (e) {}
    return {};
  }
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify({ counts: counts, start: startAt(), template: currentTemplate().id })); } catch (e) {}
  }

  // ---- URL hash encoding: #inv=zz-plant:3,golden-pothos:2&start=7&template=5160 ----
  function encodeHash() {
    var parts = [];
    PLANTS.forEach(function (p) { var n = counts[p.slug] || 0; if (n > 0) parts.push(p.slug + ':' + n); });
    var h = 'inv=' + parts.join(',');
    if (startAt() !== 1) h += '&start=' + startAt();
    var tplId = currentTemplate().id;
    if (tplId !== '5167') h += '&template=' + tplId;
    return '#' + h;
  }
  function decodeHash(hash) {
    if (!hash || hash.indexOf('inv=') === -1) return null;
    var out = { counts: {}, start: null, template: null };
    var rawStart = null;
    hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='), k = kv.slice(0, i), v = decodeURIComponent(kv.slice(i + 1));
      if (k === 'inv') {
        v.split(',').forEach(function (pair) {
          if (!pair) return;
          var j = pair.lastIndexOf(':');
          var slug = j === -1 ? pair : pair.slice(0, j);
          var n = j === -1 ? 1 : clampCount(pair.slice(j + 1));
          if (bySlug[slug]) out.counts[slug] = n;
        });
      } else if (k === 'start') {
        var s = parseInt(v, 10); if (isFinite(s)) rawStart = s;
      } else if (k === 'template') {
        if (isValidTemplate(v)) out.template = v;
      }
    });
    var maxStart = LabelPDF.getTemplate(out.template || '5167').perPage;
    if (rawStart >= 1 && rawStart <= maxStart) out.start = rawStart;
    return out;
  }

  function startAt() {
    var s = parseInt($('start').value, 10);
    var max = currentTemplate().perPage;
    if (!(s >= 1 && s <= max)) s = 1;
    return s;
  }
  function syncTemplateUI() {
    var tpl = currentTemplate();
    var startEl = $('start');
    startEl.max = String(tpl.perPage);
    var s = parseInt(startEl.value, 10);
    if (!(s >= 1 && s <= tpl.perPage)) startEl.value = '1';
    $('start-lbl').textContent = 'Start at label # (1\u2013' + tpl.perPage + ')';
    $('st-sheets-lbl').textContent = tpl.name + ' sheets';
    $('pdf').textContent = 'Download ' + tpl.name + ' PDF';
  }

  // ---- Rendering ----
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function buildList() {
    var cats = {};
    PLANTS.forEach(function (p) { cats[p.category] = 1; });
    Object.keys(cats).sort().forEach(function (c) {
      var o = document.createElement('option'); o.value = c; o.textContent = c; $('f-cat').appendChild(o);
    });
    var html = '';
    PLANTS.forEach(function (p) {
      var search = [p.common, p.sci, p.category].concat(p.aliases || []).join(' ').toLowerCase();
      html += '<li class="row" data-slug="' + p.slug + '" data-cat="' + esc(p.category) + '" data-search="' + esc(search) + '">' +
        '<img src="../' + esc(p.img) + '" alt="" loading="lazy">' +
        '<div><div class="nm"><a href="../' + p.slug + '/">' + esc(p.common) + '</a></div><div class="sci">' + (p.sci_html || esc(p.sci)) + '</div></div>' +
        '<div class="step"><button type="button" class="minus" aria-label="Fewer ' + esc(p.common) + '">&minus;</button>' +
        '<input type="number" inputmode="numeric" min="0" max="999" step="1" value="0" aria-label="Count for ' + esc(p.common) + '">' +
        '<button type="button" class="plus" aria-label="More ' + esc(p.common) + '">+</button></div></li>';
    });
    list.innerHTML = html;
  }
  function rowFor(slug) { return list.querySelector('li.row[data-slug="' + slug + '"]'); }
  function refreshRows() {
    PLANTS.forEach(function (p) {
      var row = rowFor(p.slug), n = counts[p.slug] || 0;
      var inp = row.querySelector('input');
      if (document.activeElement !== inp || clampCount(inp.value) !== n) inp.value = n;
      row.classList.toggle('counted', n > 0);
      row.querySelector('.minus').disabled = n <= 0;
    });
    updateSummary();
    applyFilter();
  }
  function totals() {
    var types = 0, labels = 0;
    PLANTS.forEach(function (p) { var n = counts[p.slug] || 0; if (n > 0) { types++; labels += n; } });
    var sheets = labels ? Math.ceil((labels + startAt() - 1) / currentTemplate().perPage) : 0;
    return { types: types, labels: labels, sheets: sheets };
  }
  function updateSummary() {
    var t = totals();
    $('st-types').textContent = t.types;
    $('st-labels').textContent = t.labels;
    $('st-sheets').textContent = t.sheets;
    $('pdf').disabled = t.labels === 0;
  }
  function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019']/g, ''); }
  var onlyCounted = false;
  function applyFilter() {
    var terms = norm($('q').value).split(/\s+/).filter(Boolean), cat = $('f-cat').value, shown = 0;
    Array.prototype.forEach.call(list.children, function (row) {
      var s = norm(row.getAttribute('data-search'));
      var ok = terms.every(function (t) { return s.indexOf(t) !== -1; });
      if (ok && cat) ok = row.getAttribute('data-cat') === cat;
      if (ok && onlyCounted) ok = (counts[row.getAttribute('data-slug')] || 0) > 0;
      row.hidden = !ok;
      if (ok) shown++;
    });
    $('listcount').textContent = 'Showing ' + shown + ' of ' + PLANTS.length + ' plants';
  }
  function setCount(slug, n) {
    n = clampCount(n);
    if (n > 0) counts[slug] = n; else delete counts[slug];
    saveLocal();
    refreshRows();
  }
  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3500);
  }

  // ---- CSV ----
  function csvCell(s) { s = String(s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function toCSV() {
    var lines = ['slug,common_name,count'];
    PLANTS.forEach(function (p) { lines.push([p.slug, csvCell(p.common), counts[p.slug] || 0].join(',')); });
    return lines.join('\r\n') + '\r\n';
  }
  function parseCSV(text) {
    var rows = [], row = [], cell = '', q = false;
    text = text.replace(/^\uFEFF/, '');
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }
  function importCSV(text) {
    var rows = parseCSV(text);
    if (!rows.length) return { ok: 0, bad: ['empty file'] };
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var si = head.indexOf('slug'), ci = head.indexOf('count'), ni = head.indexOf('common_name');
    var start = 1;
    if (si === -1 && ci === -1) { si = 0; ni = rows[0].length > 2 ? 1 : -1; ci = rows[0].length > 2 ? 2 : 1; start = 0; }
    if (ci === -1) ci = rows[0].length - 1;
    var byName = {};
    PLANTS.forEach(function (p) { byName[norm(p.common)] = p.slug; });
    var next = {}, ok = 0, bad = [];
    for (var r = start; r < rows.length; r++) {
      var slug = si !== -1 ? rows[r][si].trim() : '';
      if (!bySlug[slug] && ni !== -1) slug = byName[norm(rows[r][ni])] || slug;
      if (!bySlug[slug]) { bad.push(rows[r].join(',')); continue; }
      next[slug] = clampCount(rows[r][ci]);
      ok++;
    }
    if (ok) {
      counts = {};
      Object.keys(next).forEach(function (s) { if (next[s] > 0) counts[s] = next[s]; });
      saveLocal(); refreshRows();
    }
    return { ok: ok, bad: bad };
  }

  function download(blob, name) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  function stamp() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  // ---- Wire up ----
  buildList();
  var saved = loadLocal();
  counts = (saved && saved.counts) || {};
  if (saved && isValidTemplate(saved.template)) $('template').value = saved.template;
  if (saved && saved.start) $('start').value = saved.start;
  var fromHash = decodeHash(location.hash);
  var hashNotice = '';
  if (fromHash) {
    counts = fromHash.counts;
    if (fromHash.template) $('template').value = fromHash.template;
    if (fromHash.start) $('start').value = fromHash.start;
    hashNotice = 'Loaded counts from the shared inventory link.';
  }
  syncTemplateUI();
  Object.keys(counts).forEach(function (s) { if (!bySlug[s] || !clampCount(counts[s])) delete counts[s]; else counts[s] = clampCount(counts[s]); });
  saveLocal();
  refreshRows();
  if (hashNotice) { $('xfermsg').textContent = hashNotice; toast(hashNotice); }

  list.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var row = b.closest('li.row'), slug = row.getAttribute('data-slug');
    var n = counts[slug] || 0;
    if (b.classList.contains('plus')) setCount(slug, n + 1);
    if (b.classList.contains('minus')) setCount(slug, n - 1);
  });
  list.addEventListener('input', function (e) {
    if (e.target.tagName !== 'INPUT') return;
    var slug = e.target.closest('li.row').getAttribute('data-slug');
    if (e.target.value === '') { counts[slug] && delete counts[slug]; saveLocal(); updateSummary(); return; }
    setCount(slug, e.target.value);
  });
  list.addEventListener('change', function (e) {
    if (e.target.tagName !== 'INPUT') return;
    var slug = e.target.closest('li.row').getAttribute('data-slug');
    setCount(slug, e.target.value);
  });
  $('q').addEventListener('input', applyFilter);
  $('f-cat').addEventListener('change', applyFilter);
  $('template').addEventListener('change', function () { syncTemplateUI(); saveLocal(); updateSummary(); });
  $('start').addEventListener('change', function () { $('start').value = startAt(); saveLocal(); updateSummary(); });
  $('start').addEventListener('input', updateSummary);
  $('all1').addEventListener('click', function () {
    if (totals().labels && !confirm('Set every plant to 1? This replaces your current counts.')) return;
    counts = {}; PLANTS.forEach(function (p) { counts[p.slug] = 1; }); saveLocal(); refreshRows();
  });
  $('clear').addEventListener('click', function () {
    if (totals().labels && !confirm('Clear all counts?')) return;
    counts = {}; saveLocal(); refreshRows();
  });
  $('only').addEventListener('click', function () {
    onlyCounted = !onlyCounted; this.setAttribute('aria-pressed', onlyCounted ? 'true' : 'false'); applyFilter();
  });

  $('pdf').addEventListener('click', function () {
    var labels = LabelPDF.expandLabels(PLANTS, counts);
    if (!labels.length) { $('pdfmsg').textContent = 'Count at least one plant first.'; return; }
    var tpl = currentTemplate();
    var res = LabelPDF.buildPdf(labels, { startAt: startAt(), template: tpl.id });
    download(new Blob([res.bytes], { type: 'application/pdf' }), 'plant-labels_avery-' + tpl.id + '_inventory_' + stamp() + '.pdf');
    $('pdfmsg').textContent = 'Made ' + res.labels + ' ' + tpl.name + ' label' + (res.labels === 1 ? '' : 's') + ' on ' + res.pages + ' sheet' + (res.pages === 1 ? '' : 's') +
      (res.startAt > 1 ? ', starting at label #' + res.startAt : '') + '.' + (res.overflows.length ? ' Check text fit for: ' + res.overflows.join(', ') : '');
  });

  $('csv-export').addEventListener('click', function () {
    download(new Blob([toCSV()], { type: 'text/csv;charset=utf-8' }), 'plant-inventory_' + stamp() + '.csv');
    $('xfermsg').textContent = 'CSV exported.';
  });
  $('csv-import').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return;
    var input = this;
    var reader = new FileReader();
    reader.onload = function () {
      if (totals().labels && !confirm('Import this CSV? It replaces your current counts.')) { input.value = ''; return; }
      var r = importCSV(String(reader.result));
      $('xfermsg').textContent = 'Imported ' + r.ok + ' row' + (r.ok === 1 ? '' : 's') + (r.bad.length ? '; skipped ' + r.bad.length + ' unrecognized row(s).' : '.');
      input.value = '';
    };
    reader.readAsText(f);
  });
  $('share').addEventListener('click', function () {
    var url = location.origin + location.pathname + encodeHash();
    var box = $('shareurl');
    function showBox(msg) { box.hidden = false; box.value = url; box.focus(); box.select(); $('xfermsg').textContent = msg; }
    if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      navigator.share({ title: 'Plant inventory', url: url }).then(function () { $('xfermsg').textContent = 'Inventory link shared.'; }, function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { $('xfermsg').textContent = 'Inventory link copied. Open it on your PC to load these counts.'; box.hidden = false; box.value = url; },
        function () { showBox('Copy the link below.'); });
    } else showBox('Copy the link below.');
  });


  window.addEventListener('hashchange', function () {
    var h = decodeHash(location.hash);
    if (!h) return;
    counts = h.counts;
    if (h.template) $('template').value = h.template;
    syncTemplateUI();
    if (h.start) $('start').value = h.start;
    saveLocal(); refreshRows();
    $('xfermsg').textContent = 'Loaded counts from the shared inventory link.';
    toast('Loaded counts from the shared inventory link.');
  });

  // Expose for automated tests.
  window.PlantInventory = { encodeHash: encodeHash, decodeHash: decodeHash, toCSV: toCSV, importCSV: importCSV, getCounts: function () { return counts; }, getTemplate: function () { return currentTemplate().id; } };
})();
