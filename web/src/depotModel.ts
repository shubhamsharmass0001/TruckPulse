import {
  BoxGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  Vector3,
  BufferGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { halls, perimeter, warehouse } from "./industrialSite";
import { bays, pad } from "./yardMotion";

export const paint = ["#3165ef", "#f5a829", "#e25649", "#748bad"];
export type Group =
  | "site"
  | "shell"
  | "truck"
  | "door"
  | "lift"
  | "forks"
  | "palletA"
  | "palletB"
  | "beacon"
  | "reverse"
  | "hubs";
export type Part = {
  shape: BufferGeometry;
  matrix: Matrix4;
  hex: string;
  group: Group;
};
const cube = new BoxGeometry(),
  bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.075),
  wheel = new CylinderGeometry(0.5, 0.5, 1, 16),
  crown = new IcosahedronGeometry(0.5, 2);
export function model() {
  const parts: Part[] = [];
  const blue = "#3464e7",
    navy = "#253955",
    white = "#fafcff",
    grey = "#c5d2e8",
    yellow = "#ffbc32",
    black = "#213048";
  let group: Group = "site";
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
    parts.push({ shape, matrix: m, hex, group });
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
  const shadow = (x: number, z: number, w: number, d: number) => {
    box(x + 0.44, 0.021, z - 0.3, w + 0.34, 0.01, d + 0.28, "#d4def0");
    box(x + 0.26, 0.031, z - 0.16, w, 0.01, d, "#bdcce5");
    box(x, 0.041, z, w * 0.9, 0.01, d * 0.93, "#a8b9d4");
  };
  const stripe = (x: number, z: number, w: number, d: number, c = yellow) =>
    box(x, 0.052, z, w, 0.018, d, c);
  function tire(x: number, y: number, z: number, size: number) {
    add(wheel, x, y, z, size, 0.38, size, black, true);
    add(wheel, x, y, z, size * 0.54, 0.4, size * 0.54, "#a7bbd9", true);
    add(wheel, x, y, z, size * 0.29, 0.42, size * 0.29, white, true);
  }
  function truck(x: number, z: number, c: string) {
    shadow(x, z, 3.75, 12.5);
    box(x, 0.78, z, 2.95, 0.42, 11.9, navy);
    // Open trailer with a retractable rear shutter.
    box(x, 1.11, z - 1.67, 3.4, 0.16, 8.88, grey);
    box(x, 4.12, z - 1.67, 3.4, 0.16, 8.88, white);
    box(x, 2.62, z + 2.7, 3.4, 3.05, 0.13, white);
    group = "door";
    box(0, -1.42, 0, 3.12, 2.84, 0.1, grey);
    for (let k = 0; k < 7; k++)
      box(0, -0.18 - k * 0.4, -0.06, 3.1, 0.055, 0.04, white);
    group = "truck";
    box(x, 1.11, z - 1.67, 3.44, 0.15, 8.89, c);
    box(x, 3.99, z - 1.67, 3.45, 0.14, 8.89, c);
    for (const side of [-1, 1]) {
      const wall = x + side * 1.71;
      box(x + side * 1.63, 2.62, z - 1.67, 0.14, 3.06, 8.88, white);
      box(x + side * 1.32, 0.83, z - 6.04, 0.42, 0.21, 0.16, "#ff5942");
      group = "reverse";
      box(x + side * 0.86, 0.83, z - 6.05, 0.35, 0.21, 0.17, white);
      group = "truck";
      box(wall, 1.48, z - 1.67, 0.055, 0.42, 8.86, c);
      box(wall, 1.78, z - 1.67, 0.055, 0.075, 8.86, "#93b4ea");
      for (const dz of [-5.9, 2.56])
        box(wall, 2.77, z + dz, 0.045, 2.22, 0.09, grey);
      for (const dz of [-5.8, -3.1, -0.4, 2.3])
        box(wall + side * 0.035, 1.22, z + dz, 0.065, 0.09, 0.3, "#f7ad22");
      box(x + side * 1.64, 0.87, z + 3.72, 0.22, 0.55, 1.45, navy);
      box(x + side * 1.74, 0.93, z + 3.72, 0.08, 0.12, 1.4, grey);
      box(x + side * 1.63, 2.56, z + 3.56, 0.055, 1.3, 0.47, navy);
      for (const h of [2.14, 2.39, 2.64, 2.89])
        box(x + side * 1.67, h, z + 3.56, 0.045, 0.065, 0.47, "#6583a0");
      for (const dz of [-4.9, -3.42, 2, 4.9])
        tire(x + side * 1.39, 0.63, z + dz, 1.26);
      group = "hubs";
      for (const dz of [-4.9, -3.42, 2, 4.9])
        box(x + side * 1.6, 0.63, z + dz, 0.03, 0.09, 0.09, navy);
      group = "truck";
      box(x + side * 1.44, 0.86, z - 0.7, 0.3, 0.66, 2.9, grey);
    }
    add(bevel, x, 2.05, z + 4.55, 3.22, 2.85, 2.96, c);
    add(bevel, x, 3.66, z + 4.33, 3.06, 0.49, 2.6, c);
    add(bevel, x, 3.97, z + 3.96, 2.8, 0.19, 1.8, c);
    box(x, 3.28, z + 6.04, 3.04, 0.12, 0.32, navy);
    box(x, 2.65, z + 6.14, 0.05, 1.1, 0.07, navy);
    box(x, 1.99, z + 6.07, 2.91, 0.13, 0.1, white);
    box(x, 1.45, z + 6.18, 0.44, 0.38, 0.07, "#dee7ef");
    box(x, 1.45, z + 6.23, 0.28, 0.23, 0.04, navy);
    for (const dx of [-1.18, -0.88, 0.88, 1.18])
      box(x + dx, 3.54, z + 5.64, 0.19, 0.09, 0.09, "#fff2be");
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
    add(crown, x, 3.42, z, 2.46, 3.52, 2.46, "#57bd88");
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
    group = "beacon";
    add(wheel, x + 0.66, 3.03, z - 0.66, 0.3, 0.3, 0.3, "#ff8517");
    group = "lift";
    box(x, 1.36, z - 1.12, 1.73, 0.38, 0.52, yellow);
    box(x, 1.03, z - 1.4, 1.32, 0.19, 0.06, navy);
    // Seated operator with vest, helmet and steering column.
    box(x, 1.7, z, 0.72, 0.84, 0.5, "#ff8a30");
    add(crown, x, 2.3, z, 0.48, 0.51, 0.48, "#cd875d");
    add(wheel, x, 2.55, z, 0.64, 0.2, 0.64, yellow);
    box(x, 1.54, z + 0.65, 0.46, 0.4, 0.2, navy);
    add(bevel, x, 0.72, z, 1.9, 0.99, 2.77, yellow);
    box(x, 0.92, z, 1.93, 0.32, 1.86, blue);
    box(x, 1.74, z + 0.48, 0.6, 0.12, 0.22, black);
    for (const side of [-1, 1]) {
      box(x + side * 0.55, 1.24, z - 1.41, 0.33, 0.18, 0.04, "#ff6d42");
      box(x + side * 0.58, 2.67, z + 1.14, 0.29, 0.19, 0.13, white);
      box(x + side * 0.43, 1.76, z + 1.5, 0.09, 3.2, 0.16, "#9caab9");
    }
    box(x, 1.52, z - 0.45, 1.2, 1, 0.42, navy);
    box(x, 2.79, z, 1.91, 0.18, 2.19, navy);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        tire(x + side * 0.86, 0.4, z + end, 0.81);
        box(x + side * 0.82, 1.96, z + end, 0.12, 1.68, 0.12, navy);
      }
      box(x + side * 0.61, 1.7, z + 1.5, 0.13, 3.4, 0.16, black);
      group = "forks";
      box(x + side * 0.51, 0.13, z + 2.4, 0.16, 0.12, 1.85, black);
      box(x + side * 0.51, 0.56, z + 1.59, 0.15, 0.98, 0.13, navy);
      group = "lift";
    }
  }
  function pallet(color: string) {
    for (const i of [-1, 0, 1])
      box(i * 0.86, 0.1, 0, 0.15, 0.2, 1.55, "#a66a35");
    box(0, 0.25, 0, 2, 0.1, 1.55, "#e6a454");
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const x = side * 0.48,
          z = end * 0.37;
        box(x, 0.94, z, 0.92, 1.29, 0.71, color);
        box(x, 1.596, z, 0.13, 0.022, 0.705, "#ffe1a9");
        box(x, 0.95, z + end * 0.36, 0.13, 1.28, 0.025, "#ffdea0");
        box(x + side * 0.465, 1.14, z, 0.024, 0.24, 0.36, white);
      }
  }
  perimeter(box);
  box(0, -0.55, 0, 210, 1, 210, "#e0e9f9");
  box(0, -0.22, -11, 128, 0.45, 42, "#e1e9f7");
  box(0, -0.22, 31, 128, 0.45, 24, "#e9effa");
  box(0, -0.1, 14.5, 200, 0.21, 8.5, "#afc4eb");
  for (const z of [10.54, 18.46]) stripe(0, z, 160, 0.11);
  for (let i = -72; i <= 72; i += 4) stripe(i, 14.5, 2, 0.15, white);
  for (let x = -60; x <= 60; x += 5) tree(x, 41);
  for (const x of [-60, -20, 20, 60]) {
    for (let i = 0; i < 8; i++) stripe(x, 11.5 + i * 0.85, 2, 0.38, white);
    for (const z of [8.4, 20]) {
      const tx = x + (z > 10 ? 4 : 0);
      tree(tx - 1.7, z);
      box(tx, 2.4, z, 0.16, 4.8, 0.16, "#6983ab");
      box(tx, 4.8, z, 0.4, 0.21, 1.32, white);
    }
    for (let j = 0; j < 3; j++) {
      const z = -9 - j * 5;
      box(x, 1.7, z, 4.3, 3.4, 4.5, [blue, "#31b8b2", "#ff915b"][j]);
      for (let k = -2; k <= 2; k += 0.45)
        box(x + k, 1.7, z + 2.26, 0.09, 3.4, 0.09, "#42669a");
    }
  }
  for (const center of halls) {
    box(center, 3.2, -28, 35, 6.4, 0.48, white);
    box(center, 6.45, -28, 35, 0.29, 0.53, blue);
    group = "shell";
    warehouse(box, center);
    group = "site";
    for (const dx of [-14, -10, -6, -2, 2, 6, 10, 14]) rack(center + dx, -23);
    for (let i = -16; i <= 16; i += 8) {
      stripe(center + i, 1, 0.108, 14);
      stripe(center + i + 4, 31, 0.108, 14, grey);
    }
  }
  for (const center of halls) {
    for (const divider of [-8, 0, 8]) {
      const x = center + divider + 4;
      box(x, 0.08, 24, 2.15, 0.12, 5.5, "#dde7f0");
      box(x, 0.14, 24, 1.8, 0.12, 5.24, "#a4e4bf");
      tree(x, 23);
      add(crown, x, 0.68, 25.3, 1.45, 1.2, 1.46, "#60ce96");
    }
  }
  for (const x of bays) {
    stripe(x, 8, 8, 0.108);
    stripe(x + 4, 38, 8, 0.108, grey);
    for (let z = 0; z < 8; z += 2) stripe(x, z, 0.13, 1, "#ccd9ec");
    for (const dir of [-1, 1]) {
      const p = pad(x, dir);
      stripe(p.x, p.z, 2.76, 2.6, "#dfebff");
      stripe(p.x, p.z - 1.24, 2.76, 0.12, blue);
    }
    for (const side of [-1, 1]) {
      box(x + side * 2.29, 0.52, -6.67, 0.29, 1.04, 0.32, navy);
      box(x + side * 2.29, 0.85, -6.67, 0.3, 0.26, 0.33, yellow);
      stripe(x + side * 2.25, 1, 0.07, 13, "#c1d1eb");
    }
  }
  // Moving geometry is shared by all lanes. The renderer supplies
  // the current transform, pick ID and cab color for each instance.
  group = "truck";
  truck(0, 0, "cab");
  group = "lift";
  lift(0, 0);
  group = "palletA";
  pallet("#dfaa6c");
  group = "palletB";
  pallet("#efc385");
  return parts;
}
