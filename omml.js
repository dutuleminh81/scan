/* Chuyển MathML (do KaTeX sinh ra) sang OMML, tức Equation của Word, đúng thứ tự thẻ theo chuẩn OOXML */
window.toOmml = (() => {
const NARY = '∫∬∭∮∑∏∐⋃⋂⨁⨂', BB = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', H: 'ℍ' };
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const val = (t, v) => `<m:${t} m:val="${esc(v)}"/>`;
const run = (t, pr) => t ? `<m:r>${pr ? `<m:rPr>${pr}</m:rPr>` : ''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${esc(t)}</m:t></m:r>` : '';
const kids = n => [...n.children].filter(c => !/^annotation/.test(c.localName));
const txt = n => n.textContent.replace(/[\u2061-\u2064]/g, '');
const E = (t, x) => `<m:${t}>${x}</m:${t}>`, base = n => E('e', one(n).replace(/\u2009(<\/m:t><\/m:r>)$/, '$1'));
// bóc các lớp bọc chỉ có một con
const core = n => { while (n && /^(mrow|mstyle|mpadded|semantics|math)$/.test(n.localName) && kids(n).length === 1) n = kids(n)[0]; return n; };
const nary = n => { const c = core(n); return c && c.localName === 'mo' && txt(c).length === 1 && NARY.includes(txt(c)) ? txt(c) : ''; };
const isFence = n => n.localName === 'mo' && n.getAttribute('fence') === 'true';
const STOP = /^[=<>≤≥≠≈≡,;:⇒⇔→∈]$/;
const delim = (a, b, x) => E('d', E('dPr', val('begChr', a) + val('endChr', b)) + E('e', x));

function row(list) {
  let o = '';
  for (let i = 0; i < list.length; i++) {
    const n = list[i], t = n.localName, last = list.length - 1;
    if (isFence(n) && i < last) { // \left ... \right, kể cả khi bên phải để trống
      let j = i + 1;
      if (i === 0 && isFence(list[last])) j = last; else while (j <= last && !isFence(list[j])) j++;
      o += delim(txt(n), j <= last ? txt(list[j]) : '', row(list.slice(i + 1, j))); i = j; continue;
    }
    const b = /^(msub|msup|msubsup|munder|mover|munderover)$/.test(t) ? nary(kids(n)[0]) : nary(n);
    if (b) {
      const k = kids(n), lo = /^(msub|msubsup|munder|munderover)$/.test(t) ? one(k[1]) : '', up = /^(msup|mover)$/.test(t) ? one(k[1]) : /^(msubsup|munderover)$/.test(t) ? one(k[2]) : '', int = '∫∬∭∮'.includes(b);
      let j = i + 1;
      while (j < list.length && !(list[j].localName === 'mo' && (STOP.test(txt(list[j])) || (!int && /^[+−-]$/.test(txt(list[j])) && j > i + 1)))) j++;
      o += E('nary', E('naryPr', val('chr', b) + val('limLoc', int ? 'subSup' : 'undOvr') + val('subHide', lo ? '0' : '1') + val('supHide', up ? '0' : '1')) + E('sub', lo) + E('sup', up) + E('e', row(list.slice(i + 1, j))));
      i = j - 1; continue;
    }
    o += one(n);
  }
  return o;
}
function one(n) {
  if (!n) return '';
  const k = kids(n), t = txt(n);
  switch (n.localName) {
    case 'math': case 'semantics': case 'mrow': case 'mstyle': case 'mpadded': case 'menclose': case 'merror': return row(k);
    case 'mphantom': case 'mprescripts': case 'none': return '';
    case 'mi': case 'mn': case 'mo': {
      const v = n.getAttribute('mathvariant') || '';
      if (v === 'double-struck') return run([...t].map(c => BB[c] || c).join(''), val('sty', 'p'));
      if (/bold/.test(v)) return run(t, val('sty', /italic/.test(v) ? 'bi' : 'b'));
      if (n.localName === 'mi' && ([...t].length > 1 || v === 'normal')) return run(t + (/^[a-z]{2,}$/i.test(t) ? '\u2009' : ''), val('sty', 'p'));
      return run(t);
    }
    case 'mtext': case 'ms': return run(n.textContent.replace(/\u00a0/g, ' '), '<m:nor/>');
    case 'mspace': { const w = parseFloat(n.getAttribute('width')) || 0; return w > .9 ? run('\u2003') : w > .2 ? run('\u2005') : ''; }
    case 'mfrac': return E('f', (/^0/.test(n.getAttribute('linethickness') || '') ? E('fPr', val('type', 'noBar')) : '') + E('num', one(k[0])) + E('den', one(k[1])));
    case 'msqrt': return E('rad', E('radPr', val('degHide', '1')) + '<m:deg/>' + E('e', row(k)));
    case 'mroot': return E('rad', E('deg', one(k[1])) + E('e', one(k[0])));
    case 'msup': return E('sSup', base(k[0]) + E('sup', one(k[1])));
    case 'msub': return E('sSub', base(k[0]) + E('sub', one(k[1])));
    case 'msubsup': return E('sSubSup', base(k[0]) + E('sub', one(k[1])) + E('sup', one(k[2])));
    case 'mover': case 'munder': {
      const up = n.localName === 'mover', c = core(k[1]), s = c && c.localName === 'mo' ? txt(c) : '', e = E('e', one(k[0]));
      if (s) {
        if (/^[‾¯ˉ_―\u0305\u0332]$/.test(s)) return E('bar', E('barPr', val('pos', up ? 'top' : 'bot')) + e);
        if (/^[⏞⏟]$/.test(s)) return E('groupChr', E('groupChrPr', val('chr', s) + val('pos', up ? 'top' : 'bot') + val('vertJc', up ? 'bot' : 'top')) + e);
        const m = up && { '→': '\u20d7', '\u20d7': '\u20d7', '^': '\u0302', 'ˆ': '\u0302', '\u0302': '\u0302', '~': '\u0303', '˜': '\u0303', '˙': '\u0307', '¨': '\u0308', '⌢': '\u0311', '⏜': '\u0311' }[s];
        if (m) return E('acc', E('accPr', val('chr', m)) + e);
      }
      return up ? E('limUpp', e + E('lim', one(k[1]))) : E('limLow', e + E('lim', one(k[1])));
    }
    case 'munderover': return E('limUpp', E('e', E('limLow', E('e', one(k[0])) + E('lim', one(k[1])))) + E('lim', one(k[2])));
    case 'mtable': {
      const R = k.map(r => kids(r).filter(c => c.localName === 'mtd').map(c => row(kids(c)))), nc = Math.max(1, ...R.map(r => r.length));
      if (nc === 1) return E('eqArr', R.map(r => E('e', r[0] || '')).join(''));
      return E('m', E('mPr', '<m:mcs><m:mc><m:mcPr>' + val('count', String(nc)) + val('mcJc', /left/.test(n.getAttribute('columnalign') || '') ? 'left' : 'center') + '</m:mcPr></m:mc></m:mcs>') + R.map(r => E('mr', Array.from({ length: nc }, (_, i) => E('e', r[i] || '')).join(''))).join(''));
    }
    default: return k.length ? row(k) : run(t);
  }
}
return (mathml, block) => {
  const d = new DOMParser().parseFromString(mathml, 'text/xml'); if (d.querySelector('parsererror')) throw new Error('MathML lỗi');
  const x = E('oMath', one(d.documentElement)); return block ? `<m:oMathPara>${x}</m:oMathPara>` : x;
};
})();

/* Chiều ngược lại: Equation trong file Word -> MathML để vẽ lên trang */
window.fromOmml = (() => {
const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math', esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const kid = (n, t) => n && [...n.children].find(c => c.namespaceURI === M && c.localName === t), kidsOf = (n, t) => [...n.children].filter(c => c.namespaceURI === M && c.localName === t);
const attr = (n, ...path) => { for (const t of path) n = kid(n, t); return n ? n.getAttributeNS(M, 'val') ?? n.getAttribute('m:val') ?? '' : null; };
const on = v => v !== null && !/^(0|off|false)$/.test(v);
const all = n => n ? [...n.children].map(one).join('') : '', R = n => `<mrow>${all(n)}</mrow>`, B = n => R(n).replace(/<mspace width="\.16em"\/>(?=<\/mrow>$)/, '');
const mo = (s, x) => `<mo${x || ''}>${esc(s)}</mo>`;
function text(n) {
  const t = [...n.children].filter(c => c.localName === 't').map(c => c.textContent).join(''), pr = kid(n, 'rPr'), sty = attr(pr, 'sty'), v = attr(pr, 'scr'), nor = pr && kid(pr, 'nor') && on(attr(pr, 'nor') || '1');
  if (nor) return `<mtext>${esc(t.replace(/^ | $/g, '\u00a0'))}</mtext>`;
  const vr = v === 'double-struck' ? ' mathvariant="double-struck"' : sty === 'b' || sty === 'bi' ? ` style="font-weight:bold${sty === 'b' ? ';font-style:normal' : ''}"` : '';
  return (t.replace(/&/g, '').match(/\d+(?:[.,]\d+)*|\p{L}\p{M}*|\s+|[^\s]/gu) || []).reduce((o, s) => { // hàm viết đứng (sin, log) gộp thành một từ
    const l = o[o.length - 1]; if (sty === 'p' && /^\p{L}/u.test(s) && l && l.p) { l.s += s; return o; } o.push({ s, p: sty === 'p' && /^\p{L}/u.test(s) }); return o;
  }, []).map(({ s, p }) => /^\d/.test(s) ? `<mn${vr}>${s}</mn>` : /^\s/.test(s) ? s === '\u2009' ? '<mspace width=".02em"/>' : '<mspace width=".25em"/>' : /^\p{L}|^[∞∅°′″]/u.test(s) ? `<mi${p && s.length === 1 ? ' mathvariant="normal"' : ''}${vr}>${esc(s)}</mi>${p && /^[a-z]{2,}$/.test(s) ? '<mspace width=".16em"/>' : ''}` : mo(s, /[()[\]{}|]/.test(s) ? ' stretchy="false"' : '')).join('');
}
function one(n) {
  if (n.namespaceURI !== M) return /^(ins|smartTag|sdt|sdtContent)$/.test(n.localName) ? all(n) : '';
  const e = kid(n, 'e'), sub = kid(n, 'sub'), sup = kid(n, 'sup'), P = kid(n, n.localName + 'Pr');
  switch (n.localName) {
    case 'r': return text(n);
    case 'f': { const t = attr(P, 'type'); return t === 'lin' ? R(kid(n, 'num')) + mo('/') + R(kid(n, 'den')) : `<mfrac${t === 'noBar' ? ' linethickness="0"' : ''}>${R(kid(n, 'num'))}${R(kid(n, 'den'))}</mfrac>`; }
    case 'rad': { const d = kid(n, 'deg'); return on(attr(P, 'degHide')) || !d || !d.textContent.trim() ? `<msqrt>${all(e)}</msqrt>` : `<mroot>${R(e)}${R(d)}</mroot>`; }
    case 'sSup': return `<msup>${B(e)}${R(sup)}</msup>`; case 'sSub': return `<msub>${B(e)}${R(sub)}</msub>`; case 'sSubSup': return `<msubsup>${B(e)}${R(sub)}${R(sup)}</msubsup>`;
    case 'sPre': return `<mmultiscripts>${R(e)}<mprescripts/>${R(sub)}${R(sup)}</mmultiscripts>`;
    case 'nary': {
      const c = attr(P, 'chr') || '∫', int = /[∫∬∭∮]/.test(c), und = (attr(P, 'limLoc') || (int ? 'subSup' : 'undOvr')) === 'undOvr', o = mo(c, ' largeop="true" movablelimits="false"');
      const a = !on(attr(P, 'subHide')) && sub && sub.textContent, b = !on(attr(P, 'supHide')) && sup && sup.textContent, T = und ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup'];
      return (a && b ? `<${T[2]}>${o}${R(sub)}${R(sup)}</${T[2]}>` : a ? `<${T[0]}>${o}${R(sub)}</${T[0]}>` : b ? `<${T[1]}>${o}${R(sup)}</${T[1]}>` : o) + R(e);
    }
    case 'd': { const a = attr(P, 'begChr'), b = attr(P, 'endChr'), s = attr(P, 'sepChr'), F = ' fence="true" stretchy="true"'; return `<mrow>${a === '' ? '' : mo(a || '(', F)}${kidsOf(n, 'e').map(R).join(mo(s || '|', F))}${b === '' ? '' : mo(b || ')', F)}</mrow>`; }
    case 'acc': { const c = attr(P, 'chr') || '\u0302', m = { '\u0302': '^', '\u20d7': '→', '\u0303': '~', '\u0305': '‾', '\u0304': '‾', '\u0307': '˙', '\u0308': '¨', '\u0311': '⌢' }[c] || c; return `<mover accent="true">${R(e)}${mo(m, ' stretchy="true"')}</mover>`; }
    case 'bar': return attr(P, 'pos') === 'top' ? `<mrow style="border-top:.06em solid;padding-top:.08em">${all(e)}</mrow>` : `<munder>${R(e)}${mo('_', ' stretchy="true"')}</munder>`;
    case 'groupChr': { const c = mo(attr(P, 'chr') || '⏟', ' stretchy="true"'); return attr(P, 'pos') === 'top' ? `<mover>${R(e)}${c}</mover>` : `<munder>${R(e)}${c}</munder>`; }
    case 'limLow': return `<munder>${R(e)}${R(kid(n, 'lim'))}</munder>`; case 'limUpp': return `<mover>${R(e)}${R(kid(n, 'lim'))}</mover>`;
    case 'func': return R(kid(n, 'fName')) + '<mspace width=".16em"/>' + R(e);
    case 'm': return `<mtable>${kidsOf(n, 'mr').map(r => `<mtr>${kidsOf(r, 'e').map(c => `<mtd>${all(c)}</mtd>`).join('')}</mtr>`).join('')}</mtable>`;
    case 'eqArr': return `<mtable>${kidsOf(n, 'e').map(c => `<mtr><mtd style="text-align:left">${all(c)}</mtd></mtr>`).join('')}</mtable>`;
    case 'borderBox': return `<mrow style="border:1px solid;padding:.15em">${all(e)}</mrow>`;
    case 'oMath': case 'box': case 'e': case 'oMathPara': case 'phant': return all(n);
    default: return '';
  }
}
return n => `<math xmlns="http://www.w3.org/1998/Math/MathML" style="font-family:'Cambria Math','Latin Modern Math','STIX Two Math',math"><mrow>${all(n)}</mrow></math>`;
})();
