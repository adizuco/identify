"use client";

import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { CheckCircle2, XCircle, MapPin, Clock, RotateCcw, X, LogIn, LogOut } from "lucide-react";

interface SuccessData {
  timestamp: string;
  location_name: string;
  distance: number;
  confidence: number;
  attendance_type?: "in" | "out";
}

interface ErrorData {
  error: string;
  message: string;
  distance?: number;
  nearest_location?: string;
  max_distance?: number;
}

interface ResultScreenProps {
  type: "success" | "error";
  data: SuccessData | ErrorData;
  onRetry: () => void;
  onClose: () => void;
}

export default function ResultScreen({
  type,
  data,
  onRetry,
  onClose,
}: ResultScreenProps) {
  const { t } = useTranslation();

  if (type === "success") {
    const successData = data as SuccessData;
    return (
      <div className="flex flex-col items-center justify-center h-full px-6 text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
        >
          <div className="h-28 w-28 rounded-full bg-emerald-100 flex items-center justify-center mb-6">
            <CheckCircle2 className="h-16 w-16 text-emerald-600" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-2xl font-bold text-emerald-700 mb-2">
            {t("mini_app.success_title")}
          </h2>

          {successData.attendance_type && (
            <div className="flex items-center justify-center gap-2 mb-6">
              {successData.attendance_type === "in" ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-sm font-medium">
                  <LogIn className="h-4 w-4" />
                  {t("mini_app.type_check_in")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-sm font-medium">
                  <LogOut className="h-4 w-4" />
                  {t("mini_app.type_check_out")}
                </span>
              )}
            </div>
          )}

          <div className="space-y-3 mb-10">
            <div className="flex items-center justify-center gap-2 text-slate-600">
              <Clock className="h-4 w-4" />
              <span className="text-sm">
                {t("mini_app.success_time", { time: successData.timestamp })}
              </span>
            </div>
            <div className="flex items-center justify-center gap-2 text-slate-600">
              <MapPin className="h-4 w-4" />
              <span className="text-sm">
                {t("mini_app.success_location", {
                  location: successData.location_name,
                })}
              </span>
            </div>
            <div className="flex items-center justify-center gap-2 text-slate-500">
              <span className="text-xs">
                {t("mini_app.success_distance", {
                  distance: successData.distance,
                })}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full max-w-xs mx-auto flex items-center justify-center gap-2 h-12 rounded-xl bg-emerald-600 text-white font-semibold text-base active:scale-95 transition-transform shadow-lg"
          >
            <X className="h-5 w-5" />
            {t("mini_app.close")}
          </button>
        </motion.div>
      </div>
    );
  }

  // Error screen
  const errorData = data as ErrorData;
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
      >
        <motion.div
          animate={{ x: [0, -8, 8, -8, 8, 0] }}
          transition={{ delay: 0.3, duration: 0.4 }}
        >
          <div className="h-28 w-28 rounded-full bg-red-100 flex items-center justify-center mb-6">
            <XCircle className="h-16 w-16 text-red-600" />
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <p className="text-lg font-medium text-slate-700 mb-2">
          {errorData.message}
        </p>

        {errorData.error === "too_far" && errorData.nearest_location && (
          <p className="text-sm text-slate-500 mb-2">
            {errorData.nearest_location} ({errorData.max_distance}m limit)
          </p>
        )}

        <div className="mt-8 space-y-3 w-full max-w-xs mx-auto">
          <button
            onClick={onRetry}
            className="w-full flex items-center justify-center gap-2 h-12 rounded-xl bg-indigo-600 text-white font-semibold text-base active:scale-95 transition-transform shadow-lg"
          >
            <RotateCcw className="h-5 w-5" />
            {t("mini_app.retry")}
          </button>

          <button
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 h-12 rounded-xl border border-slate-300 text-slate-600 font-medium text-base active:scale-95 transition-transform"
          >
            {t("mini_app.close")}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
