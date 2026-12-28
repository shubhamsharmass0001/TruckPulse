// Dimensions share the same metre-scale coordinate system as the truck paths.
type Box = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
) => void;
export const halls = [-40, 0, 40];
const trim = "#214cae",
  white = "#edf3ff",
  steel = "#a7bbdb",
  blue = "#3566de",
  slate = "#344b74";

export function warehouse(box: Box, center: number) {
  const part: Box = (x, y, z, w, h, d, color) =>
    box(x + center, y, z, w, h, d, color);
  // The loading apron stays clear of turning forks and both pallet pads.
  part(0, 5.56, -8.64, 34, 1.92, 0.35, white);
  for (let i = -16.8; i < 17; i += 0.48) {
    part(i, 5.56, -8.43, 0.064, 1.86, 0.08, "#cddbf1");
  }
  for (const side of [-1, 1]) {
    part(side * 17, 3.22, -18.4, 0.22, 6.46, 19.5, white);
    for (let i = 0; i < 37; i++)
      part(side * 17.13, 3.22, -9 - i * 0.52, 0.07, 6.46, 0.1, "#c6d5ef");
    part(side * 17.2, 0.45, -18.4, 0.12, 0.9, 19.5, steel);
    part(side * 17.24, 5.95, -18.4, 0.14, 0.32, 19.5, blue);
    for (const z of [-9, -27.9])
      part(side * 17.18, 3.24, z, 0.34, 6.5, 0.36, trim);
    // High clerestory windows and downpipes.
    for (let i = 0; i < 4; i++) {
      part(side * 17.17, 4.24, -12 - i * 4.3, 0.11, 1.12, 3.34, slate);
      part(side * 17.24, 4.49, -12 - i * 4.3, 0.06, 0.42, 3.24, "#7498c8");
      part(side * 17.27, 4.24, -12 - i * 4.3, 0.06, 1.15, 0.08, white);
    }
  }
  part(0, 6.54, -18.25, 35.2, 0.35, 20.8, trim);
  const roof = center === 0 ? "#437af0" : "#c4d6f3";
  part(0, 6.82, -18.25, 35, 0.28, 20.64, roof);
  for (let x = -17; x <= 17; x += 0.58)
    part(
      x,
      6.99,
      -18.25,
      0.085,
      0.07,
      20.4,
      center === 0 ? "#3463d2" : "#aec5e7",
    );
  for (const z of [-28.45, -8.05]) part(0, 7, z, 35, 0.14, 0.2, trim);
  // Raised skylights and extraction units, set back from the fascia.
  for (const side of [-1, 1]) {
    for (const x of [9, 13]) {
      part(side * x, 7.08, -18.6, 2, 0.14, 12.1, slate);
      part(side * x, 7.18, -18.6, 1.82, 0.12, 11.9, "#95cdf6");
      for (let i = 0; i < 6; i++)
        part(side * x, 7.26, -24.5 + i * 2.36, 2, 0.08, 0.1, white);
    }
    for (const x of [2, 5]) {
      part(side * x + 0.18, 7.06, -25.1, 2.38, 0.08, 2.5, trim);
      part(side * x, 7.46, -25, 2.1, 0.82, 2.08, white);
      part(side * x, 7.9, -25, 1.7, 0.1, 1.7, slate);
      for (let i = -0.65; i < 0.7; i += 0.26)
        part(side * x, 7.97, -25 + i, 1.68, 0.06, 0.1, steel);
    }
  }
  for (const x of [-12, -4, 4, 12]) {
    part(x, 4.96, -8.18, 5.9, 0.55, 0.8, trim);
    part(x, 4.6, -8.06, 4.6, 0.1, 0.26, "#fff3c6");
    part(x, 5.8, -8.34, 2.18, 0.95, 0.18, trim);
    for (const side of [-1, 1]) {
      part(x + side * 3.38, 2.32, -8.65, 1.24, 4.64, 0.4, white);
      part(x + side * 2.8, 2.31, -8.36, 0.35, 4.65, 0.46, trim);
      part(x + side * 2.55, 2.33, -8.26, 0.16, 4.65, 0.3, slate);
      for (let k = 1; k <= 3; k++)
        part(x + side * (2.8 + k * 0.32), 2.3, -8.41, 0.048, 4.58, 0.09, steel);
      part(x + side * 2.91, 0.62, -7.87, 0.36, 1.24, 0.36, "#ffc034");
      part(x + side * 2.91, 0.82, -7.87, 0.37, 0.3, 0.37, "#263552");
    }
  }
}

export function perimeter(box: Box) {
  // The campus boundary is beyond the trucks' furthest staging position.
  for (const z of [-35, 44]) {
    for (let x = -64; x <= 64; x += 4) {
      box(x, 1.04, z, 0.16, 2.14, 0.16, steel);
      if (x < 64) box(x + 2, 0.88, z, 3.9, 1.75, 0.11, "#cfdbf0");
    }
    box(0, 1.84, z, 128, 0.1, 0.18, white);
  }
  for (const side of [-1, 1]) {
    for (let z = -35; z < 44; z += 4) {
      if (z > 7 && z < 21) continue;
      box(side * 64, 1, z, 0.14, 2, 0.16, steel);
      box(side * 64, 0.9, z + 2, 0.12, 1.8, 4, "#c8d5eb");
    }
    box(0, 0, side * 53, 280, 0.06, 10, "#b7c9e6");
    for (let x = -122; x < 125; x += 5)
      box(x, 0.05, side * 53, 2, 0.02, 0.14, white);
    for (let i = -5; i <= 5; i++) {
      const x = i * 21,
        z = side * (71 + (i % 2) * 3),
        h = 6 + (Math.abs(i * 7 + side) % 4) * 3;
      box(x, h / 2, z, 15, h, 15, "#e3eaf7");
      box(x, h + 0.2, z, 15.3, 0.42, 15.3, "#f7fbff");
      box(x + 2, h + 0.9, z, 5, 1.4, 4, steel);
      for (let y = 2.7; y < h; y += 3) {
        for (let k = -6; k <= 6; k += 3) {
          box(x + k, y, z - side * 7.55, 1.75, 1.34, 0.13, "#a8bee5");
          box(x + 7.55, y, z + k, 0.13, 1.34, 1.75, "#adc4ed");
          box(x - 7.55, y, z + k, 0.13, 1.34, 1.75, "#adc4ed");
        }
      }
    }
  }
  // Maintenance equipment along the protected cross-aisles.
  for (const x of [-20, 20]) {
    for (const side of [-1, 1]) {
      const a = x + side * 1.55;
      box(a, 0.16, -3, 2.2, 0.28, 3.6, steel);
      box(a, 1.24, -3, 1.58, 2.1, 1.22, white);
      box(a, 1.63, -2.35, 1.16, 0.81, 0.1, slate);
      box(a, 1.8, -2.28, 0.74, 0.13, 0.05, "#57e5bf");
      box(a, 0.67, -2.35, 0.7, 0.26, 0.11, blue);
    }
  }
}

export function bayNumber(x: number) {
  const hall = halls.findIndex((center) => Math.abs(center - x) < 16);
  return (
    String.fromCharCode(65 + hall) + String((x - halls[hall] + 12) / 8 + 1)
  );
}
