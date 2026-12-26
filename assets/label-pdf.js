/* Avery 5167 & Avery 5160 plant label PDF builder (pure JS, vector output, no
   dependencies besides the bundled QRGen). Avery 5167 mirrors make_avery5167.py
   geometry and layout; Avery 5160 uses the standard 30-up address label layout.
   Works in the browser (window.LabelPDF) and in Node (module.exports).
   Created with AI assistance for Journey018. */
(function (root) {
  'use strict';

  // ---- Label sheet templates (US Letter, 612 x 792 pt) ----
  // Avery 5167: gLabels values, same as make_avery5167.py.
  // Avery 5160: standard 30-up address label layout
  //             (2-5/8" x 1", 3 x 10, 3/16" side margins, 1/8" col gap, 1/2" top/bottom).
  var IN = 72;
  var TEMPLATES = {
    '5167': {
      id: '5167',
      name: 'Avery 5167',
      pageW: 612, pageH: 792,
      labelW: 1.75 * IN, labelH: 0.5 * IN,
      left: 0.28125 * IN, top: 0.5 * IN,
      hPitch: 2.0625 * IN, vPitch: 0.5 * IN,
      cols: 4, rows: 20, perPage: 80,
      padX: 0.04 * IN, padY: 0.04 * IN,
      qrSize: 0.40 * IN, qrGap: 0.04 * IN,
      minFont: 5.0, commonMax: 8.0, sciOffset: 1.15, gapPt: 0.6,
      maxCommonLines: 2, maxSciLines: 2
    },
    '5160': {
      id: '5160',
      name: 'Avery 5160',
      pageW: 612, pageH: 792,
      labelW: 2.625 * IN, labelH: 1.0 * IN,
      left: 0.1875 * IN, top: 0.5 * IN,
      hPitch: 2.75 * IN, vPitch: 1.0 * IN,
      cols: 3, rows: 10, perPage: 30,
      padX: 0.09 * IN, padY: 0.08 * IN,
      qrSize: 0.80 * IN, qrGap: 0.09 * IN,
      minFont: 6.5, commonMax: 12.0, sciOffset: 2.0, gapPt: 2.0,
      maxCommonLines: 3, maxSciLines: 3
    }
  };
  var DEFAULT_TEMPLATE = '5167';
  var T = TEMPLATES[DEFAULT_TEMPLATE];
  function getTemplate(tplOrId) {
    if (!tplOrId) return T;
    if (typeof tplOrId === 'string') return TEMPLATES[tplOrId] || T;
    return tplOrId;
  }
  var QR_BORDER = 4;
  var BASE_URL = 'https://journey081.github.io/plants/';

  // ---- Standard PDF font widths (1/1000 em); identical to Liberation metrics ----
  var W_HELV_BOLD = {" ":278,"!":333,"\"":474,"#":556,"$":556,"%":889,"&":722,"'":238,"(":333,")":333,"*":389,"+":584,",":278,"-":333,".":278,"/":278,"0":556,"1":556,"2":556,"3":556,"4":556,"5":556,"6":556,"7":556,"8":556,"9":556,":":333,";":333,"<":584,"=":584,">":584,"?":611,"@":975,"A":722,"B":722,"C":722,"D":722,"E":667,"F":611,"G":778,"H":722,"I":278,"J":556,"K":722,"L":611,"M":833,"N":722,"O":778,"P":667,"Q":778,"R":722,"S":667,"T":611,"U":722,"V":667,"W":944,"X":667,"Y":667,"Z":611,"[":333,"\\":278,"]":333,"^":584,"_":556,"`":333,"a":556,"b":611,"c":556,"d":611,"e":556,"f":333,"g":611,"h":611,"i":278,"j":278,"k":556,"l":278,"m":889,"n":611,"o":611,"p":611,"q":611,"r":389,"s":556,"t":333,"u":611,"v":556,"w":778,"x":556,"y":556,"z":500,"{":389,"|":280,"}":389,"~":584,"\u2018":278,"\u2019":278,"\u201c":500,"\u201d":500,"\u00d7":584,"\u2013":556,"\u2014":1000,"\u00e9":556};
  var W_TIMES = {" ":250,"!":333,"\"":408,"#":500,"$":500,"%":833,"&":778,"'":180,"(":333,")":333,"*":500,"+":564,",":250,"-":333,".":250,"/":278,"0":500,"1":500,"2":500,"3":500,"4":500,"5":500,"6":500,"7":500,"8":500,"9":500,":":278,";":278,"<":564,"=":564,">":564,"?":444,"@":921,"A":722,"B":667,"C":667,"D":722,"E":611,"F":556,"G":722,"H":722,"I":333,"J":389,"K":722,"L":611,"M":889,"N":722,"O":722,"P":556,"Q":722,"R":667,"S":556,"T":611,"U":722,"V":722,"W":944,"X":722,"Y":722,"Z":611,"[":333,"\\":278,"]":333,"^":469,"_":500,"`":333,"a":444,"b":500,"c":444,"d":500,"e":444,"f":333,"g":500,"h":500,"i":278,"j":278,"k":500,"l":278,"m":778,"n":500,"o":500,"p":500,"q":500,"r":333,"s":389,"t":278,"u":500,"v":500,"w":722,"x":500,"y":500,"z":444,"{":480,"|":200,"}":480,"~":541,"\u2018":333,"\u2019":333,"\u201c":444,"\u201d":444,"\u00d7":564,"\u2013":500,"\u2014":1000,"\u00e9":444};
  var W_TIMES_IT = {" ":250,"!":333,"\"":420,"#":500,"$":500,"%":833,"&":778,"'":214,"(":333,")":333,"*":500,"+":675,",":250,"-":333,".":250,"/":278,"0":500,"1":500,"2":500,"3":500,"4":500,"5":500,"6":500,"7":500,"8":500,"9":500,":":333,";":333,"<":675,"=":675,">":675,"?":500,"@":920,"A":611,"B":611,"C":667,"D":722,"E":611,"F":611,"G":722,"H":722,"I":333,"J":444,"K":667,"L":556,"M":833,"N":667,"O":722,"P":611,"Q":722,"R":611,"S":500,"T":556,"U":722,"V":611,"W":833,"X":611,"Y":556,"Z":556,"[":389,"\\":278,"]":389,"^":422,"_":500,"`":333,"a":500,"b":500,"c":444,"d":500,"e":444,"f":278,"g":500,"h":500,"i":278,"j":278,"k":444,"l":278,"m":722,"n":500,"o":500,"p":500,"q":500,"r":389,"s":389,"t":278,"u":500,"v":444,"w":667,"x":444,"y":444,"z":389,"{":400,"|":275,"}":400,"~":541,"\u2018":333,"\u2019":333,"\u201c":556,"\u201d":556,"\u00d7":675,"\u2013":500,"\u2014":889,"\u00e9":444};
  var FONTS = {
    HB: { res: 'F1', base: 'Helvetica-Bold', w: W_HELV_BOLD },
    TR: { res: 'F2', base: 'Times-Roman', w: W_TIMES },
    TI: { res: 'F3', base: 'Times-Italic', w: W_TIMES_IT }
  };

  function textWidth(text, fontKey, size) {
    var w = FONTS[fontKey].w, sum = 0;
    for (var i = 0; i < text.length; i++) {
      var cw = w[text[i]];
      sum += (cw === undefined) ? 500 : cw;
    }
    return sum * size / 1000;
  }

  // WinAnsi byte mapping for characters outside ASCII.
  var WINANSI = { '\u2018': 0x91, '\u2019': 0x92, '\u201c': 0x93, '\u201d': 0x94, '\u2013': 0x96, '\u2014': 0x97, '\u00d7': 0xd7, '\u2022': 0x95, '\u00a0': 0xa0 };
  function pdfString(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], code = ch.charCodeAt(0);
      if (WINANSI[ch] !== undefined) code = WINANSI[ch];
      if (ch === '(' || ch === ')' || ch === '\\') out += '\\' + ch;
      else if (code < 32 || code > 126) out += '\\' + ('00' + code.toString(8)).slice(-3);
      else out += ch;
    }
    return out;
  }
  function fmt(n) { var s = (Math.round(n * 1000) / 1000).toString(); return s; }

  // ---- Scientific-name styling (same rules as make_avery5167.py) ----
  var ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', times: '\u00d7', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', ndash: '\u2013', mdash: '\u2014' };
  function decodeEntities(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
      if (e[0] === '#') {
        var n = (e[1] === 'x' || e[1] === 'X') ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return isNaN(n) ? m : String.fromCodePoint(n);
      }
      return ENTITIES[e.toLowerCase()] !== undefined ? ENTITIES[e.toLowerCase()] : m;
    });
  }
  function parseBotanicalHtml(fragment) {
    var runs = [], italic = 0;
    var re = /<[^>]+>|[^<]+/g, m;
    while ((m = re.exec(fragment))) {
      var tok = m[0];
      if (tok[0] === '<') {
        var t = tok.toLowerCase();
        if (/^<(em|i)(\s|>)/.test(t)) italic++;
        else if (/^<\/(em|i)\s*>/.test(t) && italic) italic--;
      } else {
        runs.push([decodeEntities(tok), italic > 0]);
      }
    }
    return mergeRuns(runs);
  }
  function mergeRuns(runs) {
    var out = [];
    runs.forEach(function (r) {
      if (!r[0]) return;
      if (out.length && out[out.length - 1][1] === r[1]) out[out.length - 1] = [out[out.length - 1][0] + r[0], r[1]];
      else out.push([r[0], r[1]]);
    });
    return out;
  }
  var CULTIVAR_SRC = "(\u2018[^\u2019]+\u2019|'[^']+'|\u201c[^\u201d]+\u201d|\"[^\"]+\")";
  var PAREN_SRC = "(\\([^)]+\\))";
  var HYBRID_SRC = "(\\s(?:\u00d7|x)\\s)";
  function splitKeep(text, src) {
    var re = new RegExp(src, 'g'), parts = [], last = 0, m;
    while ((m = re.exec(text))) {
      parts.push(text.slice(last, m.index));
      parts.push(m[0]);
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    parts.push(text.slice(last));
    return parts;
  }
  function fullMatch(text, src) { return new RegExp('^' + src + '$').test(text); }
  function fixHybrid(bit) { return bit.replace(' x ', ' \u00d7 ').replace(' X ', ' \u00d7 '); }
  function uprightSpecials(runs) {
    var out = [];
    runs.forEach(function (r) {
      var text = r[0];
      if (!r[1]) { out.push([text, false]); return; }
      splitKeep(text, CULTIVAR_SRC).forEach(function (part) {
        if (!part) return;
        if (fullMatch(part, CULTIVAR_SRC)) { out.push([part, false]); return; }
        splitKeep(part, HYBRID_SRC).forEach(function (bit) {
          if (!bit) return;
          if (fullMatch(bit, HYBRID_SRC)) out.push([fixHybrid(bit), false]);
          else out.push([bit, true]);
        });
      });
    });
    return mergeRuns(out);
  }
  function plainToRuns(text) {
    text = decodeEntities(text).trim();
    if (/<\/?(em|i)>/i.test(text)) return uprightSpecials(parseBotanicalHtml(text));
    var runs = [];
    splitKeep(text, CULTIVAR_SRC).forEach(function (part) {
      if (!part) return;
      if (fullMatch(part, CULTIVAR_SRC)) { runs.push([part, false]); return; }
      splitKeep(part, PAREN_SRC).forEach(function (chunk) {
        if (!chunk) return;
        if (fullMatch(chunk, PAREN_SRC)) { runs.push([chunk, false]); return; }
        splitKeep(chunk, HYBRID_SRC).forEach(function (bit) {
          if (!bit) return;
          if (fullMatch(bit, HYBRID_SRC)) runs.push([fixHybrid(bit), false]);
          else runs.push([bit, true]);
        });
      });
    });
    return mergeRuns(runs);
  }
  var AUTHORITY = /^\s*(?:L\.|Lam\.|Mill\.|Thunb\.|[A-Z][a-z]+\.)$/;
  function stripTrailingAuthority(runs) {
    var out = runs.map(function (r) { return [r[0], r[1]]; });
    while (out.length && !out[out.length - 1][1] && AUTHORITY.test(out[out.length - 1][0])) out.pop();
    if (out.length) {
      var text = out[out.length - 1][0], trimmed = text.replace(/\s+$/, '');
      if (trimmed !== text) {
        out[out.length - 1][0] = trimmed;
        if (!trimmed) out.pop();
      }
    }
    return mergeRuns(out);
  }
  function scientificRuns(plant) {
    var src = plant.sci_html || plant.sci || '';
    var runs = /<\/?(em|i)>/i.test(src) ? uprightSpecials(parseBotanicalHtml(src)) : plainToRuns(src);
    return stripTrailingAuthority(runs);
  }

  // ---- Wrapping and fitting ----
  function wrapPlain(text, fontKey, size, maxWidth) {
    var words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var lines = [], current = words[0];
    for (var i = 1; i < words.length; i++) {
      var trial = current + ' ' + words[i];
      if (textWidth(trial, fontKey, size) <= maxWidth) current = trial;
      else { lines.push(current); current = words[i]; }
    }
    lines.push(current);
    return lines;
  }
  function sliceRuns(runs, start, end) {
    var out = [], pos = 0;
    runs.forEach(function (r) {
      var a = pos, b = pos + r[0].length;
      var s = Math.max(start, a), e = Math.min(end, b);
      if (s < e) out.push([r[0].slice(s - a, e - a), r[1]]);
      pos = b;
    });
    return out;
  }
  function scientificTokens(runs) {
    var plain = runs.map(function (r) { return r[0]; }).join('');
    if (!plain) return [];
    var re = /\u2018[^\u2019]+\u2019|'[^']+'|\u201c[^\u201d]+\u201d|"[^"]+"|\([^)]*\)|\s+|[^\s()]+/g;
    var tokens = [], m;
    while ((m = re.exec(plain))) tokens.push(sliceRuns(runs, m.index, m.index + m[0].length));
    return tokens;
  }
  function runFont(italic) { return italic ? 'TI' : 'TR'; }
  function runsWidth(runs, size) {
    return runs.reduce(function (s, r) { return s + textWidth(r[0], runFont(r[1]), size); }, 0);
  }
  function wrapRuns(runs, size, maxWidth) {
    var tokens = scientificTokens(runs);
    if (!tokens.length) return [];
    var lines = [[]], used = 0;
    tokens.forEach(function (token) {
      var text = token.map(function (r) { return r[0]; }).join('');
      var isSpace = /^\s+$/.test(text);
      var width = runsWidth(token, size);
      if (!lines[lines.length - 1].length && isSpace) return;
      if (lines[lines.length - 1].length && used + width > maxWidth && !isSpace) { lines.push([]); used = 0; }
      if (!lines[lines.length - 1].length && isSpace) return;
      lines[lines.length - 1] = lines[lines.length - 1].concat(token);
      used += width;
    });
    return lines.map(function (line) {
      while (line.length && /^\s+$/.test(line[line.length - 1][0])) line = line.slice(0, -1);
      return line.length ? mergeRuns(line) : [];
    }).filter(function (ln) { return ln.length; });
  }
  function fitLabelText(common, sciRuns, maxWidth, maxHeight, tpl) {
    tpl = tpl || T;
    var size = tpl.commonMax, best = null, candidate = null;
    var maxCommonLines = tpl.maxCommonLines || 2;
    var maxSciLines = tpl.maxSciLines || 2;
    while (size + 1e-6 >= tpl.minFont) {
      var sciSize = Math.max(tpl.minFont, size - tpl.sciOffset);
      var commonLines = wrapPlain(common, 'HB', size, maxWidth);
      var sciLines = wrapRuns(sciRuns, sciSize, maxWidth);
      var commonLeading = size * 1.12, sciLeading = sciSize * 1.15, gap = tpl.gapPt;
      var height = 0;
      if (commonLines.length) height += commonLeading * commonLines.length;
      if (commonLines.length && sciLines.length) height += gap;
      if (sciLines.length) height += sciLeading * sciLines.length;
      var overflow = height > maxHeight;
      var tooMany = commonLines.length > maxCommonLines || sciLines.length > maxSciLines;
      var lineOverflow = commonLines.some(function (l) { return textWidth(l, 'HB', size) > maxWidth + 0.2; }) ||
        sciLines.some(function (l) { return runsWidth(l, sciSize) > maxWidth + 0.2; });
      candidate = { commonSize: size, sciSize: sciSize, commonLines: commonLines, sciLines: sciLines,
        commonLeading: commonLeading, sciLeading: sciLeading, gap: gap, height: height, overflow: overflow || lineOverflow };
      if (!overflow && !tooMany && !lineOverflow) return candidate;
      best = candidate;
      size -= 0.15;
    }
    return best || candidate;
  }

  // ---- Layout ----
  function labelOrigin(indexOnPage, tplOrId) {
    var tpl = getTemplate(tplOrId);
    var col = indexOnPage % tpl.cols, row = Math.floor(indexOnPage / tpl.cols);
    return [tpl.left + col * tpl.hPitch, tpl.pageH - tpl.top - (row + 1) * tpl.vPitch];
  }
  function plantUrl(slug) { return BASE_URL + slug + '/'; }

  function drawLabel(ops, plant, origin, tpl, opts) {
    var x = origin[0], y = origin[1];
    if (opts && opts.guides) {
      ops.push('q 0.75 0.75 0.75 RG 0.3 w ' + fmt(x) + ' ' + fmt(y) + ' ' + fmt(tpl.labelW) + ' ' + fmt(tpl.labelH) + ' re S Q');
    }
    var qrX = x + tpl.padX, qrY = y + (tpl.labelH - tpl.qrSize) / 2;
    var matrix = root.QRGen.matrix(plantUrl(plant.slug), 'M');
    var modules = matrix.length, total = modules + 2 * QR_BORDER, mod = tpl.qrSize / total;
    ops.push('q 1 1 1 rg ' + fmt(qrX) + ' ' + fmt(qrY) + ' ' + fmt(tpl.qrSize) + ' ' + fmt(tpl.qrSize) + ' re f');
    ops.push('0 0 0 rg');
    for (var r = 0; r < modules; r++) {
      for (var c = 0; c < modules; c++) {
        if (!matrix[r][c]) continue;
        ops.push(fmt(qrX + (c + QR_BORDER) * mod) + ' ' + fmt(qrY + (modules - 1 - r + QR_BORDER) * mod) + ' ' + fmt(mod + 0.05) + ' ' + fmt(mod + 0.05) + ' re f');
      }
    }
    ops.push('Q');
    var textX = qrX + tpl.qrSize + tpl.qrGap;
    var maxW = (x + tpl.labelW - tpl.padX) - textX;
    var maxH = tpl.labelH - 2 * tpl.padY;
    var layout = fitLabelText(plant.common, scientificRuns(plant), maxW, maxH, tpl);
    var textTop = y + (tpl.labelH + layout.height) / 2;
    var cursor = textTop;
    ops.push('0.08 0.08 0.08 rg');
    layout.commonLines.forEach(function (line) {
      cursor -= layout.commonLeading;
      ops.push('BT /F1 ' + fmt(layout.commonSize) + ' Tf 1 0 0 1 ' + fmt(textX) + ' ' + fmt(cursor + layout.commonSize * 0.15) + ' Tm (' + pdfString(line) + ') Tj ET');
    });
    if (layout.commonLines.length && layout.sciLines.length) cursor -= layout.gap;
    layout.sciLines.forEach(function (line) {
      cursor -= layout.sciLeading;
      var baseline = cursor + layout.sciSize * 0.15, tx = textX;
      line.forEach(function (run) {
        var fk = runFont(run[1]);
        ops.push('BT /' + FONTS[fk].res + ' ' + fmt(layout.sciSize) + ' Tf 1 0 0 1 ' + fmt(tx) + ' ' + fmt(baseline) + ' Tm (' + pdfString(run[0]) + ') Tj ET');
        tx += textWidth(run[0], fk, layout.sciSize);
      });
    });
    var overflow = layout.overflow || cursor < y + tpl.padY - 0.4 || textTop > y + tpl.labelH - tpl.padY + 0.4;
    return { overflow: overflow, common: plant.common };
  }

  /* Expand counts into a label list. counts: {slug: n}. Plants printed in the
     order given (plants array), skipping zero counts; each repeated n times. */
  function expandLabels(plants, counts) {
    var out = [];
    plants.forEach(function (p) {
      var n = Math.max(0, Math.floor(Number(counts[p.slug]) || 0));
      for (var i = 0; i < n; i++) out.push(p);
    });
    return out;
  }

  function buildPdf(labels, options) {
    options = options || {};
    var tpl = getTemplate(options.template);
    var start = Math.floor(Number(options.startAt) || 1);
    if (!(start >= 1 && start <= tpl.perPage)) start = 1;
    var slots = [];
    for (var i = 0; i < start - 1; i++) slots.push(null);
    labels.forEach(function (p) { slots.push(p); });
    var pages = Math.max(1, Math.ceil(slots.length / tpl.perPage));
    var overflows = [];
    var pageStreams = [];
    for (var pg = 0; pg < pages; pg++) {
      var ops = [];
      for (var k = 0; k < tpl.perPage; k++) {
        var idx = pg * tpl.perPage + k;
        if (idx >= slots.length) break;
        if (!slots[idx]) continue;
        var info = drawLabel(ops, slots[idx], labelOrigin(k, tpl), tpl, options);
        if (info.overflow) overflows.push(info.common);
      }
      pageStreams.push(ops.join('\n') + '\n');
    }
    // Assemble PDF objects.
    var objs = [];
    function add(body) { objs.push(body); return objs.length; }
    var catalogId = add(null), pagesId = add(null);
    var fontIds = {};
    ['HB', 'TR', 'TI'].forEach(function (fk) {
      fontIds[fk] = add('<< /Type /Font /Subtype /Type1 /BaseFont /' + FONTS[fk].base + ' /Encoding /WinAnsiEncoding >>');
    });
    var kids = [];
    pageStreams.forEach(function (stream) {
      var contentId = add('<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream');
      var pageId = add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + tpl.pageW + ' ' + tpl.pageH + '] /Resources << /Font << /F1 ' + fontIds.HB + ' 0 R /F2 ' + fontIds.TR + ' 0 R /F3 ' + fontIds.TI + ' 0 R >> >> /Contents ' + contentId + ' 0 R >>');
      kids.push(pageId + ' 0 R');
    });
    objs[catalogId - 1] = '<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>';
    objs[pagesId - 1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
    var infoId = add('<< /Title (Plant labels - ' + pdfString(tpl.name) + ') /Author (Journey018) /Creator (plants inventory label printer, created with AI assistance) >>');
    var pdf = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
    var offsets = [];
    objs.forEach(function (body, i) {
      offsets.push(pdf.length);
      pdf += (i + 1) + ' 0 obj\n' + body + '\nendobj\n';
    });
    var xref = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (o) { pdf += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    pdf += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalogId + ' 0 R /Info ' + infoId + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    var bytes = new Uint8Array(pdf.length);
    for (var b = 0; b < pdf.length; b++) bytes[b] = pdf.charCodeAt(b) & 0xff;
    return { bytes: bytes, pages: pages, labels: labels.length, startAt: start, overflows: overflows, template: tpl.id };
  }

  var api = { TEMPLATE: T, TEMPLATES: TEMPLATES, getTemplate: getTemplate, buildPdf: buildPdf, expandLabels: expandLabels, plantUrl: plantUrl, scientificRuns: scientificRuns, labelOrigin: labelOrigin };
  root.LabelPDF = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
