// All dates are UTC. Preserve zero as a reported count and null as no observation.
export const metrics = [
  ['v4', 'IPv4 prefixes', 1000000],
  ['v6', 'IPv6 prefixes', 200000],
  ['peers4', 'IPv4 peers', 50],
  ['peers6', 'IPv6 peers', 25]
];
export function timeline(data, metric, a, b) {
  return Object.keys(data.observations).sort().map(day => {
    const rows = data.observations[day];
    return { day, time: Date.parse(day), a: rows[a]?.[metric] ?? null, b: rows[b]?.[metric] ?? null };
  });
}
export function ranking(data, day, metric) {
  return Object.entries(data.observations[day])
    .filter(([, row]) => Number.isFinite(row[metric]))
    .map(([name, row]) => ({name, count: row[metric]}))
    .sort((x,y) => y.count-x.count || x.name.localeCompare(y.name));
}
export function firstMeeting(points, side, target) {
  return points.findIndex(p => p[side] !== null && p[side] >= target);
}
export function formatCount(n) {
  return n === null ? 'No reading' : n.toLocaleString('en-CA');
}
export function describe(points, index, side) {
  const value = points[index][side];
  if (value === null) return 'Missing at this time';
  const first = points.slice(0,index+1).find(p => p[side] !== null);
  if (first === points[index]) return 'First reading in this series';
  const diff = value - first[side];
  return (diff>0 ? '+' : '') + formatCount(diff) + ' since ' + first.day;
}
export function nearest(points,time) {
  return points.reduce((best,p,i) => Math.abs(p.time-time) < Math.abs(points[best].time-time) ? i : best,0);
}
export function csv(points, a, b, metric) {
  return [['utc_date','measure',a,b], ...points.map(p => [p.day,metrics[metric][0],p.a,p.b])]
    .map(row => row.join(',')).join('\r\n') + '\r\n';
}

// RouteViews supplied the July overlap separately on 29 December 2026.
// The time series alone does not contain information about shared prefixes.
export function julyOverlap(point, metric, a, b) {
  if (metric !== 0 || point.day !== '2024-07-01') return null;
  const counts = new Map([[a, point.a], [b, point.b]]);
  const linx = counts.get('route-views.linx'), sg = counts.get('route-views.sg');
  const common = 989615, onlyLinx = 13773, onlySG = 2330, singlePeer = 7952;
  if (linx !== common + onlyLinx || sg !== common + onlySG) return null;
  return {common, onlyLinx, onlySG, singlePeer, linx, adjusted:linx-singlePeer};
}
