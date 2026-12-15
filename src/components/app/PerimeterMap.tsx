"use client";

import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { hasPerimeter, type LatLng } from "@/lib/geo";
import { Icon } from "../Icons";
import { btnLight, field } from "./ui";

/** Centre of Australia, zoomed out, until there is something better to show. */
const START = { lat: -28, lng: 134, zoom: 4 };

/**
 * A map for drawing a site boundary: tap to add a corner, drag a corner to move it.
 * Without `onChange` it only shows the boundary. Tiles and address search come from OpenStreetMap.
 */
export function PerimeterMap({ value, onChange, address }: { value: LatLng[]; onChange?: (v: LatLng[]) => void; address?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const [L, setL] = useState<typeof import("leaflet") | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState(address ?? "");
  // the map's click handler is set up once, so it reads the latest props from here
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  }, [value, onChange]);

  // Leaflet touches the window as it loads, so it is only brought in on the device
  useEffect(() => {
    let gone = false;
    void import("leaflet").then((m) => {
      if (!gone) setL(() => m);
    });
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (!L || !el.current) return;
    const m = L.map(el.current, { zoomControl: true, scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    const start = latest.current.value;
    if (start.length) m.fitBounds(start.map((p) => [p.lat, p.lng] as [number, number]), { maxZoom: 18, padding: [30, 30] });
    else m.setView([START.lat, START.lng], START.zoom);
    m.on("click", (e) => {
      const { value: v, onChange: change } = latest.current;
      change?.([...v, { lat: e.latlng.lat, lng: e.latlng.lng }]);
    });
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // the map is often inside a sheet or a tab that is still being sized
    const watch = new ResizeObserver(() => m.invalidateSize());
    watch.observe(el.current);
    return () => {
      watch.disconnect();
      m.remove();
      map.current = null;
      layer.current = null;
    };
  }, [L]);

  useEffect(() => {
    const g = layer.current;
    if (!L || !g) return;
    g.clearLayers();
    const points = value.map((p) => [p.lat, p.lng] as [number, number]);
    const style = { color: "#e5612a", weight: 3, fillColor: "#ff804a", fillOpacity: 0.2, interactive: false };
    if (hasPerimeter(value)) L.polygon(points, style).addTo(g);
    else if (points.length === 2) L.polyline(points, style).addTo(g);
    if (!onChange) return;
    value.forEach((p, i) => {
      const dot = L.marker([p.lat, p.lng], {
        draggable: true,
        title: `Corner ${i + 1}`,
        icon: L.divIcon({
          className: "",
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: '<span style="display:block;width:18px;height:18px;margin:5px;border-radius:9999px;background:#fff;border:4px solid #e5612a;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>',
        }),
      }).addTo(g);
      dot.on("dragend", () => {
        const at = dot.getLatLng();
        const { value: v, onChange: change } = latest.current;
        change?.(v.map((q, k) => (k === i ? { lat: at.lat, lng: at.lng } : q)));
      });
    });
  }, [L, value, onChange]);

  async function findAddress() {
    const q = query.trim() || address?.trim();
    if (!q) return setMessage("Type the site address first.");
    setBusy("Searching");
    setMessage("");
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=au&q=${encodeURIComponent(q)}`);
      const hit = ((await res.json()) as { lat: string; lon: string }[])[0];
      if (hit) map.current?.setView([Number(hit.lat), Number(hit.lon)], 18);
      else setMessage("That address was not found. Try the street and suburb, or move the map yourself.");
    } catch {
      setMessage("Address search is not reachable. Check the connection, or move the map yourself.");
    }
    setBusy("");
  }

  function goToMe() {
    if (!navigator.geolocation) return setMessage("This device cannot share its location.");
    setBusy("Finding you");
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        map.current?.setView([p.coords.latitude, p.coords.longitude], 18);
        setBusy("");
      },
      () => {
        setMessage("Location is off for WHSCOMPLY. Allow it in your settings, or search the address.");
        setBusy("");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const small = `${btnLight} !px-3 !py-2 text-xs`;

  return (
    <div className="space-y-2">
      {onChange && (
        <>
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void findAddress();
                }
              }}
              placeholder={address || "Street address and suburb"}
              aria-label="Find the site on the map"
              className={`${field} min-w-0 flex-1`}
            />
            <button type="button" onClick={() => void findAddress()} className={small}>
              <Icon name="search" className="h-4 w-4" /> Find
            </button>
          </div>
          <button type="button" onClick={goToMe} className={small}>
            Use where I am now
          </button>
        </>
      )}

      {/* isolate keeps the map's own layers underneath the app's menus and pop-ups */}
      <div ref={el} className="isolate h-72 w-full overflow-hidden rounded-2xl border border-line bg-tint sm:h-96" role="application" aria-label="Map of the site boundary" />

      {onChange && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-soft" role="status">
            {busy ||
              (value.length < 3
                ? `Tap each corner of the site. ${3 - value.length} more to make a boundary.`
                : `Boundary set with ${value.length} corners. Drag a corner to move it.`)}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => onChange(value.slice(0, -1))} disabled={!value.length} className={`${small} disabled:opacity-40`}>
              Undo
            </button>
            <button type="button" onClick={() => onChange([])} disabled={!value.length} className={`${small} disabled:opacity-40`}>
              Clear
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="alert" className="text-xs font-semibold">
          {message}
        </p>
      )}
    </div>
  );
}
