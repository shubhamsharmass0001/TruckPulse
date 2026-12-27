import { useRef, useState, useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Vehicle, colors, clock } from "./domain";
import { LocateFixed, MapPin } from "lucide-react";
export function FleetMap({
  vehicles,
  selected,
  open,
}: {
  vehicles: Vehicle[];
  selected: string;
  open: (s: string) => void;
}) {
  const div = useRef<HTMLDivElement>(null),
    map = useRef<L.Map>(),
    markers = useRef(new Map<string, L.Marker>()),
    fit = useRef(false);
  const [offline, set] = useState(false);
  function center() {
    const pts = vehicles.flatMap((v) =>
      v.gps ? [L.latLng(v.gps.lat, v.gps.lng)] : [],
    );
    if (pts.length) {
      map.current?.fitBounds(L.latLngBounds(pts), {
        // The depot can replace this view while Leaflet is fitting its pins.
        animate: false,
        padding: [32, 32],
        maxZoom: 13,
      });
      fit.current = true;
    }
  }
  useEffect(() => {
    const m = (map.current = L.map(div.current!, {
      zoomControl: false,
      zoomSnap: 0.25,
      attributionControl: false,
    }).setView([12.97, 77.6], 11));
    L.control.zoom({ position: "bottomright" }).addTo(m);
    L.control.attribution({ prefix: false, position: "bottomleft" }).addTo(m);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      },
    ).addTo(m);
    let loaded = false,
      errors = 0;
    function fallback() {
      if (!m.hasLayer(tiles)) return;
      m.removeLayer(tiles);
      set(true);
      const hub: L.LatLngTuple = [12.974, 77.598];
      L.circle(hub, {
        radius: 8600,
        color: "#b3c6c4",
        fill: false,
        weight: 6,
      }).addTo(m);
      vehicles.forEach((v) => {
        if (v.gps) {
          const p: L.LatLngTuple = [v.gps.lat, v.gps.lng];
          L.polyline([hub, p], { color: "#aec6c2", weight: 3 }).addTo(m);
          L.marker(p, {
            interactive: false,
            icon: L.divIcon({
              className: "place",
              html: v.route,
              iconAnchor: [50, -16],
              iconSize: [100, 18],
            }),
          }).addTo(m);
        }
      });
    }
    tiles
      .on("tileload", () => (loaded = true))
      .on("tileerror", () => {
        if (++errors >= 4 && !loaded) fallback();
      });
    const timer = setTimeout(() => {
      if (!loaded) fallback();
    }, 7000);
    const obs = new ResizeObserver(() => m.invalidateSize());
    obs.observe(div.current!);
    return () => {
      clearTimeout(timer);
      obs.disconnect();
      m.remove();
      markers.current.clear();
      fit.current = false;
    };
  }, []);
  useEffect(() => {
    const pins = markers.current;
    for (const [id, pin] of pins)
      if (!vehicles.some((v) => v.id === id && v.gps)) {
        pin.remove();
        pins.delete(id);
      }
    vehicles.forEach((v) => {
      if (!v.gps) return;
      const { lat, lng, speed, ts } = v.gps;
      const level = v.lost ? 3 : v.level;
      let pin = pins.get(v.id);
      if (!pin) {
        pin = L.marker([lat, lng], {
          title: v.id,
          alt: v.id,
          icon: L.divIcon(),
        })
          .addTo(map.current!)
          .on("click", () => open(v.id))
          .bindTooltip("");
        pins.set(v.id, pin);
      }
      const prior = pin.getLatLng();
      if (prior.lat !== lat || prior.lng !== lng) {
        const heading = Math.atan2(
          (lng - prior.lng) * Math.cos((lat * Math.PI) / 180),
          lat - prior.lat,
        );
        pin.getElement()!.style.setProperty("--bearing", heading + "rad");
      }
      pin
        .setLatLng([lat, lng])
        .setTooltipContent(
          v.id +
            " · " +
            (v.lost ? "Last fix" : speed.toFixed(1) + " km/h") +
            " · " +
            clock(ts),
        );
      const el = pin.getElement()!;
      el.className =
        "leaflet-marker-icon leaflet-zoom-animated leaflet-interactive pin " +
        (selected === v.id ? "chosen" : "");
      el.style.setProperty("--color", colors[level]);
      el.setAttribute("aria-label", v.id);
      if (!el.firstChild)
        el.innerHTML =
          '<svg viewBox="0 0 24 24"><path fill="white" d="M12 2 21 21 12 17 3 21Z"/></svg>';
    });
    if (!fit.current) center();
  }, [vehicles, selected]);
  return (
    <section className="panel map">
      <h2>
        <MapPin />
        Fleet map
        <small className="ml-auto">
          {offline ? "Offline schematic" : "Bengaluru, IN"}
        </small>
        <button title="Fit fleet" aria-label="Fit fleet" onClick={center}>
          <LocateFixed />
        </button>
      </h2>
      <div ref={div} className="canvas" />
      <footer>
        {["Healthy", "Warning", "Critical", "Stale GPS"].map((l, i) => (
          <span key={l}>
            <i style={{ background: colors[i] }} />
            {l}
          </span>
        ))}
      </footer>
    </section>
  );
}
