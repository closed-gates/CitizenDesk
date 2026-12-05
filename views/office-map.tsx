"use client";
// VIEW: interactive Geoapify slippy-tile map with teardrop pin markers, labels, and route line overlay.
// Keyboard-accessible (zoom/pan buttons and focusable office marker pins).

import { useEffect, useMemo, useRef, useState } from "react";

export type MapPin = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

const TILE_SIZE = 256;
const DEFAULT_CENTER = { lat: 23.7776, lon: 90.3792 }; // Dhaka, Bangladesh
const DEFAULT_ZOOM = 13;

function clampLat(lat: number): number {
  return Math.max(-85.0511, Math.min(85.0511, lat));
}

function latLonToWorld(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * scale;
  const sinLat = Math.sin((clampLat(lat) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLon(x: number, y: number, zoom: number): { lat: number; lon: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

function PinIcon({ selected }: { selected: boolean }) {
  return (
    <svg
      width={selected ? 30 : 24}
      height={selected ? 38 : 30}
      viewBox="0 0 24 32"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-sm"
    >
      <path
        d="M12 1C6.48 1 2 5.48 2 11c0 7.25 10 19.5 10 19.5S22 18.25 22 11c0-5.52-4.48-10-10-10Z"
        className={selected ? "fill-primary stroke-white" : "fill-frame stroke-primary"}
        strokeWidth="2"
      />
      <circle cx="12" cy="11" r="4" className={selected ? "fill-white" : "fill-primary"} />
    </svg>
  );
}

export function OfficeMap({
  pins,
  selectedId,
  onSelect,
  onMapClick,
  origin,
  routePoints,
  geoapifyConfigured,
}: {
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMapClick?: (lat: number, lon: number) => void;
  origin: { lat: number; lon: number; label: string } | null;
  routePoints: [number, number][];
  geoapifyConfigured: boolean;
}) {
  const selectedPin = pins.find((p) => p.id === selectedId) ?? null;

  const [center, setCenter] = useState<{ lat: number; lon: number }>(() => {
    if (selectedPin) return { lat: selectedPin.lat, lon: selectedPin.lon };
    if (origin) return { lat: origin.lat, lon: origin.lon };
    if (pins.length > 0) return { lat: pins[0].lat, lon: pins[0].lon };
    return DEFAULT_CENTER;
  });
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [tileErrors, setTileErrors] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 800, height: 420 });
  const dragRef = useRef<{ startX: number; startY: number; worldX: number; worldY: number; moved: boolean } | null>(
    null,
  );
  const viewportRef = useRef<HTMLDivElement>(null);

  // Measure actual map viewport so pins and Geoapify route lines stay pixel-accurate at any screen width.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerWorld = latLonToWorld(center.lat, center.lon, zoom);
  const topLeftX = centerWorld.x - size.width / 2;
  const topLeftY = centerWorld.y - size.height / 2;

  const tiles = useMemo(() => {
    if (!geoapifyConfigured) return [];
    const maxTile = 1 << zoom;
    const startTileX = Math.floor(topLeftX / TILE_SIZE);
    const endTileX = Math.floor((topLeftX + size.width) / TILE_SIZE);
    const startTileY = Math.floor(topLeftY / TILE_SIZE);
    const endTileY = Math.floor((topLeftY + size.height) / TILE_SIZE);
    const list: { key: string; z: number; x: number; y: number; left: number; top: number }[] = [];
    for (let tx = startTileX; tx <= endTileX; tx++) {
      for (let ty = startTileY; ty <= endTileY; ty++) {
        if (ty < 0 || ty >= maxTile) continue;
        const wrappedX = ((tx % maxTile) + maxTile) % maxTile;
        list.push({
          key: `${zoom}-${tx}-${ty}`,
          z: zoom,
          x: wrappedX,
          y: ty,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
        });
      }
    }
    return list;
  }, [geoapifyConfigured, zoom, topLeftX, topLeftY, size.width, size.height]);

  function project(lat: number, lon: number) {
    const w = latLonToWorld(lat, lon, zoom);
    return { x: w.x - topLeftX, y: w.y - topLeftY };
  }

  function panBy(dx: number, dy: number) {
    setCenter(worldToLatLon(centerWorld.x + dx, centerWorld.y + dy, zoom));
  }

  function centerOnDestination() {
    if (selectedPin && origin) {
      setCenter({ lat: (selectedPin.lat + origin.lat) / 2, lon: (selectedPin.lon + origin.lon) / 2 });
    } else if (selectedPin) {
      setCenter({ lat: selectedPin.lat, lon: selectedPin.lon });
    } else if (origin) {
      setCenter({ lat: origin.lat, lon: origin.lon });
    } else if (pins.length > 0) {
      setCenter({ lat: pins[0].lat, lon: pins[0].lon });
    } else {
      setCenter(DEFAULT_CENTER);
    }
    setZoom(DEFAULT_ZOOM);
  }

  const routeSvgPoints = routePoints
    .map(([lat, lon]) => {
      const p = project(lat, lon);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-item px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-heading">Interactive office map</h2>
          <p className="text-xs text-secondary">
            {onMapClick
              ? "Click anywhere on the map to place the office pin, or drag to pan."
              : "Drag or scroll to explore. Click any pin to view that office."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Map controls">
          <button
            type="button"
            onClick={() => panBy(-90, 0)}
            className="btn btn-secondary btn-sm px-2.5"
            aria-label="Pan map west"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => panBy(0, -90)}
            className="btn btn-secondary btn-sm px-2.5"
            aria-label="Pan map north"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => panBy(0, 90)}
            className="btn btn-secondary btn-sm px-2.5"
            aria-label="Pan map south"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => panBy(90, 0)}
            className="btn btn-secondary btn-sm px-2.5"
            aria-label="Pan map east"
          >
            →
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(18, z + 1))}
            className="btn btn-secondary btn-sm px-2.5"
            aria-label="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(6, z - 1))}
            className="btn btn-secondary btn-sm px-2.5"
            aria-label="Zoom out"
          >
            −
          </button>
          <button type="button" onClick={centerOnDestination} className="btn btn-secondary btn-sm">
            Center
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`relative h-[420px] w-full select-none overflow-hidden bg-canvas ${
          onMapClick ? "cursor-crosshair" : "cursor-grab"
        }`}
        onWheel={(e) => {
          e.preventDefault();
          setZoom((z) => (e.deltaY < 0 ? Math.min(18, z + 1) : Math.max(6, z - 1)));
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            worldX: centerWorld.x,
            worldY: centerWorld.y,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = dragRef.current.startX - e.clientX;
          const dy = dragRef.current.startY - e.clientY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
          setCenter(worldToLatLon(dragRef.current.worldX + dx, dragRef.current.worldY + dy, zoom));
        }}
        onPointerUp={(e) => {
          const wasMoved = dragRef.current?.moved ?? true;
          dragRef.current = null;
          if (!wasMoved && onMapClick && viewportRef.current && !(e.target as HTMLElement).closest("button")) {
            const rect = viewportRef.current.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const clickY = e.clientY - rect.top;
            const viewTopLeftX = centerWorld.x - rect.width / 2;
            const viewTopLeftY = centerWorld.y - rect.height / 2;
            const coords = worldToLatLon(viewTopLeftX + clickX, viewTopLeftY + clickY, zoom);
            onMapClick(coords.lat, coords.lon);
          }
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
      >
        {/* Geoapify raster tiles */}
        {tiles.map((t) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={t.key}
            src={`/offices/api/tiles/${t.z}/${t.x}/${t.y}`}
            alt=""
            draggable={false}
            onError={() => setTileErrors((c) => c + 1)}
            style={{ left: t.left, top: t.top, width: TILE_SIZE, height: TILE_SIZE }}
            className="pointer-events-none absolute max-w-none"
          />
        ))}

        {/* Route polyline overlay */}
        {routePoints.length > 1 && (
          <svg
            viewBox={`0 0 ${size.width} ${size.height}`}
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            aria-hidden="true"
          >
            <polyline
              fill="none"
              stroke="white"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={routeSvgPoints}
            />
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-primary"
              points={routeSvgPoints}
            />
          </svg>
        )}

        {/* User origin pin */}
        {origin &&
          (() => {
            const pos = project(origin.lat, origin.lon);
            return (
              <div
                style={{ left: pos.x, top: pos.y }}
                className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
                title={`Your location: ${origin.label}`}
              >
                <span className="flex items-center gap-1 rounded-full border-2 border-white bg-heading px-2 py-0.5 text-[11px] font-bold text-white shadow-card">
                  You
                </span>
              </div>
            );
          })()}

        {/* Office pin markers */}
        {pins.map((pin) => {
          const pos = project(pin.lat, pin.lon);
          const selected = pin.id === selectedId;
          const showLabel = selected || pin.id === hoveredId;
          return (
            <button
              key={pin.id}
              type="button"
              onClick={() => {
                onSelect(pin.id);
                setCenter({ lat: pin.lat, lon: pin.lon });
              }}
              onMouseEnter={() => setHoveredId(pin.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === pin.id ? null : prev))}
              onFocus={() => setHoveredId(pin.id)}
              onBlur={() => setHoveredId((prev) => (prev === pin.id ? null : prev))}
              aria-label={`Select office ${pin.name}`}
              aria-pressed={selected}
              style={{ left: pos.x, top: pos.y }}
              className={`group absolute -translate-x-1/2 -translate-y-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                selected ? "z-30" : "z-20"
              }`}
            >
              {showLabel && (
                <span
                  className={`pointer-events-none mb-1 block max-w-[220px] truncate rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-card ${
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-line bg-frame text-heading"
                  }`}
                >
                  {pin.name}
                </span>
              )}
              <span className="flex justify-center">
                <PinIcon selected={selected} />
              </span>
            </button>
          );
        })}

        {(!geoapifyConfigured || tileErrors > 3) && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 rounded-xl border border-line bg-frame/95 px-3 py-2 text-xs text-secondary">
            {!geoapifyConfigured
              ? "Map tiles are unavailable until GEOAPIFY_API_KEY is configured."
              : "Some map tiles could not be loaded right now."}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-item px-4 py-2 text-xs text-secondary">
        <span>
          {selectedPin
            ? `Selected: ${selectedPin.name}`
            : pins.length === 0
              ? "No verified office coordinates to plot yet."
              : `${pins.length} ${pins.length === 1 ? "office" : "offices"} on map`}
        </span>
        <span>Map tiles &amp; routing: Powered by Geoapify · © OpenStreetMap contributors</span>
      </div>
    </div>
  );
}
