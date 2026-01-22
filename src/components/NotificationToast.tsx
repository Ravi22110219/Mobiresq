import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Route, X } from "lucide-react";

export interface Notification {
  id: string;
  type: "road_closure" | "route_change";
  message: string;
  distance?: number;
}

interface NotificationToastProps {
  notifications: Notification[];
  onDismiss: (id: string) => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({
  notifications,
  onDismiss,
}) => {
  // Only show route_change notifications
  const routeNotifications = notifications.filter(n => n.type === "route_change");
  
  return (
    <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-3 pointer-events-none">
      <AnimatePresence>
        {routeNotifications.map((notification) => (
          <motion.div
            key={notification.id}
            initial={{ y: -80, opacity: 0, scale: 0.8 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -60, opacity: 0, scale: 0.8 }}
            transition={{ type: "spring", damping: 20, stiffness: 250 }}
            className="pointer-events-auto flex items-center gap-4 px-6 py-4 rounded-2xl shadow-2xl backdrop-blur-xl border-2 bg-amber-500/95 border-amber-400 text-white min-w-[400px]"
          >
            <Route className="w-8 h-8 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-bold text-lg tracking-wide">{notification.message}</p>
              {notification.distance !== undefined && notification.distance > 0 && (
                <p className="text-base opacity-95 mt-1 font-medium">
                  New distance: {(notification.distance / 1000).toFixed(2)} km
                </p>
              )}
            </div>
            <button
              onClick={() => onDismiss(notification.id)}
              className="p-2 rounded-xl hover:bg-white/20 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
