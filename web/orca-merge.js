(function (exp) {
  const lines = (text) => text.match(/[^\r\n]*(?:\r\n|[\r\n])|[^\r\n]+/g) || [];

  // One changed line interval per side; don't guess where repeated lines were edited.
  function change(baseLines, base, text) {
    const other = lines(text);
    const limit = Math.min(baseLines.length, other.length);
    let prefix = 0, suffix = 0, start = 0, tail = 0;
    while (prefix < limit && baseLines[prefix] === other[prefix]) {
      start += baseLines[prefix++].length;
    }
    while (suffix < limit) {
      const line = baseLines[baseLines.length - 1 - suffix];
      if (line !== other[other.length - 1 - suffix]) break;
      if (prefix + ++suffix > limit) return null;
      tail += line.length;
    }
    return { start, end: base.length - tail, text: text.slice(start, text.length - tail) };
  }

  function mergeOrcaText(base, outside, local) {
    if (outside === base || outside === local) return local;
    if (local === base) return outside;

    const baseLines = lines(base);
    let a = change(baseLines, base, outside);
    let b = change(baseLines, base, local);
    if (!a || !b) return null;
    if (a.start > b.start || (a.start === b.start && a.end > b.end)) [a, b] = [b, a];
    if (a.end > b.start || (a.start === b.start && b.start === b.end)) return null;

    const pieces = [base.slice(0, a.start), a.text, base.slice(a.end, b.start), b.text, base.slice(b.end)];
    let previous = '';
    for (const piece of pieces) {
      if (!piece) continue;
      // Combining two pieces must not join their boundary lines or synthesize CRLF.
      if (previous && (!/[\r\n]$/.test(previous) || (previous.endsWith('\r') && piece.startsWith('\n')))) return null;
      previous = piece;
    }
    return pieces.join('');
  }

  exp.mergeOrcaText = mergeOrcaText;
})(typeof module !== 'undefined' ? module.exports : window);
