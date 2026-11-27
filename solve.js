// makefun-diff/1 patch producer: exact greedy Myers over interned line ids.

function splitIntern(text, lines, ids, map) {
  let start = 0;
  const len = text.length;
  while (start < len) {
    const nl = text.indexOf('\n', start);
    const end = nl === -1 ? len : nl + 1;
    const line = text.slice(start, end);
    lines.push(line);
    let id = map.get(line);
    if (id === undefined) {
      id = map.size;
      map.set(line, id);
    }
    ids.push(id);
    start = end;
    if (nl === -1) break;
  }
}

let scratchV0 = new Int32Array(1024);
let scratchV1 = new Int32Array(1024);
let scratchTrace = new Int32Array(65536);
let scratchTraceOff = new Int32Array(1024);

// Exact greedy Myers script for one segment of line ids.
// Returns ops: 0 keep, 1 delete, 2 insert.
function myersOps(A, B) {
  const n = A.length;
  const m = B.length;
  if (n === 0) {
    const ops = new Uint8Array(m);
    ops.fill(2);
    return ops;
  }
  if (m === 0) {
    const ops = new Uint8Array(n);
    ops.fill(1);
    return ops;
  }
  const maxD = n + m;
  const off = maxD;
  if (scratchV0.length < 2 * maxD + 1) {
    scratchV0 = new Int32Array(2 * maxD + 1);
    scratchV1 = new Int32Array(2 * maxD + 1);
  }
  if (scratchTraceOff.length < maxD + 2) {
    scratchTraceOff = new Int32Array(maxD + 2);
  }
  let vPrev = scratchV0;
  let vCur = scratchV1;
  let traceBuf = scratchTrace;
  const traceOff = scratchTraceOff;
  let traceLen = 0;
  let foundD = 0;
  for (let d = 0; d <= maxD; d++) {
    let done = false;
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (d === 0) {
        x = 0;
      } else {
        let delValid = false;
        let insValid = false;
        let xDel = -1;
        let xIns = -1;
        if (k !== -d) {
          const xp = vPrev[k - 1 + off];
          if (xp >= 0 && xp < n) {
            delValid = true;
            xDel = xp + 1;
          }
        }
        if (k !== d) {
          const xp = vPrev[k + 1 + off];
          if (xp >= 0 && xp - (k + 1) < m) {
            insValid = true;
            xIns = xp;
          }
        }
        if (delValid && (!insValid || xDel >= xIns)) {
          x = xDel;
        } else if (insValid) {
          x = xIns;
        } else {
          vCur[k + off] = -1;
          continue;
        }
      }
      let y = x - k;
      while (x < n && y < m && A[x] === B[y]) {
        x++;
        y++;
      }
      vCur[k + off] = x;
      if (x >= n && y >= m) {
        foundD = d;
        done = true;
        break;
      }
    }
    traceOff[d] = traceLen;
    const need = traceLen + d + 1;
    if (need > traceBuf.length) {
      const grown = new Int32Array(Math.max(need, traceBuf.length * 2));
      grown.set(traceBuf.subarray(0, traceLen));
      traceBuf = grown;
      scratchTrace = grown;
    }
    for (let kk = -d, w = traceLen; kk <= d; kk += 2) {
      traceBuf[w++] = vCur[kk + off];
    }
    traceLen = need;
    if (done) break;
    const swap = vPrev;
    vPrev = vCur;
    vCur = swap;
  }
  const delMid = (foundD + n - m) >> 1;
  const keepMid = n - delMid;
  const midOps = new Uint8Array(keepMid + foundD);
  let pos = midOps.length;
  let x = n;
  let y = m;
  for (let d = foundD; d >= 1; d--) {
    const k = x - y;
    const pBase = traceOff[d - 1];
    const pOff = d - 1;
    let delValid = false;
    let insValid = false;
    let xDel = -1;
    let xIns = -1;
    if (k !== -d) {
      const xp = traceBuf[pBase + ((k - 1 + pOff) >> 1)];
      if (xp >= 0 && xp < n) {
        delValid = true;
        xDel = xp + 1;
      }
    }
    if (k !== d) {
      const xp = traceBuf[pBase + ((k + 1 + pOff) >> 1)];
      if (xp >= 0 && xp - (k + 1) < m) {
        insValid = true;
        xIns = xp;
      }
    }
    let snakeStartX;
    let snakeStartY;
    let isDel;
    if (delValid && (!insValid || xDel >= xIns)) {
      isDel = true;
      const xp = traceBuf[pBase + ((k - 1 + pOff) >> 1)];
      snakeStartX = xp + 1;
      snakeStartY = xp - (k - 1);
    } else {
      isDel = false;
      const xp = traceBuf[pBase + ((k + 1 + pOff) >> 1)];
      snakeStartX = xp;
      snakeStartY = xp - (k + 1) + 1;
    }
    while (x > snakeStartX && y > snakeStartY) {
      x--;
      y--;
      midOps[--pos] = 0;
    }
    if (isDel) {
      x--;
      midOps[--pos] = 1;
    } else {
      y--;
      midOps[--pos] = 2;
    }
  }
  while (x > 0) {
    x--;
    y--;
    midOps[--pos] = 0;
  }
  return midOps;
}

export function run(input) {
  const map = new Map();
  const aLines = [];
  const bLines = [];
  const aIdsArr = [];
  const bIdsArr = [];
  splitIntern(input.old, aLines, aIdsArr, map);
  splitIntern(input.new, bLines, bIdsArr, map);

  const N = aLines.length;
  const M = bLines.length;
  const aIds = Int32Array.from(aIdsArr);
  const bIds = Int32Array.from(bIdsArr);

  let p = 0;
  const minNM = N < M ? N : M;
  while (p < minNM && aIds[p] === bIds[p]) p++;
  let s = 0;
  const maxS = minNM - p;
  while (s < maxS && aIds[N - 1 - s] === bIds[M - 1 - s]) s++;

  const n = N - p - s;
  const m = M - p - s;
  const A = aIds.subarray(p, p + n);
  const B = bIds.subarray(p, p + m);

  // Anchor segmentation: lines occurring once in each middle text, kept
  // in an earliest-old increasing sequence, split the middle into small
  // segments that exact Myers settles one by one. When the segments are
  // not small, fall back to one exact Myers over the whole middle.
  const vocab = map.size;
  const cntA = new Int32Array(vocab);
  const cntB = new Int32Array(vocab);
  for (let i = 0; i < n; i++) cntA[A[i]]++;
  for (let j = 0; j < m; j++) cntB[B[j]]++;
  const posB = new Int32Array(vocab).fill(-1);
  for (let j = 0; j < m; j++) {
    if (cntB[B[j]] === 1) posB[B[j]] = j;
  }
  const uniqI = [];
  const uniqJ = [];
  for (let i = 0; i < n; i++) {
    const id = A[i];
    if (cntA[id] === 1 && posB[id] >= 0) {
      uniqI.push(i);
      uniqJ.push(posB[id]);
    }
  }
  const U = uniqI.length;
  // Candidate anchors: maximal equal runs of length at least 2 that
  // contain a unique match. A lone unique line swapped with a repeated
  // neighbour forms no such run, so exact Myers settles it in a segment.
  const runI0 = [];
  const runJ0 = [];
  const runLen = [];
  {
    let lastI0 = -1;
    let lastJ0 = -1;
    let lastEnd = -1;
    for (let t = 0; t < U; t++) {
      const i = uniqI[t];
      const j = uniqJ[t];
      if (i <= lastEnd && j === lastJ0 + (i - lastI0)) continue;
      let i0 = i;
      let j0 = j;
      while (i0 > 0 && j0 > 0 && A[i0 - 1] === B[j0 - 1]) {
        i0--;
        j0--;
      }
      let i1 = i;
      let j1 = j;
      while (i1 + 1 < n && j1 + 1 < m && A[i1 + 1] === B[j1 + 1]) {
        i1++;
        j1++;
      }
      lastI0 = i0;
      lastJ0 = j0;
      lastEnd = i1;
      if (i1 - i0 + 1 >= 6) {
        runI0.push(i0);
        runJ0.push(j0);
        runLen.push(i1 - i0 + 1);
      }
    }
  }
  const R = runI0.length;
  // DP over runs: total keeps = run lengths plus exact segment keeps
  // between consecutive selected runs. Ties prefer the earlier old
  // predecessor run.
  const segKeeps = (a0, a1, b0, b1, need = 0) => {
    const nS = a1 - a0;
    const mS = b1 - b0;
    if (nS <= 0 || mS <= 0) return 0;
    const dLimit = nS + mS - 2 * need;
    if (dLimit < 0) return -1;
    const maxD = nS + mS;
    const off = maxD;
    if (scratchV0.length < 2 * maxD + 1) {
      scratchV0 = new Int32Array(2 * maxD + 1);
      scratchV1 = new Int32Array(2 * maxD + 1);
    }
    let vPrev = scratchV0;
    let vCur = scratchV1;
    for (let d = 0; d <= maxD; d++) {
      if (d > dLimit) return -1;
      for (let k = -d; k <= d; k += 2) {
        let x;
        if (d === 0) {
          x = 0;
        } else {
          let delValid = false;
          let insValid = false;
          let xDel = -1;
          let xIns = -1;
          if (k !== -d) {
            const xp = vPrev[k - 1 + off];
            if (xp >= 0 && xp < nS) {
              delValid = true;
              xDel = xp + 1;
            }
          }
          if (k !== d) {
            const xp = vPrev[k + 1 + off];
            if (xp >= 0 && xp - (k + 1) < mS) {
              insValid = true;
              xIns = xp;
            }
          }
          if (delValid && (!insValid || xDel >= xIns)) x = xDel;
          else if (insValid) x = xIns;
          else {
            vCur[k + off] = -1;
            continue;
          }
        }
        let y = x - k;
        while (x < nS && y < mS && A[a0 + x] === B[b0 + y]) {
          x++;
          y++;
        }
        vCur[k + off] = x;
        if (x >= nS && y >= mS) return (nS + mS - d) >> 1;
      }
      const swap = vPrev;
      vPrev = vCur;
      vCur = swap;
    }
    return 0;
  };
  const SEGMAX = 512;
  const dp = new Int32Array(R).fill(-1);
  const prevRun = new Int32Array(R).fill(-2);
  let sel = [];
  if (R > 0 && m > 0) {
    for (let v = 0; v < R; v++) {
      let best = -1;
      let bestPred = -2;
      if (
        (runI0[v] <= 512 && runJ0[v] <= 4096) ||
        (runJ0[v] <= 512 && runI0[v] <= 4096)
      ) {
        best = segKeeps(0, runI0[v], 0, runJ0[v]) + runLen[v];
        bestPred = -1;
      }
      let compat = 0;
      for (let u = v - 1; u >= 0 && compat < 6; u--) {
        if (runI0[v] - runI0[u] > SEGMAX + 8192) break;
        const uAend = runI0[u] + runLen[u];
        const uBend = runJ0[u] + runLen[u];
        if (uAend > runI0[v] || uBend > runJ0[v]) continue;
        if (runI0[v] - uAend > SEGMAX) break;
        if (runJ0[v] - uBend > SEGMAX) continue;
        if (dp[u] < 0) continue;
        compat++;
        const ub =
          dp[u] +
          Math.min(runI0[v] - uAend, runJ0[v] - uBend) +
          runLen[v];
        if (ub < best) continue;
        const need = best < 0 ? 0 : best - dp[u] - runLen[v];
        const seg = segKeeps(uAend, runI0[v], uBend, runJ0[v], need);
        if (seg < 0) continue;
        const total = dp[u] + seg + runLen[v];
        if (
          total > best ||
          (total === best && (bestPred === -1 || runI0[u] < runI0[bestPred]))
        ) {
          best = total;
          bestPred = u;
        }
      }
      dp[v] = best;
      prevRun[v] = bestPred;
    }
    let bestFinal = -1;
    let bestTotal = -1;
    for (let v = 0; v < R; v++) {
      if (dp[v] < 0) continue;
      const vAend = runI0[v] + runLen[v];
      const vBend = runJ0[v] + runLen[v];
      if (
        !(
          (n - vAend <= 512 && m - vBend <= 4096) ||
          (m - vBend <= 512 && n - vAend <= 4096)
        )
      ) {
        continue;
      }
      const total = dp[v] + segKeeps(vAend, n, vBend, m);
      if (
        total > bestTotal ||
        (total === bestTotal && runI0[v] < runI0[bestFinal])
      ) {
        bestTotal = total;
        bestFinal = v;
      }
    }
    if (bestFinal !== -1) {
      const chain = [];
      for (let x = bestFinal; x >= 0; x = prevRun[x]) chain.push(x);
      chain.reverse();
      sel = chain;
    }
  }
  // Guard: drop a run whose first line also occurs in the segment
  // before it on the other side (Myers keeps the earlier occurrence).
  const dirty = new Set(sel);
  const queue = [...sel];
  for (let qi = 0; qi < queue.length; qi++) {
    const ri = queue[qi];
    dirty.delete(ri);
    const si = sel.indexOf(ri);
    if (si === -1) continue;
    const i0 = runI0[ri];
    const j0 = runJ0[ri];
    const len = runLen[ri];
    const i1 = i0 + len;
    const j1 = j0 + len;
    const wA0 = si === 0 ? 0 : runI0[sel[si - 1]] + runLen[sel[si - 1]];
    const wB0 = si === 0 ? 0 : runJ0[sel[si - 1]] + runLen[sel[si - 1]];
    const nextI0 = si + 1 < sel.length ? runI0[sel[si + 1]] : n;
    const nextJ0 = si + 1 < sel.length ? runJ0[sel[si + 1]] : m;
    let drop = false;
    for (let j = wB0; j < j0 && !drop; j++) {
      if (B[j] === A[i0]) drop = true;
    }
    for (let i = wA0; i < i0 && !drop; i++) {
      if (A[i] === B[j0]) drop = true;
    }
    if (drop) {
      sel.splice(si, 1);
      if (si - 1 >= 0 && !dirty.has(sel[si - 1])) {
        dirty.add(sel[si - 1]);
        queue.push(sel[si - 1]);
      }
      if (si < sel.length && !dirty.has(sel[si])) {
        dirty.add(sel[si]);
        queue.push(sel[si]);
      }
    }
  }
  let segWork = 0;
  let maxSeg = 0;
  {
    let prevEndI = -1;
    let prevEndJ = -1;
    for (let si = 0; si <= sel.length; si++) {
      const ai = si < sel.length ? runI0[sel[si]] : n;
      const aj = si < sel.length ? runJ0[sel[si]] : m;
      const tot = ai - prevEndI - 1 + (aj - prevEndJ - 1);
      segWork += tot * tot;
      if (tot > maxSeg) maxSeg = tot;
      if (si < sel.length) {
        prevEndI = ai + runLen[sel[si]] - 1;
        prevEndJ = aj + runLen[sel[si]] - 1;
      }
    }
  }
  let midOps;
  if (segWork <= 50000000 && maxSeg <= 8192) {
    const segOpsList = [];
    let total = 0;
    let prevEndI = -1;
    let prevEndJ = -1;
    for (let si = 0; si <= sel.length; si++) {
      const ai = si < sel.length ? runI0[sel[si]] : n;
      const aj = si < sel.length ? runJ0[sel[si]] : m;
      const segOps = myersOps(
        A.subarray(prevEndI + 1, ai),
        B.subarray(prevEndJ + 1, aj),
      );
      segOpsList.push(segOps);
      total += segOps.length + (si < sel.length ? runLen[sel[si]] : 0);
      if (si < sel.length) {
        prevEndI = ai + runLen[sel[si]] - 1;
        prevEndJ = aj + runLen[sel[si]] - 1;
      }
    }
    midOps = new Uint8Array(total);
    let w = 0;
    for (let si = 0; si < segOpsList.length; si++) {
      midOps.set(segOpsList[si], w);
      w += segOpsList[si].length;
      if (si < sel.length) w += runLen[sel[si]];
    }
  } else {
    midOps = myersOps(A, B);
  }

  const ops = new Uint8Array(p + midOps.length + s);
  ops.set(midOps, p);

  // Change runs over the full script.
  const runStart = [];
  const runEnd = [];
  const runOld = [];
  const runNew = [];
  const runDel = [];
  const runIns = [];
  let oldPos = 0;
  let newPos = 0;
  let i = 0;
  const opsLen = ops.length;
  while (i < opsLen) {
    if (ops[i] === 0) {
      i++;
      oldPos++;
      newPos++;
      continue;
    }
    const start = i;
    const ro = oldPos;
    const rn = newPos;
    let del = 0;
    let ins = 0;
    while (i < opsLen && ops[i] !== 0) {
      if (ops[i] === 1) {
        del++;
        oldPos++;
      } else {
        ins++;
        newPos++;
      }
      i++;
    }
    runStart.push(start);
    runEnd.push(i);
    runOld.push(ro);
    runNew.push(rn);
    runDel.push(del);
    runIns.push(ins);
  }

  let totalDel = 0;
  let totalIns = 0;
  for (let r = 0; r < runDel.length; r++) {
    totalDel += runDel[r];
    totalIns += runIns[r];
  }

  // Group runs into hunks: runs at most 6 kept lines apart share a hunk.
  const hunks = [];
  let r = 0;
  while (r < runStart.length) {
    const first = r;
    let last = r;
    while (
      last + 1 < runStart.length &&
      runStart[last + 1] - runEnd[last] <= 6
    ) {
      last++;
    }
    const ctxBefore = runStart[first] < 3 ? runStart[first] : 3;
    const afterAvail = opsLen - runEnd[last];
    const ctxAfter = afterAvail < 3 ? afterAvail : 3;
    let ol = ctxBefore + ctxAfter;
    let nl = ctxBefore + ctxAfter;
    for (let q = first; q <= last; q++) {
      ol += runDel[q];
      nl += runIns[q];
      if (q > first) {
        const gap = runStart[q] - runEnd[q - 1];
        ol += gap;
        nl += gap;
      }
    }
    hunks.push({
      first,
      last,
      ctxBefore,
      opEnd: runEnd[last] + ctxAfter,
      os: runOld[first] - ctxBefore + 1,
      ol,
      ns: runNew[first] - ctxBefore + 1,
      nl,
    });
    r = last + 1;
  }

  const parts = [
    `makefun-diff/1 old=${N} new=${M} hunks=${hunks.length} deleted=${totalDel} inserted=${totalIns}\n`,
  ];

  function pushLine(mark, line) {
    parts.push(mark, line);
    if (line.charCodeAt(line.length - 1) !== 10) parts.push('\n%\n');
  }

  for (const h of hunks) {
    parts.push(`@ ${h.os} ${h.ol} ${h.ns} ${h.nl}\n`);
    let ko = runOld[h.first] - h.ctxBefore;
    for (let t = 0; t < h.ctxBefore; t++) {
      pushLine('=', aLines[ko]);
      ko++;
    }
    for (let q = h.first; q <= h.last; q++) {
      let oo = runOld[q];
      for (let j = runStart[q]; j < runEnd[q]; j++) {
        if (ops[j] === 1) {
          pushLine('-', aLines[oo]);
          oo++;
        }
      }
      let nn = runNew[q];
      for (let j = runStart[q]; j < runEnd[q]; j++) {
        if (ops[j] === 2) {
          pushLine('+', bLines[nn]);
          nn++;
        }
      }
      const keepEnd = q < h.last ? runStart[q + 1] : h.opEnd;
      ko = runOld[q] + runDel[q];
      for (let j = runEnd[q]; j < keepEnd; j++) {
        pushLine('=', aLines[ko]);
        ko++;
      }
    }
  }

  return parts.join('');
}
