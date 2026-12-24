import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Maximize2, Navigation } from 'lucide-react';

export interface MapMarker {
  id: string;
  type: 'restaurant' | 'rider' | 'customer';
  entityId?: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  status?: string;
  isSimulated?: boolean;
}

export interface MapRoute {
  points: Array<[number, number]>;
  color?: string;
}

interface LiveOpsMapProps {
  markers: MapMarker[];
  routes?: MapRoute[];
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
  enableOsrmRouting?: boolean;
  selectedMarkerId?: string | null;
  onSelectMarker?: (marker: MapMarker) => void;
}

const TILE_PROVIDERS = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors'
  },
  dark: {
    label: 'Dark Map',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© OpenStreetMap © CARTO'
  }
} as const;

const MARKER_SVG: Record<MapMarker['type'], string> = {
  restaurant: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
  rider: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg>`,
  customer: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`
};

export const LiveOpsMap: React.FC<LiveOpsMapProps> = ({
  markers,
  routes = [],
  heightClass = 'h-[380px]',
  center = [17.424, 78.425],
  zoom = 13,
  enableOsrmRouting = false,
  selectedMarkerId = null,
  onSelectMarker
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const hasFittedBoundsRef = useRef(false);

  const [tileMode, setTileMode] = useState<'osm' | 'dark'>('osm');
  const [tilesLoading, setTilesLoading] = useState(true);
  const [tileError, setTileError] = useState(false);
  const [osrmPaths, setOsrmPaths] = useState<Array<{ points: Array<[number, number]>; color?: string; isRoad: boolean }>>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: true
    });

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      hasFittedBoundsRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    setTilesLoading(true);
    setTileError(false);

    const cfg = TILE_PROVIDERS[tileMode];
    const layer = L.tileLayer(cfg.url, {
      maxZoom: 19,
      attribution: cfg.attribution
    });

    layer.on('load', () => setTilesLoading(false));
    layer.on('tileerror', () => {
      setTilesLoading(false);
      setTileError(true);
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [tileMode]);

  const routeKey = JSON.stringify(routes);
  useEffect(() => {
    let cancelled = false;

    const resolveRoutes = async () => {
      if (!enableOsrmRouting || routes.length === 0) {
        setOsrmPaths(routes.map((r) => ({ ...r, isRoad: false })));
        return;
      }

      const resolved: Array<{ points: Array<[number, number]>; color?: string; isRoad: boolean }> = [];
      for (const route of routes) {
        if (route.points.length < 2) continue;
        const coordString = route.points.map(([lat, lng]) => `${lng},${lat}`).join(';');
        try {
          const resp = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`
          );
          if (resp.ok) {
            const json = (await resp.json()) as {
              routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
            };
            const coords = json.routes?.[0]?.geometry?.coordinates;
            if (coords && coords.length >= 2) {
              resolved.push({
                points: coords.map(([lng, lat]) => [lat, lng]),
                color: route.color,
                isRoad: true
              });
              continue;
            }
          }
        } catch {
          // Fall back to direct polyline if OSRM is unreachable
        }
        resolved.push({ points: route.points, color: route.color, isRoad: false });
      }

      if (!cancelled) {
        setOsrmPaths(resolved);
      }
    };

    void resolveRoutes();
    return () => {
      cancelled = true;
    };
  }, [routeKey, enableOsrmRouting]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const route of osrmPaths) {
      if (route.points.length >= 2) {
        L.polyline(route.points, {
          color: route.color ?? '#22D3EE',
          weight: route.isRoad ? 4 : 3,
          opacity: 0.9,
          dashArray: route.isRoad ? undefined : '8 6'
        }).addTo(group);
      }
    }

    const bounds: L.LatLngExpression[] = [];

    for (const m of markers) {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) continue;
      bounds.push([m.lat, m.lng]);

      const color =
        m.type === 'restaurant'
          ? '#EF4444'
          : m.type === 'customer'
          ? '#F59E0B'
          : m.status === 'OFFLINE'
          ? '#64748B'
          : m.status === 'BUSY'
          ? '#A855F7'
          : '#22D3EE';

      const isSelected = selectedMarkerId === m.id;
      const size = isSelected ? 38 : 32;

      const icon = L.divIcon({
        className: 'custom-tomato-pin',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${
          isSelected ? '3px solid #FFFFFF' : '2px solid rgba(255,255,255,0.85)'
        };box-shadow:0 0 ${isSelected ? '24px' : '16px'} ${color}bb;">${MARKER_SVG[m.type]}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      });

      const marker = L.marker([m.lat, m.lng], { icon }).addTo(group);
      marker.bindPopup(
        `<div style="min-width:165px">
          <div style="font-weight:700;font-size:13px;color:#fff">${m.label}</div>
          ${m.sublabel ? `<div style="font-size:12px;color:#38BDF8;margin-top:2px">${m.sublabel}</div>` : ''}
          ${
            m.isSimulated
              ? `<div style="font-size:10px;color:#FBBF24;margin-top:4px">Simulated / Seeded Coordinates</div>`
              : `<div style="font-size:10px;color:#34D399;margin-top:4px">Backend Telemetry</div>`
          }
        </div>`
      );
      marker.on('click', () => {
        onSelectMarker?.(m);
      });
    }

    if (!hasFittedBoundsRef.current) {
      if (bounds.length >= 2) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 14 });
        hasFittedBoundsRef.current = true;
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 14);
        hasFittedBoundsRef.current = true;
      }
    }
  }, [markers, osrmPaths, selectedMarkerId]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const valid = markers.filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng));
    if (valid.length >= 2) {
      map.fitBounds(
        L.latLngBounds(valid.map((m) => [m.lat, m.lng] as [number, number])),
        { padding: [40, 40], maxZoom: 14 }
      );
    } else if (valid.length === 1) {
      map.setView([valid[0].lat, valid[0].lng], 14);
    }
  };

  const hasSimulated = markers.some((m) => m.isSimulated);
  const usingOsrmRoad = osrmPaths.some((p) => p.isRoad);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090E1C] ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full z-10" />

      <div className="absolute right-3 top-3 z-[400] flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTileMode((m) => (m === 'dark' ? 'osm' : 'dark'))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0B0F1D]/90 px-3 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md hover:bg-[#141B30]"
          title="Switch map tile style"
        >
          <Layers className="h-3.5 w-3.5 text-cyan-400" />
          {tileMode === 'dark' ? 'OSM Street' : 'Dark Map'}
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0B0F1D]/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md hover:bg-[#141B30]"
          title="Fit all markers"
          aria-label="Recenter map"
        >
          <Maximize2 className="h-3.5 w-3.5 text-rose-400" />
        </button>
      </div>

      {(tilesLoading || tileError) && (
        <div className="pointer-events-none absolute left-14 top-3 z-[400] rounded-lg border border-white/10 bg-[#0B0F1D]/90 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur-md">
          {tileError
            ? 'Map tiles unavailable offline — interactive coordinates still active'
            : 'Loading geographic map tiles...'}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#0B0F1D]/90 px-3 py-2 text-xs backdrop-blur-md">
        <span className="flex items-center gap-1.5 text-cyan-300">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
          Riders
        </span>
        <span className="flex items-center gap-1.5 text-rose-300">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          Restaurants
        </span>
        <span className="flex items-center gap-1.5 text-amber-300">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          Destinations
        </span>
        {routes.length > 0 && (
          <span className="flex items-center gap-1 text-[11px] text-sky-300">
            <Navigation className="h-3 w-3" />
            {usingOsrmRoad ? 'OSRM Road Route (no live traffic)' : 'Direct Route Fallback'}
          </span>
        )}
        {hasSimulated && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
            Includes Simulated Demo Coords
          </span>
        )}
      </div>
    </div>
  );
};
