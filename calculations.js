/**
 * HDD As-Built Profile Maker
 * calculations.js — Geometry engine
 *
 * HDD CONVENTION (used here):
 *   inclination = angle measured FROM HORIZONTAL (0° = flat, +90° = straight down)
 *   azimuth     = bearing 0–360° clockwise from North
 *
 * Standard MCM uses inclination FROM VERTICAL, so we convert:
 *   inc_from_vertical = 90° − inc_from_horizontal
 */

'use strict';

function toRad(deg) { return deg * Math.PI / 180; }
function toDeg(rad) { return rad * 180 / Math.PI; }

/**
 * calculateProfile
 *
 * rods[i]:
 *   inc    — inclination FROM HORIZONTAL at end of rod (°)
 *   azi    — azimuth (°, 0–360 clockwise from North)
 *   len    — rod length (ft or m)
 *   surfElev — surface elevation above datum at this rod station (optional, '' = blank)
 *   measDepth — measured depth from surface to pipe at this rod station (optional, '' = blank)
 *
 * Returns array of stations [0 … N].
 * Station 0 = entry point (surface).
 *
 * Each station:
 *   rodNum    — rod index (0 = entry)
 *   md        — cumulative measured depth along drill string
 *   hDist     — cumulative horizontal distance
 *   tvd       — true vertical depth from entry elevation (positive = deeper)
 *   elev      — elevation above datum = entryElev − tvd
 *   easting   — cumulative easting from entry
 *   northing  — cumulative northing from entry
 *   inc       — inclination from horizontal (°)
 *   azi       — azimuth (°)
 *   rodLen    — this rod's length
 *   surfElev  — surface elevation at this station (null if not supplied)
 *   measDepth — measured depth from surface (null if not supplied)
 */
function calculateProfile(rods, entryElev, entryAngle, entryX, entryY, initAzimuth) {
  const eElev = entryElev !== undefined && entryElev !== null && entryElev !== '' ? parseFloat(entryElev) : 0;
  const eAng  = parseFloat(entryAngle)  || 0;
  const eX    = parseFloat(entryX)      || 0;
  const eY    = parseFloat(entryY)      || 0;
  const iAzi  = parseFloat(initAzimuth) || 0;

  const stations = [];

  // Station 0: entry point at surface
  stations.push({
    rodNum:    0,
    md:        0,
    hDist:     0,
    tvd:       0,
    elev:      eElev,
    northing:  eY,
    easting:   eX,
    inc:       eAng,
    azi:       iAzi,
    rodLen:    0,
    surfElev:  eElev,   // entry elevation IS the surface at station 0
    measDepth: null     // no measured depth at entry (on surface)
  });

  let cumMD       = 0;
  let cumTVD      = 0;
  let cumNorthing = eY;
  let cumEasting  = eX;
  let cumHDist    = 0;

  for (let i = 0; i < rods.length; i++) {
    const rod = rods[i];
    const L   = parseFloat(rod.len) || 10;

    const inc1_h = stations[i].inc;
    const azi1   = stations[i].azi;
    const inc2_h = parseFloat(rod.inc);
    const azi2   = parseFloat(rod.azi);

    // Convert to from-vertical for MCM
    const inc1_v = 90 - inc1_h;
    const inc2_v = 90 - inc2_h;

    // Minimum Curvature Method
    const DL = doglegAngle(inc1_v, azi1, inc2_v, azi2);
    const RF = doglegRatioFactor(DL);

    const dTVD = (L / 2) *
      (Math.cos(toRad(inc1_v)) + Math.cos(toRad(inc2_v))) * RF;

    const dNorthing = (L / 2) *
      (Math.sin(toRad(inc1_v)) * Math.cos(toRad(azi1)) +
       Math.sin(toRad(inc2_v)) * Math.cos(toRad(azi2))) * RF;

    const dEasting = (L / 2) *
      (Math.sin(toRad(inc1_v)) * Math.sin(toRad(azi1)) +
       Math.sin(toRad(inc2_v)) * Math.sin(toRad(azi2))) * RF;

    cumMD       += L;
    cumTVD      += dTVD;
    cumNorthing += dNorthing;
    cumEasting  += dEasting;

    // Horizontal distance: for HDD the bore is nearly straight in azimuth,
    // so the most reliable hDist is the along-hole length projected horizontally.
    // We use the average inclination (from horizontal) for this rod interval
    // to project: dHDist = L * cos(avg_inc_from_horizontal)
    // This avoids near-zero hDist on straight/shallow bores from tiny N/E deltas.
    const avgInc_h = (inc1_h + inc2_h) / 2;
    const dHDist   = L * Math.cos(toRad(avgInc_h));
    cumHDist      += dHDist;

    // Surface elevation at this station — user-entered per rod (optional)
    const rawSurf = rod.surfElev !== undefined && rod.surfElev !== '' && rod.surfElev !== null
      ? parseFloat(rod.surfElev) : null;

    // Measured depth from surface — user-entered per rod (optional)
    const rawMeas = rod.measDepth !== undefined && rod.measDepth !== '' && rod.measDepth !== null
      ? parseFloat(rod.measDepth) : null;

    stations.push({
      rodNum:    i + 1,
      md:        parseFloat(cumMD.toFixed(3)),
      hDist:     parseFloat(cumHDist.toFixed(3)),
      tvd:       parseFloat(cumTVD.toFixed(3)),
      elev:      parseFloat((eElev - cumTVD).toFixed(3)),
      northing:  parseFloat(cumNorthing.toFixed(3)),
      easting:   parseFloat(cumEasting.toFixed(3)),
      inc:       inc2_h,
      azi:       azi2,
      rodLen:    L,
      surfElev:  rawSurf,
      measDepth: rawMeas
    });
  }

  return stations;
}

/**
 * Dogleg angle between two stations (radians).
 * Both inclinations must be FROM VERTICAL.
 */
function doglegAngle(inc1_v, azi1, inc2_v, azi2) {
  const i1 = toRad(inc1_v), i2 = toRad(inc2_v);
  const a1 = toRad(azi1),   a2 = toRad(azi2);
  const cosA = Math.cos(i2 - i1) -
               Math.sin(i1) * Math.sin(i2) * (1 - Math.cos(a2 - a1));
  return Math.acos(Math.max(-1, Math.min(1, cosA)));
}

/**
 * Minimum Curvature Ratio Factor
 */
function doglegRatioFactor(DL) {
  if (Math.abs(DL) < 1e-6) return 1.0;
  return (2 / DL) * Math.tan(DL / 2);
}

/**
 * buildGroundLine
 *
 * Builds the ground surface profile.  With a 0-datum system the ground
 * at the entry point is always 0.  If the user supplies measured-depth
 * readings we derive the ground level at those stations from:
 *
 *   ground_elev = measDepth − calcTVD
 *
 * Logic:
 *   measDepth  = locator reading (surface → pipe)
 *   calcTVD    = cumulative true vertical depth from MCM
 *   bore_elev  = 0 − calcTVD
 *   ground     = bore_elev + measDepth = measDepth − calcTVD
 *
 * Where no measDepth is supplied we interpolate between known points.
 * Station 0 (entry) and the last station anchor at the given elevations
 * (both default to 0).
 *
 * Returns array: [{ hDist, elev }, …] aligned with stations[].
 */
function buildGroundLine(stations, entryElev, exitElev) {
  if (!stations || stations.length < 2) return [];

  const n = stations.length;
  const known = new Array(n).fill(null);

  // Anchors
  known[0]     = entryElev !== undefined && entryElev !== null && entryElev !== '' ? parseFloat(entryElev) : 0;
  known[n - 1] = exitElev  !== undefined && exitElev  !== null && exitElev  !== '' ? parseFloat(exitElev)  : 0;

  // Derive ground from measured depth where available
  for (let i = 1; i < n; i++) {
    const s = stations[i];
    if (s.measDepth !== null && s.measDepth !== undefined && !isNaN(s.measDepth)) {
      // ground_elev = measDepth − calcTVD  (relative to 0 datum)
      known[i] = parseFloat((s.measDepth - s.tvd).toFixed(3));
    }
    // Also accept explicit surfElev if provided (legacy / override)
    if (known[i] === null && s.surfElev !== null && s.surfElev !== undefined && !isNaN(s.surfElev)) {
      known[i] = s.surfElev;
    }
  }

  // Linear interpolation across null gaps
  const result = [...known];
  let left = 0;
  while (left < n) {
    if (result[left] !== null) { left++; continue; }
    let right = left + 1;
    while (right < n && result[right] === null) right++;
    if (right >= n) break;                       // no more known pts
    const vL = result[left - 1];
    const vR = result[right];
    const hL = stations[left - 1].hDist;
    const hR = stations[right].hDist;
    for (let k = left; k < right; k++) {
      const frac = (hR - hL) > 0 ? (stations[k].hDist - hL) / (hR - hL) : 0;
      result[k] = vL + frac * (vR - vL);
    }
    left = right + 1;
  }

  return stations.map((s, i) => ({
    hDist: s.hDist,
    elev:  result[i] !== null ? parseFloat(result[i].toFixed(3)) : 0
  }));
}

/**
 * buildMeasuredDepthLine
 *
 * Now produces the **ground elevation profile** derived from measured vs
 * calculated depth.  For each rod where the user entered a measDepth:
 *
 *   ground_elev = measDepth − calcTVD
 *
 * The resulting line is plotted on the chart as the field-surveyed ground
 * level — NOT as a second bore path.
 *
 * Returns array: [{ hDist, elev, rodNum, measDepth, calcTVD, diff }, …]
 */
function buildMeasuredDepthLine(stations, groundLine) {
  const points = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];

    if (s.measDepth === null || s.measDepth === undefined || isNaN(s.measDepth)) continue;

    const groundElev = parseFloat((s.measDepth - s.tvd).toFixed(3));
    const diff       = parseFloat((s.measDepth - s.tvd).toFixed(3));  // same as groundElev, kept for clarity

    points.push({
      hDist:     s.hDist,
      elev:      groundElev,
      rodNum:    s.rodNum,
      measDepth: s.measDepth,
      calcTVD:   s.tvd,
      diff:      diff
    });
  }

  return points;
}

/**
 * Summary statistics
 */
function calcStats(stations, unit) {
  if (!stations || stations.length < 2) return null;
  const last   = stations[stations.length - 1];
  const maxTVD = Math.max(...stations.map(s => s.tvd));
  const maxDepthStation = stations.find(s => s.tvd === maxTVD);
  const initAzi = stations[0].azi;
  const maxAziDev = Math.max(...stations.map(s => {
    let d = Math.abs(s.azi - initAzi);
    if (d > 180) d = 360 - d;
    return d;
  }));
  const hasMeasured = stations.some(s => s.measDepth !== null && !isNaN(s.measDepth));
  const u = unit === 'metric' ? 'm' : 'ft';
  return {
    totalMD:      last.md.toFixed(2),
    totalHDist:   last.hDist.toFixed(2),
    maxTVD:       maxTVD.toFixed(2),
    maxTVDAtRod:  maxDepthStation ? maxDepthStation.rodNum : '—',
    exitHDist:    last.hDist.toFixed(2),
    totalRods:    stations.length - 1,
    maxAziDev:    maxAziDev.toFixed(1),
    hasMeasured,
    unit: u
  };
}

/**
 * Dogleg Severity — degrees per 100 ft (imperial) or per 30 m (metric)
 */
function calcDLS(inc1_h, azi1, inc2_h, azi2, rodLen, unit) {
  const DL  = toDeg(doglegAngle(90 - inc1_h, azi1, 90 - inc2_h, azi2));
  const per = unit === 'metric' ? 30 : 100;
  return rodLen > 0 ? ((DL / rodLen) * per).toFixed(2) : '0.00';
}
