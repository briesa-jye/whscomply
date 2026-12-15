"use client";

import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap, TileLayer } from "leaflet";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fmtDistance, hasPerimeter, type LatLng } from "@/lib/geo";
import { inNsw, insertCorner, locate, metresFromBoundary, propertyBoundary, type Located } from "@/lib/geocode";
import { Icon } from "../Icons";
import { btnDark, btnLight, field } from "./ui";

/** Centre of Australia, zoomed out, until there is something better to show. */
const START = { lat: -28, lng: 134, zoom: 4 };
/** Close enough to see a single house block. */
const BLOCK_ZOOM = 19;

const NSW_PHOTOS = "https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/tile/{z}/{y}/{x}";

const dot = (size: number, border: number) =>
  `<span style="display:block;width:${size}px;height:${size}px;margin:${(36 - size) / 2}px;border-radius:9999px;background:#fff;border:${border}px solid #e5612a;box-shadow:0 1px 4px rgba(0,0,0,.5);box-sizing:border-box"></span>`;

type Editing = { onTap: (p: LatLng) => void; onMove: (i: number, p: LatLng) => void; onInsert: (i: number, p: LatLng) => void; onRemove: (i: number) => void };

/**
 * The map itself. Without `edit` it is a still picture, so a finger on it scrolls the page instead of moving the map.
 */
function Canvas({
  points,
  edit,
  target,
  onReady,
  className,
}: {
  points: LatLng[];
  edit?: Editing;
  /** The project's address once found: a pin, and where the map goes when there is no boundary yet. */
  target: Located | null;
  onReady?: (m: LeafletMap) => void;
  className: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const tiles = useRef<TileLayer | null>(null);
  const [L, setL] = useState<typeof import("leaflet") | null>(null);
  const [ready, setReady] = useState(false);
  const [photo, setPhoto] = useState(true);
  const [nsw, setNsw] = useState(false);
  const editing = !!edit;
  // map handlers are set up once, so they read the latest callbacks from here
  const latest = useRef(edit);
  useEffect(() => {
    latest.current = edit;
  }, [edit]);
  const first = useRef({ points, target, onReady });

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
    const m = L.map(el.current, {
      zoomControl: false,
      maxZoom: 21,
      dragging: editing,
      touchZoom: editing,
      doubleClickZoom: false,
      scrollWheelZoom: editing,
      boxZoom: false,
      keyboard: editing,
    });
    const { points: start, target: at, onReady: done } = first.current;
    if (start.length) m.fitBounds(start.map((p) => [p.lat, p.lng] as [number, number]), { maxZoom: BLOCK_ZOOM, padding: [40, 40] });
    else if (at) m.setView([at.at.lat, at.at.lng], at.exact ? BLOCK_ZOOM : 17);
    else m.setView([START.lat, START.lng], START.zoom);
    const look = () => setNsw(m.getZoom() >= 12 && inNsw(m.getCenter()));
    m.on("moveend", look);
    look();
    m.on("click", (e) => latest.current?.onTap({ lat: e.latlng.lat, lng: e.latlng.lng }));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    setReady(true);
    done?.(m);
    // the map is often inside a sheet or a tab that is still being sized
    const watch = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    watch.observe(el.current);
    return () => {
      watch.disconnect();
      m.remove();
      map.current = null;
      layer.current = null;
      tiles.current = null;
      setReady(false);
    };
  }, [L, editing]);

  // aerial photo where NSW has one, the street map everywhere else
  const showPhoto = photo && nsw;
  useEffect(() => {
    const m = map.current;
    if (!L || !m || !ready) return;
    const next = showPhoto
      ? L.tileLayer(NSW_PHOTOS, { maxZoom: 21, maxNativeZoom: 20, attribution: "Imagery &copy; State of New South Wales" })
      : L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 21,
          maxNativeZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        });
    next.addTo(m);
    tiles.current?.remove();
    tiles.current = next;
  }, [L, ready, showPhoto]);

  // a changed address moves the map, unless a boundary is already there to look at
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !target || first.current.target === target) return;
    first.current.target = target;
    if (!hasPerimeter(points)) m.setView([target.at.lat, target.at.lng], target.exact ? BLOCK_ZOOM : 17);
  }, [ready, target, points]);

  useEffect(() => {
    const g = layer.current;
    if (!L || !g || !ready) return;
    g.clearLayers();
    const ll = points.map((p) => [p.lat, p.lng] as [number, number]);
    const style = { color: "#ff6a2b", weight: 3, fillColor: "#ff804a", fillOpacity: 0.25, interactive: false };
    if (points.length >= 3) L.polygon(ll, style).addTo(g);
    else if (points.length === 2) L.polyline(ll, style).addTo(g);

    const marker = (p: LatLng, html: string, title: string, draggable: boolean) =>
      L.marker([p.lat, p.lng], { draggable, title, keyboard: editing, interactive: editing, icon: L.divIcon({ className: "", iconSize: [36, 36], iconAnchor: [18, 18], html }) }).addTo(g);

    if (target && points.length < 3) {
      L.marker([target.at.lat, target.at.lng], {
        interactive: false,
        icon: L.divIcon({
          className: "",
          iconSize: [30, 40],
          iconAnchor: [15, 40],
          html: '<svg width="30" height="40" viewBox="0 0 30 40"><path d="M15 0C7 0 1 6 1 14c0 10 14 26 14 26s14-16 14-26C29 6 23 0 15 0Z" fill="#1d2230" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14" r="5" fill="#ff804a"/></svg>',
        }),
      }).addTo(g);
    }
    if (!editing) return;

    points.forEach((p, i) => {
      const corner = marker(p, dot(22, 5), `Corner ${i + 1}. Drag to move, tap to remove.`, true);
      corner.on("click", () => latest.current?.onRemove(i));
      corner.on("dragend", () => {
        const at = corner.getLatLng();
        latest.current?.onMove(i, { lat: at.lat, lng: at.lng });
      });
    });
    // a smaller handle halfway along each side: drag it to make a new corner there
    if (hasPerimeter(points)) {
      points.forEach((a, i) => {
        const b = points[(i + 1) % points.length];
        const mid = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
        const half = marker(mid, dot(13, 2), "Drag to add a corner", true);
        half.on("click", () => latest.current?.onInsert(i + 1, mid));
        half.on("dragend", () => {
          const at = half.getLatLng();
          latest.current?.onInsert(i + 1, { lat: at.lat, lng: at.lng });
        });
      });
    }
  }, [L, ready, points, target, editing]);

  return (
    <div className={`relative ${className}`}>
      {/* isolate keeps the map's own layers underneath the app's menus and pop-ups */}
      <div ref={el} className="isolate h-full w-full bg-tint" role="application" aria-label="Map of the site boundary" />
      {nsw && editing && (
        <button
          type="button"
          onClick={() => setPhoto(!photo)}
          className="absolute right-3 top-3 z-10 flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold shadow-lg"
        >
          <Icon name={photo ? "building" : "image"} className="h-4 w-4" /> {photo ? "Street map" : "Aerial photo"}
        </button>
      )}
    </div>
  );
}

/** The full-screen drawing board. Nothing is saved until Done. */
function Editor({
  start,
  target,
  address,
  onDone,
  onCancel,
}: {
  start: LatLng[];
  target: Located | null;
  address: string;
  onDone: (v: LatLng[]) => void;
  onCancel: () => void;
}) {
  const [history, setHistory] = useState<LatLng[][]>([start]);
  const points = history[history.length - 1];
  const change = (next: LatLng[]) => setHistory((h) => [...h.slice(-50), next]);
  const map = useRef<LeafletMap | null>(null);
  const [query, setQuery] = useState(address);
  const [pin, setPin] = useState(target);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const go = (p: LatLng, zoom = BLOCK_ZOOM) => map.current?.setView([p.lat, p.lng], zoom);

  async function find() {
    if (!query.trim()) return setMessage("Type the street address and suburb.");
    setBusy("Searching…");
    setMessage("");
    try {
      const hit = await locate(query);
      if (hit) {
        setPin(hit);
        go(hit.at, hit.exact ? BLOCK_ZOOM : 17);
        if (!hit.exact) setMessage("Found the street, not the house. Move the map to the site.");
      } else setMessage("That address was not found. Try the street and suburb, or move the map yourself.");
    } catch {
      setMessage("Address search is not reachable. Check the connection, or move the map yourself.");
    }
    setBusy("");
  }

  function goToMe() {
    if (!navigator.geolocation) return setMessage("This device cannot share its location.");
    setBusy("Finding you…");
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        go({ lat: p.coords.latitude, lng: p.coords.longitude });
        setBusy("");
      },
      () => {
        setMessage("Location is off for WHSCOMPLY. Allow it in your settings, or search the address.");
        setBusy("");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function takeProperty() {
    const at = pin?.exact ? pin.at : map.current?.getCenter();
    if (!at) return;
    setBusy("Getting the property boundary…");
    setMessage("");
    try {
      const ring = await propertyBoundary({ lat: at.lat, lng: at.lng });
      if (ring) {
        change(ring);
        map.current?.fitBounds(ring.map((p) => [p.lat, p.lng] as [number, number]), { maxZoom: BLOCK_ZOOM, padding: [40, 40] });
      } else setMessage("No property boundary here. Tap the corners yourself.");
    } catch {
      setMessage("The property map is not reachable. Tap the corners yourself.");
    }
    setBusy("");
  }

  const canUseProperty = !!pin && inNsw(pin.at);
  const help =
    points.length === 0
      ? "Tap each corner of the site on the map."
      : points.length < 3
        ? `Keep tapping corners, ${3 - points.length} more to go.`
        : "Drag a dot to move it. Tap a big dot to remove it.";
  const chip = "flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold disabled:opacity-40";

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Draw the site boundary" className="fixed inset-0 z-[70] flex flex-col bg-surface text-ink">
      <div className="border-b border-line px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onCancel} className="min-h-11 px-2 text-base font-semibold text-ink-soft">
            Cancel
          </button>
          <h2 className="font-display text-base font-extrabold">Site boundary</h2>
          <button
            type="button"
            onClick={() => onDone(points)}
            disabled={points.length > 0 && points.length < 3}
            className="min-h-11 px-2 text-base font-extrabold disabled:opacity-40"
          >
            Done
          </button>
        </div>
        <div className="mx-auto mt-1 flex max-w-2xl gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void find();
              }
            }}
            enterKeyHint="search"
            placeholder="Street address and suburb"
            aria-label="Find the site on the map"
            className={`${field} min-w-0 flex-1`}
          />
          <button type="button" onClick={() => void find()} aria-label="Find" className={`${btnLight} shrink-0`}>
            <Icon name="search" className="h-4 w-4" />
          </button>
          <button type="button" onClick={goToMe} aria-label="Go to where I am now" title="Go to where I am now" className={`${btnLight} shrink-0`}>
            <Icon name="pin" className="h-4 w-4" />
          </button>
        </div>
      </div>

      <Canvas
        points={points}
        target={pin}
        onReady={(m) => (map.current = m)}
        className="min-h-0 flex-1"
        edit={{
          onTap: (p) => change(insertCorner(points, p)),
          onMove: (i, p) => change(points.map((q, k) => (k === i ? p : q))),
          onInsert: (i, p) => change([...points.slice(0, i), p, ...points.slice(i)]),
          onRemove: (i) => change(points.filter((_, k) => k !== i)),
        }}
      />

      <div className="space-y-2 border-t border-line px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <p className="text-center text-sm font-semibold" role="status">
          {busy || message || help}
        </p>
        <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2">
          {canUseProperty && !hasPerimeter(points) && (
            <button type="button" onClick={() => void takeProperty()} className={`${btnDark} w-full justify-center`}>
              Use the property boundary
            </button>
          )}
          <button type="button" onClick={() => setHistory((h) => h.slice(0, -1))} disabled={history.length < 2} className={`${chip} flex-1`}>
            Undo
          </button>
          <button type="button" onClick={() => change([])} disabled={!points.length} className={`${chip} flex-1`}>
            Start again
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * A site boundary on a map. The map follows the address by itself. With `onChange`, tapping it opens a full-screen
 * editor; without, it only shows the boundary.
 */
export function PerimeterMap({ value, onChange, address = "" }: { value: LatLng[]; onChange?: (v: LatLng[]) => void; address?: string }) {
  const [target, setTarget] = useState<Located | null>(null);
  const [status, setStatus] = useState<"" | "searching" | "missing" | "offline">("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  // wait for a pause in typing, and only search for something that looks like an address
  useEffect(() => {
    const q = address.trim();
    let gone = false;
    const timer = setTimeout(async () => {
      if (!/\d/.test(q) || q.split(/\s+/).length < 3) {
        setTarget(null);
        setStatus("");
        return;
      }
      setStatus("searching");
      try {
        const hit = await locate(q);
        if (gone) return;
        setTarget(hit);
        setStatus(hit ? "" : "missing");
      } catch {
        if (!gone) setStatus("offline");
      }
    }, 700);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [address]);

  const drawn = hasPerimeter(value);
  const away = drawn && target ? metresFromBoundary(target.at, value) : 0;

  const takeProperty = useCallback(async () => {
    if (!target || !onChange) return;
    setBusy(true);
    setProblem("");
    try {
      const ring = await propertyBoundary(target.at);
      if (ring) onChange(ring);
      else setProblem("No property boundary was found here. Draw it instead.");
    } catch {
      setProblem("The property map is not reachable. Draw the boundary instead.");
    }
    setBusy(false);
  }, [target, onChange]);

  const line = !onChange
    ? ""
    : status === "searching"
      ? "Finding the address…"
      : status === "missing"
        ? "Address not found. Open the map and move to the site."
        : status === "offline"
          ? "Address search is not reachable. Check the connection."
          : away > 300
            ? `The boundary is ${fmtDistance(away)} from this address. Redraw it if the site has moved.`
            : drawn
              ? "Boundary set. People inside it can check in."
              : target
                ? target.exact
                  ? "Showing the site address."
                  : "Showing the street. Open the map to move to the block."
                : "Enter the site address and the map goes there.";

  // the preview is remounted when the boundary changes, so it frames the new shape
  const shape = value.map((p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join(";");

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl border border-line">
        <Canvas key={shape} points={value} target={target} className="h-64 w-full sm:h-80" />
        {onChange && (
          <button type="button" onClick={() => setEditing(true)} aria-label={drawn ? "Edit the site boundary" : "Draw the site boundary"} className="absolute inset-0 z-10 flex items-end justify-center pb-8">
            <span className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-bg shadow-lg">
              <Icon name="pencil" className="h-4 w-4" /> {drawn ? "Edit boundary" : "Draw boundary"}
            </span>
          </button>
        )}
      </div>

      {onChange && (
        <>
          <p className="text-xs text-ink-soft" role="status">
            {problem || line}
          </p>
          {!drawn && target?.exact && inNsw(target.at) && (
            <button type="button" onClick={() => void takeProperty()} disabled={busy} className={`${btnLight} w-full justify-center disabled:opacity-50`}>
              {busy ? "Getting the boundary…" : "Use the property boundary"}
            </button>
          )}
        </>
      )}

      {editing && onChange && (
        <Editor
          start={value}
          target={target}
          address={address}
          onCancel={() => setEditing(false)}
          onDone={(v) => {
            onChange(v);
            setProblem("");
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
