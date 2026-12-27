import type { Vehicle } from "./domain";

// Each lane has exclusive use of its forklift, two staging pads and a
// pull-through lane. A stopped truck never blocks a neighbour's return.
export const bays = [-4, 12, -28, 28, -36, 4, 36, -44, -12, 44, -52, 52];
export const offsets = [4.6, 33, 16, 7, 30, 15, 27, 10, 21.7, 1, 25, 19];
export const cycle = 36;
const angle = Math.PI - 0.34;
const pivot = -11.9;
const forkReach = 2.5;
const approach = 2.35;
const deck = 1.19;
const ground = 0.08;
const carried = deck + 0.24;
const dock = -7.72;

function ease(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

function reach(x: number, z: number, yaw: number, distance: number) {
  return {
    x: x + Math.sin(yaw) * distance,
    z: z + Math.cos(yaw) * distance,
    yaw,
  };
}

export function pad(x: number, side: number) {
  return reach(x, pivot, side * angle, forkReach + approach);
}

export function pose(x: number, seconds: number) {
  const t = seconds % cycle;
  const even = Math.floor(seconds / cycle) % 2 === 0;
  const side = even ? 1 : -1;
  const stage = (a: number, b: number) => ease(t, a, b);
  const phase =
    t < 1
      ? "Docked"
      : t < 10.4
        ? "Unloading"
        : t < 20.4
          ? "Loading"
          : t < 21.5
            ? "Securing"
            : t < 27.5
              ? "Departing"
              : t < 28.5
                ? "Staging"
                : t < 35.8
                  ? "Reversing"
                  : "Docked";
  // A gentle S-bend lines up each truck with its staging slot. The
  // derivative keeps the cab tangent to the lane in both directions.
  const z = 31 * (stage(21.5, 27.5) - stage(28.5, 35.8));
  const u = Math.max(0, Math.min(1, (z - 6) / 19));
  const truck = {
    x: x + 4 * ease(z, 6, 25),
    z,
    yaw: Math.atan((24 * u * (1 - u)) / 19),
    door: stage(0, 1) - stage(20.4, 21.5),
  };
  const forward =
    stage(1, 3) - stage(3.6, 5.5) + stage(16.4, 18.2) - stage(18.8, 20.4);
  const turn =
    stage(5.5, 7.5) * angle +
    stage(10.4, 11.5) * 2 * (Math.PI - angle) +
    stage(14.6, 16.4) * angle;
  const distance =
    (dock - pivot) * forward +
    approach *
      (stage(7.5, 8.6) -
        stage(9.3, 10.4) +
        stage(11.5, 12.6) -
        stage(13.4, 14.6));
  const lift = reach(x, pivot, side * turn, distance);
  // Heights are the underside of the pallet. Fork tines slide through
  // the open slots before raising it from either support surface.
  const height =
    ground +
    (deck - ground) * (stage(0, 1.4) - stage(19.8, 21.3)) +
    (carried - deck) * (stage(3, 3.6) - stage(18.2, 18.8)) -
    (carried - ground) * (stage(7.5, 9.3) - stage(12.6, 14.6));
  const forks = { ...lift, y: height };
  const load = { ...reach(lift.x, lift.z, lift.yaw, forkReach), y: height };
  const trailer = {
    ...reach(truck.x, z, truck.yaw, dock + forkReach),
    y: deck,
  };
  const inbound =
    t < 3 ? trailer : t < 9.3 ? load : { ...pad(x, side), y: ground };
  const outbound =
    t < 12.6 ? { ...pad(x, -side), y: ground } : t < 18.8 ? load : trailer;
  return {
    phase,
    truck,
    lift,
    forks,
    palletA: even ? inbound : outbound,
    palletB: even ? outbound : inbound,
  };
}
export type Pose = ReturnType<typeof pose>;

export function indicators(v: Vehicle) {
  const signs: {
    kind: string;
    text: string;
    color: string;
    pending?: boolean;
  }[] = [];
  const reading = v.engine;
  // Mirror the immediate trigger bounds in Rule.java. Only the server
  // confirms incidents, and a recovered reading can precede clearance.
  if (v.stale || !reading) {
    signs.push({
      kind: "stale",
      text: v.frozen ? "Coolant frozen" : "Sensors stale",
      color: "#526681",
    });
  } else {
    const sensor = (
      bad: boolean,
      fault: string,
      kind: string,
      value: string,
      color: string,
    ) => {
      const active = v.active.some((t) => t.fault === fault);
      if (bad || active)
        signs.push({
          kind: bad ? kind : "recovering",
          pending: bad && !active,
          text: fault + " · " + (bad ? value : "checking recovery"),
          color,
        });
    };
    sensor(
      reading.coolant >= 105,
      "Overheating",
      "heat",
      reading.coolant + " °C",
      "#cb352f",
    );
    sensor(
      reading.oil <= 1.5,
      "Oil pressure",
      "oil",
      reading.oil + " bar",
      "#b83b25",
    );
    sensor(
      reading.battery <= 23,
      "Battery",
      "battery",
      reading.battery + " V",
      "#aa5a09",
    );
  }
  if (v.lost) signs.push({ kind: "gps", text: "GPS loss", color: "#435879" });
  return signs;
}

export function hold(v: Vehicle) {
  if (v.paused) return "Simulator paused";
  if (v.stale) return "Sensors stale";
  if (v.level === 2) return "Safety stop";
  return "";
}
