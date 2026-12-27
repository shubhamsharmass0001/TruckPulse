import { Vector3, Matrix4 } from "three";
import { Part, positions } from "./depotModel";
import { Vehicle } from "./domain";
export type View = {
  yaw: number;
  zoom: number;
  targetX: number;
  targetZ: number;
  x: number;
  y: number;
};
// Orthographic software rasterizer. The depth buffer also identifies the truck
// at each pixel, even when the browser has disabled hardware acceleration.
export function renderYard(
  canvas: HTMLCanvasElement,
  parts: Part[],
  fleet: Vehicle[],
  view: View,
  fast = false,
) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const ratio = fast
    ? 0.72
    : Math.min(
        2,
        Math.max(1.7, devicePixelRatio),
        Math.sqrt(4600000 / (w * h)),
      );
  const W = (canvas.width = Math.round(w * ratio)),
    H = (canvas.height = Math.round(h * ratio));
  const image = ctx.createImageData(W, H),
    pixels = new Uint32Array(image.data.buffer);
  const depth = new Float32Array(W * H).fill(-Infinity),
    ids = new Int8Array(W * H).fill(-1);
  pixels.fill(0xfff4eee6);
  const scale = Math.min(W / (w < 740 ? 29 : 58), H / 29) * view.zoom;
  const cs = Math.cos(view.yaw),
    sn = Math.sin(view.yaw),
    tilt = 0.55,
    up = Math.sqrt(1 - tilt * tilt);
  const transform = new Matrix4().set(
    cs * scale,
    0,
    sn * scale,
    W * (0.5 + view.x) - scale * (cs * view.targetX + sn * view.targetZ),
    -sn * tilt * scale,
    -up * scale,
    cs * tilt * scale,
    H * ((w < 740 ? 0.46 : 0.5) + view.y) +
      scale * tilt * (sn * view.targetX - cs * view.targetZ),
    -sn * up,
    tilt,
    cs * up,
    0,
    0,
    0,
    0,
    1,
  );
  const project = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).applyMatrix4(transform);
  function triangle(
    a: Vector3,
    b: Vector3,
    c: Vector3,
    color: number,
    id: number,
  ) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      ex = c.x - a.x,
      ey = c.y - a.y;
    const area = dx * ey - dy * ex;
    if (area >= -0.0001) return;
    const x1 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))),
      x2 = Math.min(W - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const y1 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
      y2 = Math.min(H - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    const du = ey / area,
      dv = -dy / area,
      dz = b.z - a.z,
      ez = c.z - a.z;
    for (let y = y1; y <= y2; y++) {
      let u = ((x1 - a.x) * ey - (y - a.y) * ex) / area,
        v = ((y - a.y) * dx - (x1 - a.x) * dy) / area;
      let i = y * W + x1;
      for (let x = x1; x <= x2; x++, i++, u += du, v += dv) {
        if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue;
        const z = a.z + dz * u + ez * v;
        if (z >= depth[i]) {
          depth[i] = z;
          pixels[i] = color;
          ids[i] = id;
        }
      }
    }
  }
  const light = new Vector3(-0.51, 0.81, 0.29).normalize();
  const camera = new Matrix4();
  const normal = new Vector3();
  for (const part of parts) {
    const { shape, matrix, id } = part;
    const pos = shape.attributes.position,
      idx = shape.index?.array;
    const rgb = parseInt(part.hex.slice(1), 16);
    camera.multiplyMatrices(transform, matrix);
    const vertices = [];
    for (let i = 0; i < pos.count; i++)
      vertices.push(
        new Vector3().fromBufferAttribute(pos, i).applyMatrix4(camera),
      );
    for (let t = 0; t < (idx?.length ?? pos.count); t += 3) {
      const i = idx ? idx[t] : t,
        j = idx ? idx[t + 1] : t + 1,
        k = idx ? idx[t + 2] : t + 2;
      normal
        .fromBufferAttribute(shape.attributes.normal, i)
        .transformDirection(matrix);
      const shade = 0.78 + 0.29 * Math.max(0, normal.dot(light));
      const color =
        0xff000000 |
        Math.min(255, (rgb >> 16) * shade) |
        (Math.min(255, ((rgb >> 8) & 255) * shade) << 8) |
        (Math.min(255, (rgb & 255) * shade) << 16);
      triangle(vertices[i], vertices[j], vertices[k], color, id);
    }
  }
  ctx.putImageData(image, 0, 0);
  // Trailer lettering follows the visible side of the 3D body.
  for (const [i, [x, z]] of positions.entries()) {
    if (!fleet[i] || Math.abs(sn) < 0.26) continue;
    const side = sn > 0 ? -1 : 1;
    const p = project(x + side * 1.72, 2.55, z - 1.3);
    if (ids[Math.round(p.y) * W + Math.round(p.x)] !== i) continue;
    ctx.save();
    ctx.transform(
      Math.abs(sn) * scale,
      Math.sign(sn) * cs * tilt * scale,
      0,
      up * scale,
      p.x,
      p.y,
    );
    ctx.fillStyle = "#2852c5";
    ctx.textAlign = "center";
    ctx.font = "800 1px Arial";
    ctx.fillText("TruckPulse", 0, 0, 5.8);
    ctx.font = "bold 0.49px monospace";
    ctx.fillStyle = "#445c88";
    ctx.fillText(fleet[i].id, 0, 0.68);
    ctx.restore();
  }
  return (x: number, y: number) =>
    ids[Math.floor(y * ratio) * W + Math.floor(x * ratio)] ?? -1;
}
