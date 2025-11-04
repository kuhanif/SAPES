// utils/kmeans.js


export function zscoreNormalize(rows, featureKeys) {
  // returns { rows: normalizedRows, means, stds }
  const means = {};
  const stds = {};
  featureKeys.forEach((k) => {
    const vals = rows.map((r) => Number(r[k] ?? 0));
    const mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const variance = vals.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / (Math.max(1, vals.length - 1));
    const std = Math.sqrt(variance || 1);
    means[k] = mean;
    stds[k] = std || 1;
  });
  const norm = rows.map((r) => {
    const out = { ...r };
    featureKeys.forEach((k) => { out[k] = (Number(r[k] ?? 0) - means[k]) / (stds[k] || 1); });
    return out;
  });
  return { rows: norm, means, stds };
}

function distance(a, b, featureKeys) {
  let s = 0;
  for (const k of featureKeys) {
    const d = Number(a[k] ?? 0) - Number(b[k] ?? 0);
    s += d * d;
  }
  return Math.sqrt(s);
}

function chooseWeighted(items, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function kmeansPlusPlusInit(data, k, featureKeys) {
  const centers = [];
  // pick first center randomly
  centers.push(data[Math.floor(Math.random() * data.length)]);
  // choose next centers proportionally to squared distance
  while (centers.length < k) {
    const dists = data.map((p) => {
      const minD = Math.min(...centers.map((c) => distance(p, c, featureKeys)));
      return minD * minD;
    });
    const chosen = chooseWeighted(data, dists);
    centers.push(chosen);
  }
  return centers.map((c) => ({ ...c }));
}

function meanPoint(points, featureKeys) {
  const out = {};
  for (const k of featureKeys) {
    out[k] = points.reduce((a, p) => a + Number(p[k] ?? 0), 0) / (points.length || 1);
  }
  return out;
}

export function kmeans(data, k, featureKeys, maxIter = 100) {
  if (!data.length) return { centers: [], assignments: [] };
  let centers = kmeansPlusPlusInit(data, k, featureKeys);
  let assignments = new Array(data.length).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    // assign
    let changed = false;
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const dist = distance(d, centers[c], featureKeys);
        if (dist < bestDist) { bestDist = dist; best = c; }
      }
      if (assignments[i] !== best) { assignments[i] = best; changed = true; }
    }
    // stop if no change
    if (!changed && iter > 0) break;

    // recompute centers
    const groups = Array.from({ length: k }, () => []);
    for (let i = 0; i < data.length; i++) groups[assignments[i]].push(data[i]);
    for (let c = 0; c < k; c++) {
      if (groups[c].length === 0) {
        // re-seed empty cluster with a random point
        centers[c] = { ...data[Math.floor(Math.random() * data.length)] };
      } else {
        centers[c] = meanPoint(groups[c], featureKeys);
      }
    }
  }
  return { centers, assignments };
}
