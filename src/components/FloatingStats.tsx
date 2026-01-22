import React from "react";
import { motion } from "framer-motion";
import { Route, Droplets, MapPin } from "lucide-react";

interface FloatingStatsProps {
  totalSegments: number;
  closedSegments: number;
  pathDistance: number;
}

export const FloatingStats: React.FC<FloatingStatsProps> = ({
  totalSegments,
  closedSegments,
  pathDistance,
}) => {
  const percentClosed = totalSegments > 0 ? Math.round((closedSegments / totalSegments) * 100) : 0;

  return (
    <motion.div
      initial={{ x: -50, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="absolute bottom-28 left-6 z-20 glass-panel rounded-2xl p-5 space-y-4"
    >
      {/* Road Status */}
      <div className="flex items-center gap-3 text-base">
        <Route className="w-5 h-5 text-muted-foreground" />
        <span className="text-muted-foreground font-medium">Roads:</span>
        <span className="font-bold text-lg">{totalSegments - closedSegments}/{totalSegments}</span>
      </div>

      {/* Closed Roads */}
      <div className="flex items-center gap-3 text-base">
        <Droplets className="w-5 h-5 text-destructive" />
        <span className="text-muted-foreground font-medium">Flooded:</span>
        <span className="font-bold text-lg text-destructive">{closedSegments} ({percentClosed}%)</span>
      </div>

      {/* Route Distance */}
      {pathDistance > 0 && (
        <div className="flex items-center gap-3 text-base">
          <MapPin className="w-5 h-5 text-success" />
          <span className="text-muted-foreground font-medium">Route:</span>
          <span className="font-bold text-lg text-success">{(pathDistance / 1000).toFixed(2)} km</span>
        </div>
      )}

      {/* Progress Bar */}
      <div className="w-48 h-2.5 bg-muted rounded-full overflow-hidden mt-2">
        <motion.div
          className="h-full bg-destructive"
          initial={{ width: 0 }}
          animate={{ width: `${percentClosed}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </motion.div>
  );
};
