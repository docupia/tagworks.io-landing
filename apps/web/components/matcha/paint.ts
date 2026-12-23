import { at, type Fluid } from "./fluid";

// Matcha colours: deep olive where the powder is thick, bright where it's thin, pale under foam.
const DARK = [52, 78, 18];
const LIGHT = [128, 160, 46];
const FOAM = [196, 212, 128];

const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Paint the bowl's liquid into `img` (a square, transparent outside the circle).
 * Light comes from the top left; liquid is glossy, foam is matte with tiny bubbles.
 */
export function paintTea(f: Fluid, img: ImageData) {
  const { n } = f;
  const size = img.width;
  const data = img.data;
  const scale = n / size;
  const centre = size / 2;
  const radius = size / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const o = (px + py * size) * 4;
      const rx = px + 0.5 - centre;
      const ry = py + 0.5 - centre;
      const r = Math.hypot(rx, ry) / radius;
      if (r > 1) {
        data[o + 3] = 0;
        continue;
      }
      // Bilinear sample of the grid.
      const gx = Math.min(n - 0.001, Math.max(1, px * scale + 0.5));
      const gy = Math.min(n - 0.001, Math.max(1, py * scale + 0.5));
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const sx = gx - x0;
      const sy = gy - y0;
      const i00 = at(n, x0, y0);
      const i10 = i00 + 1;
      const i01 = i00 + n + 2;
      const i11 = i01 + 1;
      const lerp = (field: Float32Array) => (field[i00] * (1 - sx) + field[i10] * sx) * (1 - sy) + (field[i01] * (1 - sx) + field[i11] * sx) * sy;
      const tea = lerp(f.tea);
      const foam = Math.min(1, lerp(f.foam) * 1.25);
      // Surface slope from the foam (foam stands a little higher than the liquid).
      const dfx = (f.foam[i10] - f.foam[i00] + f.foam[i11] - f.foam[i01]) * 0.5;
      const dfy = (f.foam[i01] - f.foam[i00] + f.foam[i11] - f.foam[i10]) * 0.5;
      const lightDot = Math.max(-1, Math.min(1, (-dfx * 0.6 - dfy * 0.7) * 6));
      // A window reflected in the glossy liquid, bent by the slope.
      const hx = rx / radius + 0.32 + dfx * 3;
      const hy = ry / radius + 0.38 + dfy * 3;
      // A window: a soft-edged rectangle, crisp enough to read as a reflection on wet tea.
      const wx = Math.max(0, 1 - Math.max(0, Math.abs(hx) - 0.09) / 0.05);
      const wy = Math.max(0, 1 - Math.max(0, Math.abs(hy) - 0.04) / 0.03);
      const gloss = wx * wy * (1 - foam * 0.85) * 0.75;
      // The tea is darker near the bowl wall, where it's deeper and in shadow.
      const depth = 1 - Math.max(0, r - 0.72) * 1.1;
      let red = DARK[0] + (LIGHT[0] - DARK[0]) * (1 - tea);
      let green = DARK[1] + (LIGHT[1] - DARK[1]) * (1 - tea);
      let blue = DARK[2] + (LIGHT[2] - DARK[2]) * (1 - tea);
      red += (FOAM[0] - red) * foam;
      green += (FOAM[1] - green) * foam;
      blue += (FOAM[2] - blue) * foam;
      // Grain: suspended powder in the liquid, tiny bubbles in the foam (light specks, darker pits).
      const bubble = hash(px, py);
      const grain = (hash(py * 3 + 1, px * 7 + 5) - 0.5) * 10 * (1 - foam);
      const specks = foam > 0.05 ? (bubble < foam * 0.16 ? 26 * foam : bubble > 1 - foam * 0.1 ? -20 * foam : 0) : 0;
      const shade = depth * (1 + lightDot * 0.18);
      red = red * shade + specks + grain;
      green = green * shade + specks + grain;
      blue = blue * shade + specks + grain * 0.5;
      // Reflection: mix toward warm white.
      red += (250 - red) * gloss;
      green += (252 - green) * gloss;
      blue += (238 - blue) * gloss;
      data[o] = red > 255 ? 255 : red < 0 ? 0 : red;
      data[o + 1] = green > 255 ? 255 : green < 0 ? 0 : green;
      data[o + 2] = blue > 255 ? 255 : blue < 0 ? 0 : blue;
      // Soft edge against the wall.
      data[o + 3] = r > 0.985 ? Math.round(255 * (1 - (r - 0.985) / 0.015)) : 255;
    }
  }
}
