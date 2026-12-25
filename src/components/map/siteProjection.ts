import { siteAnchors, siteTriangles } from './siteAnchors';

type Point = [number, number];

// Local tangent grid used to register the supplied model with the festival plan.
// X grows east, Z grows south. The main entrance is the common origin.
const gateLng = 53.62086170466516;
const gateLat = 56.60862734695532;
const metresPerLng = 61267;
const metresPerLat = 111320;
const gateX = 362;
const gateZ = 674;

// The editor uses real coordinates, whereas the model compresses and shifts
// parts of the grounds. Map each triangle affinely. Swapping the two grids
// gives the exact inverse, including on shared edges and around the boundary.
function makeTransform(input: 0 | 2) {
  const output = 2 - input;
  const cells = siteTriangles.map(([i, j, k]) => {
    const a = siteAnchors[i], b = siteAnchors[j], c = siteAnchors[k];
    const x = a[input], z = a[input + 1];
    const dx1 = b[input] - x, dz1 = b[input + 1] - z;
    const dx2 = c[input] - x, dz2 = c[input + 1] - z;
    const det = dx1 * dz2 - dz1 * dx2;
    return {
      x, z,
      left: Math.min(x, b[input], c[input]),
      right: Math.max(x, b[input], c[input]),
      top: Math.min(z, b[input + 1], c[input + 1]),
      bottom: Math.max(z, b[input + 1], c[input + 1]),
      ux: dz2 / det, uz: -dx2 / det, vx: -dz1 / det, vz: dx1 / det,
      tx: a[output], tz: a[output + 1],
      bx: b[output] - a[output], bz: b[output + 1] - a[output + 1],
      cx: c[output] - a[output], cz: c[output + 1] - a[output + 1],
    };
  });
  return (x: number, z: number): Point => {
    for (const cell of cells) {
      if (x < cell.left || x > cell.right || z < cell.top || z > cell.bottom) continue;
      const dx = x - cell.x, dz = z - cell.z;
      const u = cell.ux * dx + cell.uz * dz;
      const v = cell.vx * dx + cell.vz * dz;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      return [cell.tx + u * cell.bx + v * cell.cx, cell.tz + u * cell.bz + v * cell.cz];
    }
    // Never clamp an off-site GPS position onto the nearest site feature.
    return [x, z];
  };
}

const forward = makeTransform(0);
const inverse = makeTransform(2);

export function toSite(lng: number, lat: number): Point {
  return forward(gateX + (lng - gateLng) * metresPerLng, gateZ - (lat - gateLat) * metresPerLat);
}

export function fromSite(x: number, z: number): Point {
  const [east, south] = inverse(x, z);
  return [gateLng + (east - gateX) / metresPerLng, gateLat - (south - gateZ) / metresPerLat];
}
