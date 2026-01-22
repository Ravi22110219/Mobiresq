import React from "react";
import { motion } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, Clock } from "lucide-react";

interface CompactTimelineProps {
  floodIndex: number;
  setFloodIndex: (index: number) => void;
  maxIndex: number;
  isPlaying: boolean;
  onPlayPause: () => void;
  formatTime: (index: number) => string;
}

export const CompactTimeline: React.FC<CompactTimelineProps> = ({
  floodIndex,
  setFloodIndex,
  maxIndex,
  isPlaying,
  onPlayPause,
  formatTime,
}) => {
  const percentComplete = (floodIndex / maxIndex) * 100;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 glass-panel rounded-2xl px-4 py-3 flex items-center gap-4"
      style={{ width: "min(600px, calc(100% - 32px))" }}
    >
      {/* Play Controls */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setFloodIndex(Math.max(0, floodIndex - 12))}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          title="Back 3 hours"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          onClick={onPlayPause}
          className="p-3 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-opacity shadow-lg"
          title={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
        </button>

        <button
          onClick={() => setFloodIndex(Math.min(maxIndex, floodIndex + 12))}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          title="Forward 3 hours"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Timeline Track */}
      <div className="flex-1 relative">
        <div 
          className="h-2 bg-muted rounded-full cursor-pointer overflow-hidden"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const percent = x / rect.width;
            const newIndex = Math.round(percent * maxIndex);
            setFloodIndex(Math.max(0, Math.min(maxIndex, newIndex)));
          }}
        >
          <motion.div
            className="h-full bg-primary rounded-full"
            style={{ width: `${percentComplete}%` }}
          />
        </div>
        
        {/* Time Labels */}
        <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
          <span>18:00</span>
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
        </div>
      </div>

      {/* Time Display */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-lg min-w-[90px] justify-center">
        <Clock className="w-3.5 h-3.5 text-primary" />
        <span className="font-mono font-semibold text-sm">{formatTime(floodIndex)}</span>
      </div>
    </motion.div>
  );
};
