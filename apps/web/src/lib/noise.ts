/**
 * Dependency-free 3D gradient noise (Ken Perlin's 2002 "improved noise"
 * reference algorithm, re-implemented directly rather than imported).
 *
 * `three` ships an equivalent under `three/examples/jsm/math/ImprovedNoise.js`,
 * but that path isn't guaranteed to be resolvable through the installed
 * `three` package's `exports` map across versions, and pulling in a whole new
 * noise library for one displacement pass isn't worth a new dependency. This
 * is ~40 lines and has no external references.
 *
 * Used by `BrainCore` to displace a sphere's surface into an organic, folded
 * shape (gyri/sulci) — deterministic per-seed, so the same mesh regenerates
 * identically across renders.
 */

const PERMUTATION = [
  151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142,
  8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203,
  117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165,
  71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92,
  41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208,
  89, 18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217,
  226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227, 47, 16, 58,
  17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155,
  167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218,
  246, 97, 228, 251, 34, 242, 193, 238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14,
  239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204, 176, 115, 121, 50, 45, 127, 4, 150,
  254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180,
];

/** The permutation table repeated once, so index math never needs a modulo. */
const PERM = new Uint8Array(512);
for (let i = 0; i < 512; i += 1) {
  PERM[i] = PERMUTATION[i & 255];
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(t: number, a: number, b: number): number {
  return a + t * (b - a);
}

function grad(hash: number, x: number, y: number, z: number): number {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

/** Perlin noise at (x, y, z), roughly in [-1, 1]. */
export function noise3d(x: number, y: number, z: number): number {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  const Z = Math.floor(z) & 255;

  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const zf = z - Math.floor(z);

  const u = fade(xf);
  const v = fade(yf);
  const w = fade(zf);

  const a = PERM[X] + Y;
  const aa = PERM[a] + Z;
  const ab = PERM[a + 1] + Z;
  const b = PERM[X + 1] + Y;
  const ba = PERM[b] + Z;
  const bb = PERM[b + 1] + Z;

  return lerp(
    w,
    lerp(
      v,
      lerp(u, grad(PERM[aa], xf, yf, zf), grad(PERM[ba], xf - 1, yf, zf)),
      lerp(u, grad(PERM[ab], xf, yf - 1, zf), grad(PERM[bb], xf - 1, yf - 1, zf)),
    ),
    lerp(
      v,
      lerp(u, grad(PERM[aa + 1], xf, yf, zf - 1), grad(PERM[ba + 1], xf - 1, yf, zf - 1)),
      lerp(u, grad(PERM[ab + 1], xf, yf - 1, zf - 1), grad(PERM[bb + 1], xf - 1, yf - 1, zf - 1)),
    ),
  );
}

/**
 * Layered (fractal Brownian motion) noise — sums several octaves of
 * `noise3d` at increasing frequency and decreasing amplitude, which is what
 * actually produces the "many small folds over one broad shape" look a
 * single noise octave can't.
 */
export function fbmNoise3d(x: number, y: number, z: number, octaves = 4): number {
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let max = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise3d(x * frequency, y * frequency, z * frequency) * amplitude;
    max += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / max;
}
