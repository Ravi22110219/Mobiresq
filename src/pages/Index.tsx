import React, { useState, useEffect, useRef, useCallback } from "react";
import { GoogleMap, useJsApiLoader } from "@react-google-maps/api";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Menu, 
  Droplets, 
  Car, 
  MapPin, 
  Navigation,
  RotateCcw,
  Maximize,
  Minimize
} from "lucide-react";
import { StatsSidebar } from "@/components/StatsSidebar";
import { CompactTimeline } from "@/components/CompactTimeline";
import { MapControls } from "@/components/MapControls";
import { FloatingStats } from "@/components/FloatingStats";
import { NotificationToast, Notification } from "@/components/NotificationToast";

// ------------------ Config ------------------
const containerStyle = {
  width: "100%",
  height: "100%",
};

const center = { lat: 28.450685, lng: 77.058472 };
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const MAX_FLOOD_INDEX = 144;

// Default origin and destination
const DEFAULT_ORIGIN = { lat: 28.452685, lng: 77.041472 };
const DEFAULT_DESTINATION = { lat: 28.448151, lng: 77.071198 };

const formatTime = (index: number) => {
  const start = new Date();
  start.setHours(18, 0, 0, 0);
  const time = new Date(start.getTime() + index * 15 * 60 * 1000);
  return time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

// ------------------ Helpers ------------------
const getKey = (lat: number, lng: number) => `${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;

const haversineMeters = (coordA: number[], coordB: number[]) => {
  const [lon1, lat1] = coordA;
  const [lon2, lat2] = coordB;
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const buildGraphFromGeoJSON = (features: any[]) => {
  const graph: Record<string, { node: string; cost: number }[]> = {};
  const segmentsSet = new Set<string>();

  features.forEach((f) => {
    if (!f.geometry) return;
    
    const processLine = (coords: number[][]) => {
      for (let i = 0; i < coords.length - 1; i++) {
        const A = coords[i];
        const B = coords[i + 1];
        const keyA = getKey(A[1], A[0]);
        const keyB = getKey(B[1], B[0]);
        const dist = haversineMeters([A[0], A[1]], [B[0], B[1]]);

        if (!graph[keyA]) graph[keyA] = [];
        if (!graph[keyB]) graph[keyB] = [];

        graph[keyA].push({ node: keyB, cost: dist });
        graph[keyB].push({ node: keyA, cost: dist });

        const segId = [keyA, keyB].sort().join("|");
        segmentsSet.add(segId);
      }
    };

    if (f.geometry.type === "LineString") {
      processLine(f.geometry.coordinates);
    } else if (f.geometry.type === "MultiLineString") {
      f.geometry.coordinates.forEach((line: number[][]) => processLine(line));
    }
  });

  return { graph, segmentsSet };
};

const findNearestNode = (lat: number, lng: number, graph: Record<string, any>) => {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const key of Object.keys(graph)) {
    const [kLat, kLng] = key.split(",").map(Number);
    const d = haversineMeters([lng, lat], [kLng, kLat]); 
    if (d < bestDist) {
      bestDist = d;
      best = key;
    }
  }
  return best;
};

const removeFloodedEdges = (baseGraph: Record<string, any>, floodGeojson: any) => {
  const newGraph: Record<string, { node: string; cost: number }[]> = {};
  for (const k of Object.keys(baseGraph)) {
    newGraph[k] = baseGraph[k].map((x: any) => ({ ...x }));
  }

  const removedSegments = new Set<string>();

  floodGeojson.features.forEach((f: any) => {
    if (!f.geometry) return;
    if (f.geometry.type === "Point" || f.geometry.type === "MultiPolygon") return;

    const processLine = (coords: number[][]) => {
      for (let i = 0; i < coords.length - 1; i++) {
        const A = coords[i];
        const B = coords[i + 1];
        const keyA = getKey(A[1], A[0]);
        const keyB = getKey(B[1], B[0]);

        let removed = false;
        
        if (newGraph[keyA]) {
          const before = newGraph[keyA].length;
          newGraph[keyA] = newGraph[keyA].filter((x) => x.node !== keyB);
          if (newGraph[keyA].length < before) removed = true;
        }
        
        if (newGraph[keyB]) {
          const before = newGraph[keyB].length;
          newGraph[keyB] = newGraph[keyB].filter((x) => x.node !== keyA);
          if (newGraph[keyB].length < before) removed = true;
        }
        
        if (removed) removedSegments.add([keyA, keyB].sort().join("|"));
      }
    };

    if (f.geometry.type === "LineString") processLine(f.geometry.coordinates);
    else if (f.geometry.type === "MultiLineString") {
      f.geometry.coordinates.forEach((line: number[][]) => processLine(line));
    }
  });

  return { newGraph, roadsRemovedCount: removedSegments.size, removedSegmentIds: removedSegments };
};

const aStarSearch = (graph: Record<string, any>, startKey: string, goalKey: string) => {
  if (!graph[startKey] || !graph[goalKey]) return { path: [] as string[], distance: 0 };

  const open = new Set([startKey]);
  const came: Record<string, string> = {};
  const gScore: Record<string, number> = { [startKey]: 0 };
  const fScore: Record<string, number> = {};

  const heuristic = (a: string, b: string) => {
    const [latA, lngA] = a.split(",").map(Number);
    const [latB, lngB] = b.split(",").map(Number);
    return haversineMeters([lngA, latA], [lngB, latB]);
  };

  fScore[startKey] = heuristic(startKey, goalKey);

  const getBest = () => {
    let best: string | null = null;
    let bestVal = Infinity;
    for (const n of open) {
      const v = fScore[n] ?? Infinity;
      if (v < bestVal) {
        bestVal = v;
        best = n;
      }
    }
    return best;
  };

  while (open.size) {
    const current = getBest();
    if (!current) break;

    if (current === goalKey) {
      const path: string[] = [];
      let totalDist = 0;
      let c: string | undefined = current;
      while (c) {
        path.push(c);
        if (came[c]) {
          const prev = came[c];
          const [currLat, currLng] = c.split(",").map(Number);
          const [prevLat, prevLng] = prev.split(",").map(Number);
          totalDist += haversineMeters([prevLng, prevLat], [currLng, currLat]); 
        }
        c = came[c];
      }
      return { path: path.reverse(), distance: totalDist };
    }

    open.delete(current);
    if (!graph[current]) continue;

    for (const nb of graph[current]) {
      const tentativeG = gScore[current] + nb.cost;
      if (tentativeG < (gScore[nb.node] ?? Infinity)) {
        came[nb.node] = current;
        gScore[nb.node] = tentativeG;
        fScore[nb.node] = tentativeG + heuristic(nb.node, goalKey);
        open.add(nb.node);
      }
    }
  }

  return { path: [] as string[], distance: 0 };
};

// ------------------ Main Component ------------------
const MobiResQDashboard: React.FC = () => {
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: GOOGLE_MAPS_API_KEY });

  // View mode
  const [viewMode, setViewMode] = useState<"prediction" | "live">("prediction");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const prevClosedRef = useRef(0);
  const prevDistanceRef = useRef(0);

  // Map state
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [mapType, setMapType] = useState<"roadmap" | "terrain" | "satellite" | "hybrid">("terrain");
  const baseDataRef = useRef<google.maps.Data | null>(null);
  const floodDataRef = useRef<google.maps.Data | null>(null);

  const originalGraphRef = useRef<{ graph: Record<string, any>; segmentsSet: Set<string> } | null>(null);
  const [roadGraph, setRoadGraph] = useState<Record<string, any> | null>(null);

  // Timeline state
  const [floodIndex, setFloodIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const hasAutoStarted = useRef(false);

  // Stats
  const [totalSegments, setTotalSegments] = useState(0);
  const [closedSegments, setClosedSegments] = useState(0);
  const [pathDistance, setPathDistance] = useState(0);
  const [mapStatus, setMapStatus] = useState("Initializing...");

  // Route state
  const [originNode, setOriginNode] = useState<string | null>(null);
  const [destinationNode, setDestinationNode] = useState<string | null>(null);
  const originMarkerRef = useRef<google.maps.Marker | null>(null);
  const destMarkerRef = useRef<google.maps.Marker | null>(null);
  const pathPolylineRef = useRef<google.maps.Polyline | null>(null);
  const [selectMode, setSelectMode] = useState<"none" | "origin" | "dest">("none");

  // Add notification
  const addNotification = useCallback((type: "road_closure" | "route_change", message: string, distance?: number) => {
    const id = Date.now().toString();
    setNotifications(prev => [...prev, { id, type, message, distance }]);
    
    // Auto-dismiss after 4 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  // Autoplay
useEffect(() => {
  if (isPlaying) {
    playIntervalRef.current = setInterval(() => {
      setFloodIndex((prev) => {
        if (prev >= MAX_FLOOD_INDEX) {
          return 0; // 🔁 LOOP BACK TO START
        }
        return prev + 1;
      });
    }, 500);
  } else if (playIntervalRef.current) {
    clearInterval(playIntervalRef.current);
    playIntervalRef.current = null;
  }

  return () => {
    if (playIntervalRef.current) clearInterval(playIntervalRef.current);
  };
}, [isPlaying]);

  // Track closed segments without showing notification
  useEffect(() => {
    prevClosedRef.current = closedSegments;
  }, [closedSegments]);

  // Check for route changes
  useEffect(() => {
    if (pathDistance > 0 && prevDistanceRef.current > 0 && pathDistance !== prevDistanceRef.current) {
      const diff = pathDistance - prevDistanceRef.current;
      if (Math.abs(diff) > 100) {
        addNotification(
          "route_change", 
          `Route changed due to road closure`, 
          pathDistance
        );
      }
    }
    prevDistanceRef.current = pathDistance;
  }, [pathDistance, addNotification]);

  const loadBaseRoads = async (currentMap: google.maps.Map) => {
    try {
      setMapStatus("Fetching road network...");
      const url = "https://flood-roads.s3.ap-south-1.amazonaws.com/basemap/ggn_roadways_clean.geojson";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Network error loading base map");
      const data = await res.json();

      const roadFeaturesOnly = {
        type: "FeatureCollection",
        features: data.features.filter(
          (f: any) => f.geometry && (f.geometry.type === "LineString" || f.geometry.type === "MultiLineString")
        ),
      };

      const { graph, segmentsSet } = buildGraphFromGeoJSON(roadFeaturesOnly.features);
      originalGraphRef.current = { graph, segmentsSet };
      setRoadGraph(graph);

      if (baseDataRef.current) {
        baseDataRef.current.setMap(null);
        baseDataRef.current = null;
      }

      const baseData = new window.google.maps.Data({ map: currentMap });
      baseData.addGeoJson(roadFeaturesOnly);
      baseData.setStyle({
        strokeColor: "#374151",
        strokeWeight: 2,
        clickable: true,
      });

      baseDataRef.current = baseData;
      setTotalSegments(roadFeaturesOnly.features.length);
      
      // Set default origin and destination
      const defaultOriginKey = findNearestNode(DEFAULT_ORIGIN.lat, DEFAULT_ORIGIN.lng, graph);
      const defaultDestKey = findNearestNode(DEFAULT_DESTINATION.lat, DEFAULT_DESTINATION.lng, graph);
      
      if (defaultOriginKey && defaultDestKey) {
        setOriginNode(defaultOriginKey);
        setDestinationNode(defaultDestKey);
        placeMarker(defaultOriginKey, "origin", currentMap);
        placeMarker(defaultDestKey, "dest", currentMap);
      }
      
      setMapStatus("Ready");
      
      // Auto-start playback
      if (!hasAutoStarted.current) {
        hasAutoStarted.current = true;
        setTimeout(() => setIsPlaying(true), 1000);
      }
    } catch (err) {
      console.error(err);
      setMapStatus("Error loading road network.");
    }
  };

  const placeMarker = (k: string, type: "origin" | "dest", mapInstance?: google.maps.Map) => {
    const targetMap = mapInstance || map;
    if (!targetMap) return;
    
    const [lat, lng] = k.split(",").map(Number);
    const opts: google.maps.MarkerOptions = {
      map: targetMap,
      position: { lat, lng },
      label: { text: type === "origin" ? "O" : "D", color: "white", fontWeight: "bold" },
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        fillColor: type === "origin" ? "#22c55e" : "#3b82f6",
        fillOpacity: 1,
        strokeWeight: 2,
        strokeColor: "white",
        scale: 10,
      },
      zIndex: 20,
    };

    if (type === "origin") {
      if (originMarkerRef.current) originMarkerRef.current.setMap(null);
      originMarkerRef.current = new window.google.maps.Marker(opts);
    } else {
      if (destMarkerRef.current) destMarkerRef.current.setMap(null);
      destMarkerRef.current = new window.google.maps.Marker(opts);
    }
  };

  const loadFloodLayer = async (index: number) => {
    if (!originalGraphRef.current || !map) return;
    try {
      const id = index.toString().padStart(3, "0");
      const url = `https://flood-roads.s3.ap-south-1.amazonaws.com/flooded_roads_${id}.geojson`;
      const res = await fetch(url);
      
      if (!res.ok) {
        if (floodDataRef.current) {
          floodDataRef.current.setMap(null);
          floodDataRef.current = null;
        }
        setRoadGraph(originalGraphRef.current.graph);
        setClosedSegments(0);
        return;
      }
      
      const data = await res.json();

      const floodLinesOnly = {
        type: "FeatureCollection",
        features: data.features.filter(
          (f: any) => f.geometry && (f.geometry.type === "LineString" || f.geometry.type === "MultiLineString")
        ),
      };

      if (floodDataRef.current) {
        floodDataRef.current.setMap(null);
        floodDataRef.current = null;
      }
      
      const floodData = new window.google.maps.Data({ map });
      floodData.addGeoJson(floodLinesOnly);
      floodData.setStyle({ strokeColor: "#ef4444", strokeWeight: 3, zIndex: 10, clickable: false });
      floodDataRef.current = floodData;

      const { newGraph } = removeFloodedEdges(originalGraphRef.current.graph, floodLinesOnly);
      setRoadGraph(newGraph);
      setClosedSegments(floodLinesOnly.features.length);
    } catch (err) {
      console.error("Flood load error", err);
    }
  };

  const handleMapClick = (e: google.maps.MapMouseEvent) => {
    if (!roadGraph || !e.latLng) return;
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    const snapped = findNearestNode(lat, lng, roadGraph);
    if (!snapped) {
      setMapStatus("Click closer to a road.");
      return;
    }

    if (selectMode === "origin") {
      setOriginNode(snapped);
      placeMarker(snapped, "origin");
      setSelectMode("none");
      setMapStatus("Origin set.");
    } else if (selectMode === "dest") {
      setDestinationNode(snapped);
      placeMarker(snapped, "dest");
      setSelectMode("none");
      setMapStatus("Destination set.");
    }
  };

  const clearAll = () => {
    if (originMarkerRef.current) originMarkerRef.current.setMap(null);
    if (destMarkerRef.current) destMarkerRef.current.setMap(null);
    if (pathPolylineRef.current) pathPolylineRef.current.setMap(null);
    originMarkerRef.current = null;
    destMarkerRef.current = null;
    pathPolylineRef.current = null;
    setPathDistance(0);
    setOriginNode(null);
    setDestinationNode(null);
    setMapStatus("Route cleared.");
  };

  const focusRoute = useCallback(() => {
    if (!originNode || !destinationNode || !map) return;
    const midLat = (Number(originNode.split(",")[0]) + Number(destinationNode.split(",")[0])) / 2;
    const midLng = (Number(originNode.split(",")[1]) + Number(destinationNode.split(",")[1])) / 2;
    map.panTo({ lat: midLat, lng: midLng });
    map.setZoom(14);
  }, [originNode, destinationNode, map]);

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  // Load base roads on map init
  useEffect(() => {
    if (map && isLoaded && viewMode === "prediction") loadBaseRoads(map);
  }, [map, isLoaded, viewMode]);

  // Update flood layer when index changes
  useEffect(() => {
    if (map && originalGraphRef.current && viewMode === "prediction") {
      loadFloodLayer(floodIndex);
    }
  }, [floodIndex, map, viewMode]);

  // Calculate route when origin/destination/graph changes
  useEffect(() => {
    if (!map || !roadGraph || !originNode || !destinationNode) return;

    const { path: pathKeys, distance } = aStarSearch(roadGraph, originNode, destinationNode);
    if (pathPolylineRef.current) {
      pathPolylineRef.current.setMap(null);
      pathPolylineRef.current = null;
    }

    if (pathKeys.length === 0) {
      setPathDistance(0);
      setMapStatus("⚠️ No route available - roads blocked!");
      return;
    }

    const pathCoordinates = pathKeys.map((k) => {
      const [lat, lng] = k.split(",").map(Number);
      return { lat, lng };
    });

    pathPolylineRef.current = new window.google.maps.Polyline({
      path: pathCoordinates,
      map,
      strokeColor: "#22c55e",
      strokeWeight: 5,
      strokeOpacity: 0.9,
      zIndex: 15,
    });

    setPathDistance(distance);
    setMapStatus(`Route: ${(distance / 1000).toFixed(2)} km`);
  }, [originNode, destinationNode, roadGraph, map]);

  // Update map type
  useEffect(() => {
    if (map) {
      map.setMapTypeId(mapType);
    }
  }, [map, mapType]);

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">Loading map...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-background ${isFullscreen ? "fixed inset-0 z-50" : "min-h-screen"}`}>
      {/* Notifications */}
      <NotificationToast notifications={notifications} onDismiss={dismissNotification} />

      {/* Header - Hidden in fullscreen */}
      <AnimatePresence>
        {!isFullscreen && (
          <motion.header
            initial={{ y: 0 }}
            exit={{ y: -100 }}
            className="bg-card border-b border-border px-6 py-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                {/* Logo & Title */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                    <Droplets className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold">MobiResQ</h1>
                    <p className="text-xs text-muted-foreground">Flood-Aware Mobility Intelligence</p>
                  </div>
                </div>
              </div>

              {/* Mode Toggle */}
              <div className="flex gap-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setViewMode("prediction")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all ${
                    viewMode === "prediction"
                      ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                      : "bg-secondary text-secondary-foreground hover:bg-muted"
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                  <span className="hidden sm:inline">Flood Prediction</span>
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setViewMode("live")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all ${
                    viewMode === "live"
                      ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                      : "bg-secondary text-secondary-foreground hover:bg-muted"
                  }`}
                >
                  <Car className="w-4 h-4" />
                  <span className="hidden sm:inline">Live Traffic</span>
                </motion.button>
              </div>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* Stats Sidebar */}
      <StatsSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        totalSegments={totalSegments}
        closedSegments={closedSegments}
        pathDistance={pathDistance}
        floodIndex={floodIndex}
        originNode={originNode}
        destinationNode={destinationNode}
        formatTime={formatTime}
      />

      {/* Main Content */}
      <main className={`relative ${isFullscreen ? "h-full" : "h-[calc(100vh-73px)]"}`}>
        <AnimatePresence mode="wait">
          {viewMode === "live" ? (
            <motion.div
              key="live"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full"
            >
              <iframe
                src="https://mobility.airesqclimsols.com"
                className="w-full h-full border-0"
                title="Live Traffic + Flood Route"
                allow="geolocation"
              />
            </motion.div>
          ) : (
            <motion.div
              key="prediction"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full relative"
            >
              {/* Sidebar Toggle - On Map */}
              <motion.button
                initial={{ x: -50, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSidebarOpen(true)}
                className="absolute top-6 left-6 z-30 p-4 rounded-2xl glass-panel hover:bg-muted transition-colors"
              >
                <Menu className="w-6 h-6" />
              </motion.button>

              {/* Fullscreen Toggle */}
              <motion.button
                initial={{ x: 50, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleFullscreen}
                className="absolute top-6 right-[180px] z-30 p-4 rounded-2xl glass-panel hover:bg-muted transition-colors"
              >
                {isFullscreen ? <Minimize className="w-6 h-6" /> : <Maximize className="w-6 h-6" />}
              </motion.button>

              {/* Route Controls */}
              <motion.div
                initial={{ y: -50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="absolute top-6 left-1/2 -translate-x-1/2 z-30 flex gap-3"
              >
                <button
                  onClick={() => { setSelectMode("origin"); setMapStatus("Click map to set origin"); }}
                  className={`flex items-center gap-3 px-5 py-3 rounded-2xl font-semibold text-base transition-all ${
                    selectMode === "origin"
                      ? "bg-success text-success-foreground"
                      : "glass-panel hover:bg-muted"
                  }`}
                >
                  <MapPin className="w-5 h-5" />
                  Origin
                </button>
                <button
                  onClick={() => { setSelectMode("dest"); setMapStatus("Click map to set destination"); }}
                  className={`flex items-center gap-3 px-5 py-3 rounded-2xl font-semibold text-base transition-all ${
                    selectMode === "dest"
                      ? "bg-primary text-primary-foreground"
                      : "glass-panel hover:bg-muted"
                  }`}
                >
                  <Navigation className="w-5 h-5" />
                  Destination
                </button>
                <button
                  onClick={clearAll}
                  className="flex items-center gap-3 px-5 py-3 rounded-2xl font-semibold text-base glass-panel hover:bg-destructive hover:text-destructive-foreground transition-all"
                >
                  <RotateCcw className="w-5 h-5" />
                  Reset
                </button>
              </motion.div>

              {/* Map Controls */}
              <MapControls
                mapType={mapType}
                onMapTypeChange={setMapType}
                onZoomIn={() => map?.setZoom((map.getZoom() || 13) + 1)}
                onZoomOut={() => map?.setZoom((map.getZoom() || 13) - 1)}
                onFocusRoute={focusRoute}
                hasRoute={!!originNode && !!destinationNode}
              />

              {/* Floating Stats */}
              <FloatingStats
                totalSegments={totalSegments}
                closedSegments={closedSegments}
                pathDistance={pathDistance}
              />

              {/* Google Map */}
              <GoogleMap
                mapContainerStyle={containerStyle}
                center={center}
                zoom={15}
                onLoad={(m) => setMap(m)}
                onClick={handleMapClick}
                options={{
                  disableDefaultUI: true,
                  zoomControl: false,
                  mapTypeId: mapType,
                  styles: [
                    { featureType: "poi", stylers: [{ visibility: "off" }] },
                    { featureType: "transit", stylers: [{ visibility: "off" }] },
                  ],
                }}
              />

              {/* Compact Timeline Controls */}
              <CompactTimeline
                floodIndex={floodIndex}
                setFloodIndex={setFloodIndex}
                maxIndex={MAX_FLOOD_INDEX}
                isPlaying={isPlaying}
                onPlayPause={() => setIsPlaying(!isPlaying)}
                formatTime={formatTime}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default MobiResQDashboard;
