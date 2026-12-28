import { Vector3, Matrix4 } from "three";
import { model, paint, type Part, type Group } from "./depotModel";
import { halls, bayNumber } from "./industrialSite";
import { bays, type Pose, type indicators } from "./yardMotion";
import { truckBrand, type Vehicle } from "./domain";
export type View = {
  cutaway: boolean;
  yaw: number;
  zoom: number;
  targetX: number;
  targetZ: number;
  x: number;
  y: number;
};
// Orthographic software rasterizer. The depth buffer also identifies the truck
// at each pixel, even when the browser has disabled hardware acceleration.
export function renderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const parts = model();
  const site = parts.filter((p) => p.group === "site" || p.group === "shell");
  const moving = parts.filter((p) => p.group !== "site" && p.group !== "shell");
  let W = 0,
    H = 0,
    ratio = 1,
    scale = 1,
    cache = "";
  let image: ImageData,
    pixels: Uint32Array,
    depth: Float32Array,
    ids: Int8Array;
  let base: Uint32Array, baseDepth: Float32Array;
  let clipLeft = 0,
    clipTop = 0,
    clipRight = 0,
    clipBottom = 0;
  const transform = new Matrix4();
  const tilt = 0.55,
    up = Math.sqrt(1 - tilt * tilt);
  function setup(view: View, fast: boolean) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const key = [w, h, view.yaw, view.zoom, view.cutaway, fast].join("/");
    const reuse = key === cache;
    const previousX = transform.elements[12],
      previousY = transform.elements[13];
    cache = key;
    ratio = Math.min(fast ? 0.8 : 1.35, Math.sqrt(1900000 / (w * h)));
    if (W !== Math.round(w * ratio) || H !== Math.round(h * ratio)) {
      W = canvas.width = Math.round(w * ratio);
      H = canvas.height = Math.round(h * ratio);
      image = ctx.createImageData(W, H);
      pixels = new Uint32Array(image.data.buffer);
      depth = new Float32Array(W * H);
      base = new Uint32Array(W * H);
      baseDepth = new Float32Array(W * H);
      ids = new Int8Array(W * H);
    }
    scale = Math.min(W / (w < 740 ? 30 : 59), H / 30) * view.zoom;
    const cs = Math.cos(view.yaw),
      sn = Math.sin(view.yaw);
    transform.set(
      cs * scale,
      0,
      sn * scale,
      Math.round(
        W * ((w > 950 && w < 1170 ? 0.466 : 0.5) + view.x) -
          scale * (cs * view.targetX + sn * view.targetZ),
      ),
      -sn * tilt * scale,
      -up * scale,
      cs * tilt * scale,
      Math.round(
        H * ((w < 740 ? 0.46 : 0.5) + view.y) +
          scale * tilt * (sn * view.targetX - cs * view.targetZ),
      ),
      -sn * up,
      tilt,
      cs * up,
      0,
      0,
      0,
      0,
      1,
    );
    // Orthographic panning is a translation of the static color and
    // depth layers. While following a truck only paint newly exposed strips.
    const dx = transform.elements[12] - previousX,
      dy = transform.elements[13] - previousY;
    if (reuse && !dx && !dy) {
      pixels.set(base);
      depth.set(baseDepth);
      return;
    }
    function paintSite(
      left: number,
      top: number,
      right: number,
      bottom: number,
    ) {
      if (left >= right || top >= bottom) return;
      clipLeft = left;
      clipTop = top;
      clipRight = right;
      clipBottom = bottom;
      for (let y = top; y < bottom; y++) {
        pixels.fill(0xfff4eee6, y * W + left, y * W + right);
        depth.fill(-Infinity, y * W + left, y * W + right);
      }
      for (const p of site) {
        if (p.group === "shell" && view.cutaway) continue;
        draw(p, p.matrix, -1, p.hex);
      }
    }
    if (reuse && Math.abs(dx) < W && Math.abs(dy) < H) {
      const x0 = Math.max(0, dx),
        x1 = Math.min(W, W + dx);
      const y0 = Math.max(0, dy),
        y1 = Math.min(H, H + dy);
      for (let y = y0; y < y1; y++) {
        const source = (y - dy) * W - dx;
        pixels.set(base.subarray(source + x0, source + x1), y * W + x0);
        depth.set(baseDepth.subarray(source + x0, source + x1), y * W + x0);
      }
      paintSite(0, 0, W, y0);
      paintSite(0, y1, W, H);
      paintSite(0, y0, x0, y1);
      paintSite(x1, y0, W, y1);
    } else paintSite(0, 0, W, H);
    base.set(pixels);
    baseDepth.set(depth);
    clipLeft = 0;
    clipRight = W;
    clipTop = 0;
    clipBottom = H;
  }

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
    const x1 = Math.max(clipLeft, Math.ceil(Math.min(a.x, b.x, c.x))),
      x2 = Math.min(clipRight - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const y1 = Math.max(clipTop, Math.ceil(Math.min(a.y, b.y, c.y))),
      y2 = Math.min(clipBottom - 1, Math.floor(Math.max(a.y, b.y, c.y)));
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

  const vertices: Vector3[] = [];
  const rgbCache = new Map<string, number>();
  function draw(part: Part, matrix: Matrix4, id: number, hex: string) {
    const { shape } = part;
    camera.multiplyMatrices(transform, matrix);
    const m = camera.elements;
    const ex = (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8])) * 0.5;
    if (m[12] + ex < clipLeft || m[12] - ex >= clipRight) return;
    const ey = (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])) * 0.5;
    if (m[13] + ey < clipTop || m[13] - ey >= clipBottom) return;
    const pos = shape.attributes.position,
      idx = shape.index?.array;
    let rgb = rgbCache.get(hex);
    if (rgb === undefined) {
      rgb = parseInt(hex.slice(1), 16);
      rgbCache.set(hex, rgb);
    }
    for (let i = 0; i < pos.count; i++)
      (vertices[i] ??= new Vector3())
        .fromBufferAttribute(pos, i)
        .applyMatrix4(camera);
    for (let t = 0; t < (idx?.length ?? pos.count); t += 3) {
      const i = idx ? idx[t] : t,
        j = idx ? idx[t + 1] : t + 1,
        k = idx ? idx[t + 2] : t + 2;
      normal
        .fromBufferAttribute(shape.attributes.normal, i)
        .transformDirection(matrix);
      const shade = 0.76 + 0.29 * Math.max(0, normal.dot(light));
      const color =
        0xff000000 |
        Math.min(255, (rgb >> 16) * shade) |
        (Math.min(255, ((rgb >> 8) & 255) * shade) << 8) |
        (Math.min(255, (rgb & 255) * shade) << 16);
      triangle(vertices[i], vertices[j], vertices[k], color, id);
    }
  }

  const world = new Matrix4();
  const frames = Object.fromEntries(
    [...new Set(parts.map((p) => p.group))].map((g) => [g, new Matrix4()]),
  ) as Record<Group, Matrix4>;
  function frame(
    m: Matrix4,
    p: { x: number; z: number; yaw: number; y?: number },
  ) {
    m.makeRotationY(p.yaw).setPosition(p.x, p.y ?? 0, p.z);
  }
  function vehicle(p: Pose, i: number, cab: string, time: number) {
    for (const group of [
      "truck",
      "lift",
      "forks",
      "palletA",
      "palletB",
    ] as const)
      frame(frames[group], p[group]);
    frames.door
      .makeScale(1, 1 - p.truck.door * 0.96, 1)
      .setPosition(0, 4.04, -6.07)
      .premultiply(frames.truck);
    frames.beacon.copy(frames.lift);
    frames.reverse.copy(frames.truck);
    const spin = p.truck.z / 0.63;
    frames.hubs
      .makeTranslation(0, 0.25 * Math.cos(spin), 0.25 * Math.sin(spin))
      .premultiply(frames.truck);
    for (const part of moving) {
      if (part.group === "reverse" && p.phase !== "Reversing") continue;
      let color = part.hex === "cab" ? cab : part.hex;
      if (part.group === "beacon" && time % 0.8 < 0.35) color = "#fff5b2";
      draw(
        part,
        world.multiplyMatrices(frames[part.group], part.matrix),
        i,
        color,
      );
    }
  }
  // Project paint onto the roof and bay signs. Check depth before drawing
  // so a hidden face never puts text on top of the truck in front of it.
  function signage(yaw: number) {
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    function surface(x: number, y: number, z: number) {
      const p = new Vector3(x, y, z).applyMatrix4(transform);
      const col = Math.round(p.x),
        row = Math.round(p.y);
      if (
        col < 0 ||
        col >= W ||
        row < 0 ||
        row >= H ||
        depth[row * W + col] > p.z + 2
      )
        return null;
      return p;
    }
    for (const [i, x] of halls.entries()) {
      const p = surface(x, 7.06, -17);
      if (!p) continue;
      ctx.save();
      const dir = cs >= 0 ? 1 : -1;
      ctx.transform(
        cs * scale * dir,
        -sn * tilt * scale * dir,
        sn * scale * dir,
        cs * tilt * scale * dir,
        p.x,
        p.y,
      );
      ctx.fillStyle = i === 1 ? "#ffffff" : "#214fae";
      ctx.textAlign = "center";
      ctx.font = "900 4.25px Arial";
      ctx.fillText(truckBrand.initials, 0, 0.65);
      ctx.font = "bold 1.05px Arial";
      ctx.fillText("BENGALURU  /  " + String.fromCharCode(65 + i), 0, 2.23);
      ctx.restore();
    }
    if (cs < 0.35 || scale < 13) return;
    for (const x of bays) {
      const p = surface(x, 5.8, -8.21);
      if (!p) continue;
      ctx.save();
      ctx.transform(cs * scale, -sn * tilt * scale, 0, up * scale, p.x, p.y);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.font = "bold .8px Arial";
      ctx.fillText(bayNumber(x), 0, 0.29);
      ctx.restore();
    }
  }
  function render(
    view: View,
    fast: boolean,
    fleet: Vehicle[],
    poses: Pose[],
    signals: ReturnType<typeof indicators>[],
    time: number,
  ) {
    setup(view, fast);
    ids.fill(-1);
    poses.forEach((p, i) => {
      const v = fleet[i];
      const signal = signals[i][0]?.kind;
      const cab =
        signal === "heat" || signal === "oil"
          ? paint[2]
          : signal === "battery"
            ? paint[1]
            : paint[v.level];
      vehicle(p, i, cab, time);
    });
    ctx.putImageData(image, 0, 0);
    if (!view.cutaway) signage(view.yaw);
    return poses.map(({ truck }, i) => {
      frame(frames.truck, truck);
      const onBody = (x: number, y: number, z: number) =>
        new Vector3(x, y, z).applyMatrix4(frames.truck).applyMatrix4(transform);
      const sn = Math.sin(view.yaw + truck.yaw),
        cs = Math.cos(view.yaw + truck.yaw);
      const side = sn > 0 ? -1 : 1;
      const p = onBody(side * 1.72, 2.55, -1.45);
      if (Math.abs(sn) >= 0.26 && visible(p, i)) {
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
        ctx.fillText(truckBrand.name, 0, 0, 6.65);
        ctx.font = "bold 0.49px monospace";
        ctx.fillStyle = "#445c88";
        ctx.fillText(fleet[i].id, 0, 0.68);
        ctx.restore();
      }

      // Anchor the monogram below the cab window, independently of the trailer.
      const door = onBody(side * 1.62, 1.53, 4.93);
      if (Math.abs(sn) >= 0.26 && visible(door, i)) {
        ctx.save();
        ctx.transform(
          Math.abs(sn) * scale,
          Math.sign(sn) * cs * tilt * scale,
          0,
          up * scale,
          door.x,
          door.y,
        );
        ctx.fillStyle = "#162e50";
        ctx.fillRect(-0.63, -0.39, 1.26, 0.78);
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.font = "bold 0.8px Arial";
        ctx.fillText(truckBrand.initials, 0, 0.28, 1.08);
        ctx.restore();
      }

      const roof = onBody(0, 4.12, 4.3);
      const front = onBody(0, 1.2, 6.3);
      const show =
        visible(roof, i) || visible(p, i) || visible(onBody(0, 4.2, 0), i);
      if (show)
        for (const signal of signals[i]) effect(signal.kind, roof, front, time);
      return { left: roof.x / ratio, top: roof.y / ratio, show };
    });
  }
  function visible(p: Vector3, id: number) {
    const x = Math.round(p.x),
      y = Math.round(p.y);
    return x >= 0 && x < W && y >= 0 && y < H && ids[y * W + x] === id;
  }
  function effect(kind: string, roof: Vector3, front: Vector3, time: number) {
    const r = scale;
    const pulse = 0.5 + 0.5 * Math.cos(time * 5);
    ctx.save();
    function oval(
      x: number,
      y: number,
      w: number,
      h: number,
      color: string,
      alpha: number,
    ) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === "heat") {
      oval(roof.x, roof.y, 1.85 * r, 0.8 * r, "#ff6838", 0.18 + pulse * 0.25);
      for (let j = 0; j < 13; j++) {
        const age = (time * 0.64 + j / 13) % 1;
        const x =
          roof.x + r * (Math.sin(j * 4.2 + age * 2) * 0.65 - age * 0.55);
        const size = r * (0.16 + age * 0.64);
        oval(
          x,
          roof.y - r * (age * 2.96 + 0.08),
          size,
          size * 1.15,
          j % 3 ? "#fffdf4" : "#909aa9",
          0.89 * (1 - age),
        );
      }
    }
    if (kind === "oil") {
      oval(front.x, front.y + 1.25 * r, 1.32 * r, 0.47 * r, "#142137", 0.86);
      for (let j = 0; j < 3; j++) {
        const age = (time * 1.35 + j / 3) % 1;
        oval(
          front.x + (j - 1) * r * 0.36,
          front.y + r * age * age * 1.26,
          r * 0.093,
          r * 0.167,
          "#142137",
          1,
        );
      }
    }
    if (kind === "battery") {
      oval(
        roof.x,
        roof.y - 0.27 * r,
        1.16 * r,
        1.16 * r,
        "#ffb21b",
        0.2 + pulse * 0.32,
      );
      ctx.translate(roof.x, roof.y - 0.25 * r);
      ctx.scale(r, r);
      ctx.fillStyle = "#ffdf49";
      ctx.strokeStyle = "#99500c";
      ctx.lineWidth = 0.09;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0.17, -1.08);
      ctx.lineTo(-0.57, 0.16);
      ctx.lineTo(-0.1, 0.16);
      ctx.lineTo(-0.2, 0.87);
      ctx.lineTo(0.62, -0.36);
      ctx.lineTo(0.12, -0.36);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    if (kind === "gps" || kind === "stale") {
      ctx.globalAlpha = 0.9 - pulse * 0.36;
      ctx.strokeStyle = "#35516f";
      ctx.lineWidth = 0.1 * r;
      ctx.setLineDash([r * 0.3, r * 0.18]);
      ctx.beginPath();
      ctx.ellipse(roof.x, roof.y, 1.28 * r, 0.68 * r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  return {
    render,
    pick: (x: number, y: number) =>
      ids?.[Math.floor(y * ratio) * W + Math.floor(x * ratio)] ?? -1,
  };
}
