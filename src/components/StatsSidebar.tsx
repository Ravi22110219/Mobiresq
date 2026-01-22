import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Map, Layers, ChevronRight, Route, Droplets, Clock, Activity } from "lucide-react";

interface StatsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  totalSegments: number;
  closedSegments: number;
  pathDistance: number;
  floodIndex: number;
  originNode: string | null;
  destinationNode: string | null;
  formatTime: (index: number) => string;
}

export const StatsSidebar: React.FC<StatsSidebarProps> = ({
  isOpen,
  onClose,
  totalSegments,
  closedSegments,
  pathDistance,
  floodIndex,
  originNode,
  destinationNode,
  formatTime,
}) => {
  const openSegments = Math.max(0, totalSegments - closedSegments);
  const percentClosed = totalSegments > 0 ? Math.round((closedSegments / totalSegments) * 100) : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40"
          />
          
          {/* Sidebar */}
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 left-0 h-full w-80 bg-card border-r border-border shadow-2xl z-50 overflow-y-auto"
          >
            {/* Header */}
            <div className="sticky top-0 bg-card/95 backdrop-blur-sm border-b border-border p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Activity className="w-4 h-4 text-primary" />
                </div>
                <h2 className="font-semibold text-lg">Dashboard Stats</h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 space-y-4">
              {/* Time Card */}
              <div className="stat-card">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-muted-foreground">Current Time</span>
                </div>
                <div className="text-2xl font-bold">{formatTime(floodIndex)}</div>
                <div className="text-xs text-muted-foreground mt-1">Frame {floodIndex} / 144</div>
              </div>

              {/* Road Status */}
              <div className="stat-card">
                <div className="flex items-center gap-2 mb-3">
                  <Route className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-muted-foreground">Road Status</span>
                </div>
                
                {/* Progress Ring */}
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <svg width="80" height="80" viewBox="0 0 36 36">
                      <circle
                        cx="18"
                        cy="18"
                        r="15.9"
                        fill="none"
                        stroke="hsl(var(--muted))"
                        strokeWidth="3"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r="15.9"
                        fill="none"
                        stroke="hsl(var(--destructive))"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray={`${percentClosed} ${100 - percentClosed}`}
                        strokeDashoffset="25"
                        style={{ transform: "rotate(-90deg)", transformOrigin: "center" }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold">{percentClosed}%</span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total</span>
                      <span className="font-mono font-medium">{totalSegments}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-destructive">Closed</span>
                      <span className="font-mono font-medium text-destructive">{closedSegments}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-success">Open</span>
                      <span className="font-mono font-medium text-success">{openSegments}</span>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-destructive"
                      initial={{ width: 0 }}
                      animate={{ width: `${percentClosed}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>
              </div>

              {/* Flood Impact */}
              <div className="stat-card">
                <div className="flex items-center gap-2 mb-3">
                  <Droplets className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-muted-foreground">Flood Impact</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <div className="text-2xl font-bold text-destructive">{closedSegments}</div>
                    <div className="text-xs text-muted-foreground">Roads Affected</div>
                  </div>
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <div className="text-2xl font-bold text-success">{openSegments}</div>
                    <div className="text-xs text-muted-foreground">Roads Clear</div>
                  </div>
                </div>
              </div>

              {/* Route Info */}
              <div className="stat-card">
                <div className="flex items-center gap-2 mb-3">
                  <Map className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-muted-foreground">Route Information</span>
                </div>
                
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-success/20 flex items-center justify-center">
                      <span className="text-xs font-bold text-success">O</span>
                    </div>
                    <div className="flex-1">
                      <div className="text-xs text-muted-foreground">Origin</div>
                      <div className="text-sm font-mono truncate">
                        {originNode || "Not set"}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center">
                      <span className="text-xs font-bold text-primary">D</span>
                    </div>
                    <div className="flex-1">
                      <div className="text-xs text-muted-foreground">Destination</div>
                      <div className="text-sm font-mono truncate">
                        {destinationNode || "Not set"}
                      </div>
                    </div>
                  </div>

                  {pathDistance > 0 && (
                    <div className="mt-3 p-3 bg-success/10 rounded-lg border border-success/20">
                      <div className="text-xs text-success">Route Distance</div>
                      <div className="text-xl font-bold text-success">
                        {(pathDistance / 1000).toFixed(2)} km
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Legend */}
              <div className="stat-card">
                <div className="flex items-center gap-2 mb-3">
                  <Layers className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-muted-foreground">Map Legend</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-1.5 bg-foreground/70 rounded-full" />
                    <span className="text-sm">Base Roads</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-1.5 bg-destructive rounded-full" />
                    <span className="text-sm">Flooded Roads</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-1.5 bg-success rounded-full" />
                    <span className="text-sm">Safe Route</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
