// SVG chart builders. Pure functions: data in, SVG markup string out.

const f1 = (n) => n.toFixed(1);

/**
 * Active range over time, with fitted curve, dashed projection and goal line.
 * @param projection result of ProgressService.projection()
 */
export function rangeChartSvg(projection, { width = 680, height = 280 } = {}) {
  const { points, curve, goal, status, lastDay, dayGoal } = projection;
  const L = 44, R = 14, T = 14, B = 34;
  const cw = width - L - R, ch = height - T - B;

  let tMax = Math.max(14, lastDay + 14);
  if (status === 'eta') tMax = Math.max(tMax, Math.min(dayGoal + 7, lastDay + 120));
  else if (status === 'plateau' || status === 'far') tMax = lastDay + 42;

  const X = (t) => L + (t / tMax) * cw;
  const Y = (v) => T + (1 - v / 100) * ch;
  const parts = [];

  for (let v = 0; v <= 100; v += 20) {
    parts.push(`<line class="c-grid" x1="${L}" x2="${width - R}" y1="${Y(v)}" y2="${Y(v)}"/>`,
      `<text class="c-axis" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}%</text>`);
  }
  const weekStep = tMax > 84 ? 4 : tMax > 42 ? 2 : 1;
  for (let w = 0; w * 7 <= tMax; w += weekStep) {
    parts.push(`<text class="c-axis" x="${X(w * 7)}" y="${height - 12}" text-anchor="middle">wk ${w}</text>`);
  }
  parts.push(`<line class="c-goal" x1="${L}" x2="${width - R}" y1="${Y(goal)}" y2="${Y(goal)}"/>`,
    `<text class="c-goal-t" x="${L + 6}" y="${Y(goal) - 6}">goal ${goal}%</text>`); // left end: the goal dot lands on the right

  const path = (from, to) => {
    let d = '';
    for (let i = 0; i <= 60; i++) {
      const t = from + ((to - from) * i) / 60;
      d += `${i ? 'L' : 'M'}${f1(X(t))} ${f1(Y(curve.valueAt(t)))}`;
    }
    return d;
  };
  if (curve) {
    parts.push(`<path class="c-fit" d="${path(0, lastDay)}"/>`);
    if (status !== 'few') parts.push(`<path class="c-proj" d="${path(lastDay, tMax)}"/>`);
  }

  for (const p of points) {
    parts.push(`<circle class="c-pt${p.saved ? ' saved' : ''}" cx="${f1(X(p.t))}" cy="${f1(Y(p.y))}" r="${p.saved ? 5 : 4.5}"><title>${Math.round(p.y)}%</title></circle>`);
  }
  if (status === 'eta') parts.push(`<circle class="c-goal-dot" cx="${f1(X(dayGoal))}" cy="${f1(Y(goal))}" r="6"/>`);
  if (!points.length) parts.push(`<text class="c-axis" x="${width / 2}" y="${height / 2}" text-anchor="middle">No sessions yet for this finger</text>`);
  return parts.join('');
}

/** Bars of average glove help per session, oldest to newest. */
export function assistChartSvg(series, { width = 420, height = 200 } = {}) {
  const L = 36, R = 8, T = 10, B = 24;
  const w = width - L - R, h = height - T - B;
  const parts = [];
  for (let v = 0; v <= 100; v += 25) {
    const y = T + (1 - v / 100) * h;
    parts.push(`<line class="c-grid" x1="${L}" x2="${width - R}" y1="${y}" y2="${y}"/>`,
      `<text class="c-axis" x="${L - 6}" y="${y + 4}" text-anchor="end">${v}</text>`);
  }
  const bw = series.length ? w / series.length : 0;
  series.forEach((s, i) => {
    const bh = (s.value / 100) * h;
    parts.push(`<rect class="c-bar${s.saved ? ' saved' : ''}" x="${f1(L + i * bw + bw * 0.18)}" y="${f1(T + h - bh)}" width="${f1(bw * 0.64)}" height="${f1(bh)}" rx="2"><title>${Math.round(s.value)}%</title></rect>`);
  });
  parts.push(`<text class="c-axis" x="${L}" y="${height - 6}">oldest</text>`,
    `<text class="c-axis" x="${width - R}" y="${height - 6}" text-anchor="end">newest</text>`);
  if (!series.length) parts.push(`<text class="c-axis" x="${width / 2}" y="${height / 2}" text-anchor="middle">No assisted sessions yet</text>`);
  return parts.join('');
}
