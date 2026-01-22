import React from "react";
import { motion } from "framer-motion";
import { Map, Mountain, Satellite, Crosshair, ZoomIn, ZoomOut } from "lucide-react";

interface MapControlsProps {
  mapType: "roadmap" | "terrain" | "satellite" | "hybrid";
  onMapTypeChange: (type: "roadmap" | "terrain" | "satellite" | "hybrid") => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFocusRoute: () => void;
  hasRoute: boolean;
}

export const MapControls: React.FC<MapControlsProps> = ({
  mapType,
  onMapTypeChange,
  onZoomIn,
  onZoomOut,
  onFocusRoute,
  hasRoute,
}) => {
  const mapTypes = [
    { type: "roadmap" as const, icon: Map, label: "Map" },
    { type: "terrain" as const, icon: Mountain, label: "Terrain" },
    { type: "satellite" as const, icon: Satellite, label: "Satellite" },
  ];

  return (
    <motion.div
      initial={{ x: 100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="absolute top-20 right-6 flex flex-col gap-3 z-30"
    >
      {/* Map Type Selector */}
      <div className="glass-panel rounded-2xl p-2 flex flex-col gap-2">
        {mapTypes.map(({ type, icon: Icon, label }) => (
          <button
            key={type}
            onClick={() => onMapTypeChange(type)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-base transition-all ${
              mapType === type
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted text-foreground"
            }`}
            title={label}
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Zoom Controls */}
      <div className="glass-panel rounded-2xl p-2 flex flex-col gap-2">
        <button
          onClick={onZoomIn}
          className="p-3 hover:bg-muted rounded-xl transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="w-6 h-6" />
        </button>
        <button
          onClick={onZoomOut}
          className="p-3 hover:bg-muted rounded-xl transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="w-6 h-6" />
        </button>
      </div>

      {/* Focus Route */}
      {hasRoute && (
        <button
          onClick={onFocusRoute}
          className="glass-panel rounded-2xl p-3 hover:bg-primary hover:text-primary-foreground transition-colors"
          title="Focus on Route"
        >
          <Crosshair className="w-6 h-6" />
        </button>
      )}
    </motion.div>
  );
};
