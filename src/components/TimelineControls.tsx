import React, { useEffect } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Clock,
  Droplets,
  Route,
  MapPin,
} from "lucide-react";

interface TimelineControlsProps {
  floodIndex: number;
  setFloodIndex: React.Dispatch<React.SetStateAction<number>>;
  maxIndex: number;
  isPlaying: boolean;
  onPlayPause: () => void;
  formatTime: (index: number) => string;
  closedSegments: number;
  totalSegments: number;
  pathDistance: number;
  mapStatus: string;
}

/* ===============================
   FLOOD EVENTS
   =============================== */
const FLOOD_EVENTS = [
  { index: 12, label: "Light Rain" },
  { index: 36, label: "Heavy Rain" },
  { index: 60, label: "Peak Flood" },
  { index: 96, label: "Water Receding" },
  { index: 120, label: "Roads Clearing" },
];

export const TimelineControls: React.FC<TimelineControlsProps> = ({
  floodIndex,
  setFloodIndex,
  maxIndex,
  isPlaying,
  onPlayPause,
  formatTime,
  closedSegments,
  totalSegments,
  pathDistance,
  mapStatus,
}) => {
  const percentComplete = (floodIndex / maxIndex) * 100;
  const percentClosed =
    totalSegments > 0
      ? Math.round((closedSegments / totalSegments) * 100)
      : 0;

  /* =====================================================
     🔁 INFINITE AUTOPLAY LOOP — BULLETPROOF
     ===================================================== */
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setFloodIndex((prev) => (prev + 1) % (maxIndex + 1));
    }, 500); // ⏱ playback speed

    return () => clearInterval(interval);
  }, [isPlaying, maxIndex, setFloodIndex]);

  /* =====================================================
     TIMELINE CLICK SEEK
     ===================================================== */
  const handleTimelineClick = (
    e: React.MouseEvent<HTMLDivElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percent = x / rect.width;
    const newIndex = Math.round(percent * maxIndex);
    setFloodIndex(Math.max(0, Math.min(maxIndex, newIndex)));
  };

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="absolute bottom-4 left-4 right-4 glass-panel rounded-xl p-4 z-30"
    >
      {/* ===============================
          HEADER / STATS
         =============================== */}
      <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-lg">
            <Clock className="w-4 h-4 text-primary" />
            <span className="font-mono font-semibold">
              {formatTime(floodIndex)}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <Route className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Segments:</span>
              <span className="font-semibold">{totalSegments}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-destructive" />
              <span className="text-muted-foreground">Closed:</span>
              <span className="font-semibold text-destructive">
                {closedSegments}
              </span>
              <span className="text-muted-foreground">
                ({percentClosed}%)
              </span>
            </div>

            {pathDistance > 0 && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-success" />
                <span className="text-muted-foreground">Route:</span>
                <span className="font-semibold text-success">
                  {(pathDistance / 1000).toFixed(2)} km
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="text-sm text-muted-foreground italic truncate max-w-xs">
          {mapStatus}
        </div>
      </div>

      {/* ===============================
          TIMELINE
         =============================== */}
      <div className="relative">
        <div
          className="timeline-track h-3 mb-2 cursor-pointer"
          onClick={handleTimelineClick}
        >
          <motion.div
            className="timeline-progress bg-primary"
            style={{ width: `${percentComplete}%` }}
          />

          {FLOOD_EVENTS.map((event) => (
            <div
              key={event.index}
              className="timeline-marker hover:scale-150 transition-transform"
              style={{
                left: `${(event.index / maxIndex) * 100}%`,
              }}
              title={`${event.label} — ${formatTime(event.index)}`}
            />
          ))}

          <motion.div
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-primary rounded-full border-2 border-card shadow-lg cursor-grab"
            style={{
              left: `calc(${percentComplete}% - 8px)`,
            }}
            whileHover={{ scale: 1.2 }}
            whileTap={{ scale: 0.9 }}
          />
        </div>

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>18:00</span>
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
        </div>
      </div>

      {/* ===============================
          PLAYBACK CONTROLS
         =============================== */}
      <div className="flex items-center justify-center gap-2 mt-4">
        <button
          onClick={() => setFloodIndex(0)}
          className="p-2 rounded-lg hover:bg-muted"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          onClick={() =>
            setFloodIndex((prev) =>
              Math.max(0, prev - 12)
            )
          }
          className="p-2 rounded-lg hover:bg-muted"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          onClick={onPlayPause}
          className="p-3 rounded-xl bg-primary text-primary-foreground shadow-lg"
        >
          {isPlaying ? (
            <Pause className="w-5 h-5" />
          ) : (
            <Play className="w-5 h-5 ml-0.5" />
          )}
        </button>

        <button
          onClick={() =>
            setFloodIndex((prev) =>
              Math.min(maxIndex, prev + 12)
            )
          }
          className="p-2 rounded-lg hover:bg-muted"
        >
          <SkipForward className="w-4 h-4" />
        </button>

        <button
          onClick={() => setFloodIndex(maxIndex)}
          className="p-2 rounded-lg hover:bg-muted"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* ===============================
          EVENT LABELS
         =============================== */}
      <div className="relative h-6 mt-2">
        {FLOOD_EVENTS.map((event) => (
          <button
            key={event.index}
            onClick={() => setFloodIndex(event.index)}
            className="absolute -translate-x-1/2 text-[10px] text-muted-foreground hover:text-primary whitespace-nowrap"
            style={{
              left: `${(event.index / maxIndex) * 100}%`,
            }}
          >
            {event.label}
          </button>
        ))}
      </div>
    </motion.div>
  );
};
