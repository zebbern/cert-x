// Split at a middle snake of a shortest edit path (Myers). Dropping disjoint
// tokens and matching both ends first keeps large insertions and sparse edits
// cheap, even with repeated headings and blank lines.
function kiWritingMatches(left, right) {
  const matches = [];
  const indices = (lines, other) => {
    const present = new Set(other);
    return lines.map((_, i) => i).filter(i => present.has(lines[i]));
  };
  const a = indices(left, right), b = indices(right, left);
  const same = (i, j) => left[a[i]] === right[b[j]];
  function split(start, end, low, high) {
    const n = end - start, m = high - low, delta = n - m;
    // The two frontiers together cover at most n deletions and m additions.
    const steps = Math.ceil((n + m) / 2), zero = steps + 1;
    const wave = () => {
      const xs = new Int32Array(2 * steps + 3).fill(-1);
      xs[zero+1] = 0;
      return xs;
    };
    const ahead = wave(), behind = wave();
    for (let d = 0; d <= steps; d++) {
      for (const reverse of [false, true]) {
        const path = reverse ? behind : ahead;
        const other = reverse ? ahead : behind;
        for (let k = -d; k <= d; k += 2) {
          const i = zero + k;
          let x = k === -d || (k !== d && path[i-1] < path[i+1]) ? path[i+1] : path[i-1] + 1;
          let y = x - k;
          while (x < n && y < m && (reverse ? same(end - x - 1, high - y - 1) : same(start + x, low + y))) {
            x++; y++;
          }
          path[i] = x;
          const opposite = delta - k;
          const canMeet = reverse ? delta % 2 === 0 : delta % 2 !== 0;
          if (canMeet && Math.abs(opposite) <= (reverse ? d : d - 1) && x + other[zero+opposite] >= n) {
            return reverse ? [end - x, high - y] : [start + x, low + y];
          }
        }
      }
    }
  }
  function visit(start, end, low, high) {
    while (start < end && low < high && same(start, low)) matches.push([a[start++], b[low++]]);
    let suffix = 0;
    while (start < end && low < high && same(end - 1, high - 1)) { end--; high--; suffix++; }
    if (start < end && low < high) {
      if (end === start + 1 || high === low + 1) {
        find: for (let i = start; i < end; i++) for (let j = low; j < high; j++) {
          if (same(i, j)) { matches.push([a[i], b[j]]); break find; }
        }
      } else {
        const [mid, cut] = split(start, end, low, high);
        visit(start, mid, low, cut);
        visit(mid, end, cut, high);
      }
    }
    for (let n = 0; n < suffix; n++) matches.push([a[end + n], b[high + n]]);
  }
  visit(0, a.length, 0, b.length);
  return matches;
}

export function kiWritingWords(before, after) {
  const tokens = text => text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}\p{N}]+|\s+|./gu) || [];
  const a = tokens(before), b = tokens(after), matches = kiWritingMatches(a, b);
  function side(parts, column) {
    const result = [];
    let next = 0;
    for (let i = 0; i < parts.length; i++) {
      const changed = matches[next]?.[column] !== i;
      if (!changed) next++;
      if (result.at(-1)?.changed === changed) result.at(-1).text += parts[i];
      else result.push({ text: parts[i], changed });
    }
    return result;
  }
  return { before: side(a, 0), after: side(b, 1) };
}

export function kiWritingDiff(before, after) {
  const lines = text => text ? text.split(/\r\n?|\n/) : [];
  const left = lines(before), right = lines(after), blocks = [], changes = [];
  const matches = kiWritingMatches(left, right);
  let i = 0, j = 0;
  for (const [x, y] of [...matches, [left.length, right.length]]) {
    if (i < x || j < y) {
      const change = changes.length;
      const removed = left.slice(i, x), added = right.slice(j, y);
      changes.push({ removed, added });
      if (removed.length) blocks.push({ kind: "remove", lines: removed, change });
      if (added.length) blocks.push({ kind: "add", lines: added, change });
    }
    if (x < left.length) {
      if (blocks.at(-1)?.kind !== "same") blocks.push({ kind: "same", lines: [] });
      blocks.at(-1).lines.push(left[x]);
    }
    i = x + 1; j = y + 1;
  }
  return { blocks, changes, removed: left.length - matches.length, added: right.length - matches.length };
}

export function kiWritingMerge(diff, decisions) {
  return diff.blocks.filter(block => block.kind === "same" ||
    (block.kind === "add" ? decisions[block.change] : !decisions[block.change]))
    .flatMap(block => block.lines).join("\n");
}

export function kiWritingExpected(record) {
  return { expectedText: record?.text ?? null, expectedRevision: record?.revision ?? 0 };
}

export function kiWritingProposalText({ before, after, baseRevision }, record, original) {
  const current = record?.text ?? original?.text;
  if (!original) return { before, after, blocked: "missing" };
  if ((record?.revision ?? 0) !== baseRevision) {
    // Preserve the separate-version option for a known full earlier copy.
    const known = baseRevision === 0 ? original.text === before :
      record?.versions?.some(v => v.revision === baseRevision && v.text === before);
    return { before, after, blocked: "stale", canSaveCopy: !!known };
  }
  if (current === before) return { before, after };
  // A model may propose just a phrase. Even overlapping occurrences count.
  const at = current.indexOf(before);
  if (!before.trim() || at < 0) return { before, after, blocked: "mismatch" };
  if (current.indexOf(before, at + 1) !== -1) return { before, after, blocked: "ambiguous" };
  return { excerpt: true, before: current,
    after: current.slice(0, at) + after + current.slice(at + before.length) };
}

export function kiWritingFind(text, query) {
  if (!query) return [];
  const literal = query.replace(/[.*+?^$|{}()[\]\\]/g, "\\$&");
  return Array.from(text.matchAll(new RegExp(literal, "giu")), match => match.index);
}
