import {
  BoxGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  Vector3,
  BufferGeometry,
} from "three";
import { Vehicle } from "./domain";

export const paint = ["#3165ef", "#f5a829", "#e25649", "#748bad"];
export type Part = {
  shape: BufferGeometry;
  matrix: Matrix4;
  hex: string;
  id: number;
};
const cube = new BoxGeometry(),
  wheel = new CylinderGeometry(0.5, 0.5, 1, 16),
  crown = new IcosahedronGeometry(0.5, 1);
export const positions = [
  [-4, 0],
  [4, 0],
  [-12, 0],
  [12, 0],
  [-21, 0],
  [-29, 0],
  [21, 0],
  [29, 0],
  [-4, 33],
  [4, 33],
  [-12, 33],
  [12, 33],
];
export function model(fleet: Vehicle[]) {
  const parts: Part[] = [];
  const blue = "#3464e7",
    navy = "#253955",
    white = "#fafcff",
    grey = "#c5d2e8",
    yellow = "#ffc334",
    black = "#213048";
  let id = -1;
  const add = (
    shape: BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    rotateWheel = false,
  ) => {
    const m = new Matrix4();
    if (rotateWheel) m.makeRotationZ(Math.PI / 2);
    m.scale(new Vector3(w, h, d)).setPosition(x, y, z);
    parts.push({ shape, matrix: m, hex, id });
  };
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) => add(cube, x, y, z, w, h, d, c);
  const shadow = (x: number, z: number, w: number, d: number) =>
    box(x + 0.6, 0.026, z - 0.38, w, 0.012, d, "#ced9ea");
  const stripe = (x: number, z: number, w: number, d: number, c = yellow) =>
    box(x, 0.052, z, w, 0.018, d, c);
  function tire(x: number, y: number, z: number, size: number) {
    add(wheel, x, y, z, size, 0.38, size, black, true);
    add(wheel, x, y, z, size * 0.54, 0.4, size, "#a7bbd9", true);
    add(wheel, x, y, z, size * 0.29, 0.42, size, white, true);
  }
  function truck(x: number, z: number, c: string) {
    shadow(x, z, 3.75, 12.5);
    box(x, 0.78, z, 2.95, 0.42, 11.9, navy);
    box(x, 2.62, z - 1.67, 3.4, 3.15, 8.88, white);
    box(x, 1.23, z - 1.67, 3.44, 0.2, 8.89, c);
    box(x, 3.99, z - 1.67, 3.45, 0.14, 8.89, c);
    for (const side of [-1, 1]) {
      const wall = x + side * 1.71;
      for (let i = 0; i < 3; i++)
        box(wall, 1.58 + i * 0.36, -5.62 + z, 0.045, 0.34, 1.65 - i * 0.5, c);
      for (const dz of [-4.9, -3.42, 2, 4.9])
        tire(x + side * 1.39, 0.63, z + dz, 1.26);
      box(x + side * 1.44, 0.86, z - 0.7, 0.3, 0.66, 2.9, grey);
    }
    box(x, 2.05, z + 4.55, 3.22, 2.85, 2.96, c);
    box(x, 3.66, z + 4.33, 3.06, 0.49, 2.6, c);
    box(x, 3.97, z + 3.96, 2.8, 0.19, 1.8, c);
    box(x, 2.64, z + 6.05, 2.9, 1.12, 0.09, navy);
    box(x, 2.85, z + 6.11, 2.8, 0.16, 0.02, "#446288");
    box(x, 1.42, z + 6.06, 1.96, 0.95, 0.1, black);
    for (let i = 0; i < 4; i++)
      box(x, 1.11 + i * 0.19, z + 6.13, 1.78, 0.064, 0.04, "#788fac");
    box(x, 0.68, z + 6.06, 3.28, 0.32, 0.35, navy);
    box(x, 0.76, z + 6.25, 0.87, 0.23, 0.05, yellow);
    for (const side of [-1, 1]) {
      box(x + side * 1.617, 2.64, z + 4.98, 0.05, 1.09, 1.63, navy);
      box(x + side * 1.62, 1.9, z + 4.34, 0.07, 0.09, 0.38, navy);
      box(x + side * 1.76, 2.72, z + 5.95, 0.4, 0.1, 0.12, black);
      box(x + side * 1.93, 2.46, z + 5.95, 0.15, 0.61, 0.31, black);
      box(x + side * 1.27, 1.14, z + 6.1, 0.54, 0.31, 0.14, "#fff7cb");
      box(x + side * 1.27, 1.46, z + 6.09, 0.54, 0.13, 0.12, yellow);
    }
  }
  function tree(x: number, z: number) {
    shadow(x + 1, z, 2.4, 1.7);
    box(x, 1.5, z, 0.28, 3, 0.28, "#96795f");
    add(crown, x, 3.42, z, 2.46, 3.22, 2.46, "#47ca8a");
  }
  function rack(x: number, z: number) {
    shadow(x, z, 2.4, 8);
    for (const side of [-1, 1])
      for (let k = -4; k <= 4; k += 4)
        box(x + side, 2.1, z + k, 0.13, 4.2, 0.13, blue);
    for (let level = 0; level < 3; level++) {
      const y = 0.34 + level * 1.38;
      box(x, y, z, 2, 0.11, 8, "#b7cef3");
      for (const side of [-1, 1]) box(x + side, y, z, 0.16, 0.17, 8, "#ff9c24");
      for (let k = 0; k < 4; k++) {
        if ((Math.abs(x) + level + k) % 5 === 0) continue;
        const color = (level + k) % 4 === 0 ? "#6c91eb" : "#efbb76";
        box(x, y + 0.59, z - 3 + k * 2, 1.66, 1.06, 1.75, color);
        box(x, y + 1.13, z - 3 + k * 2, 1.67, 0.025, 0.19, "#ffe1ae");
        box(x - 0.84, y + 0.61, z - 3 + k * 2, 0.02, 0.34, 0.54, white);
      }
    }
  }
  function lift(x: number, z: number) {
    shadow(x, z, 2.1, 3.7);
    box(x, 0.72, z, 1.9, 0.99, 2.77, yellow);
    box(x, 1.52, z - 0.45, 1.2, 1, 0.42, navy);
    box(x, 2.79, z, 1.91, 0.18, 2.19, navy);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        tire(x + side * 0.86, 0.4, z + end, 0.81);
        box(x + side * 0.82, 1.96, z + end, 0.12, 1.68, 0.12, navy);
      }
      box(x + side * 0.61, 1.7, z + 1.5, 0.13, 3.4, 0.16, black);
      box(x + side * 0.61, 0.23, z + 2.45, 0.16, 0.14, 2, black);
    }
  }
  box(0, -0.55, 0, 210, 1, 210, "#e6edf8");
  box(0, -0.22, -9, 72, 0.45, 38, "#f7faff");
  box(0, -0.22, 31, 72, 0.45, 24, "#f8fbff");
  box(0, -0.1, 14.5, 200, 0.21, 8.5, "#b7cdf7");
  for (const z of [10.54, 18.46]) stripe(0, z, 160, 0.11);
  for (let i = -60; i <= 60; i += 4) stripe(i, 14.5, 2, 0.15, white);
  for (const x of [-34, 34]) {
    box(x, -0.02, -2, 7, 0.07, 75, "#b7cdf7");
    for (let i = -35; i <= 35; i += 4) stripe(x, i, 0.15, 2, white);
  }
  for (let i = -30; i <= 30; i += 5) {
    tree(i, 21);
    if (Math.abs(i) > 16) tree(i, 9);
  }
  for (const x of [-16, 16]) {
    for (let i = 0; i < 8; i++) stripe(x, 11.5 + i * 0.85, 2, 0.38, white);
    for (const z of [8.4, 20]) {
      box(x, 2.4, z, 0.16, 4.8, 0.16, "#6983ab");
      box(x, 4.8, z, 0.4, 0.21, 1.32, white);
    }
  }
  for (let i = -32; i < 32; i += 8) {
    stripe(i, 1, 0.108, 14);
    stripe(i + 4, 8, 8, 0.108);
    stripe(i + 4, 8.61, 1, 0.15, white);
  }
  box(0, 3.2, -25, 35, 6.4, 0.48, white);
  box(0, 6.45, -25, 35, 0.29, 0.53, blue);
  for (const x of [-17, 17]) {
    box(x, 3.2, -16, 0.45, 6.4, 18, white);
    box(x, 6.47, -16, 0.51, 0.24, 18, blue);
  }
  for (const x of [-14, -10, -6, -2, 2, 6, 10, 14]) rack(x, -19.8);
  for (const x of [-12, -4, 4, 12]) {
    for (const side of [-1, 1]) {
      box(x + side * 3.35, 2.35, -7, 1.32, 4.7, 0.44, white);
      box(x + side * 2.68, 2.32, -6.8, 0.28, 4.64, 0.56, blue);
      box(x + side * 2.32, 0.49, -6, 0.24, 0.98, 0.26, yellow);
      box(x + side * 2.32, 0.68, -6, 0.26, 0.24, 0.28, black);
    }
    box(x, 4.82, -6.92, 5.74, 0.5, 0.64, blue);
    box(x, 4.6, -7, 8, 0.16, 0.32, "#c0cfe4");
  }
  lift(-8, -12);
  lift(6, -12);
  for (const x of [-23, 23]) {
    for (let k = 0; k < 3; k++) {
      const z = -10 - k * 4;
      box(x, 1.7, z, 9, 3.4, 3.5, [blue, "#31b8b2", "#ff915b"][k]);
      for (let j = -4; j <= 4; j += 0.49)
        box(x + j, 1.7, z + 1.77, 0.09, 3.4, 0.09, "#42669a");
    }
  }
  positions.forEach(([x, z], i) => {
    const v = fleet[i];
    if (!v) return;
    id = i;
    truck(x, z, paint[v.lost ? 3 : v.level]);
  });
  return parts;
}
