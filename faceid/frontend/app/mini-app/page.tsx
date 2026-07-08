"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { ScanFace, MapPin, Loader2, LogIn, LogOut } from "lucide-react";
import { useTelegram } from "@/components/mini-app/TelegramProvider";
import CameraCapture from "@/components/mini-app/CameraCapture";
import ResultScreen from "@/components/mini-app/ResultScreen";

type AppState =
  | "loading"
  | "idle"
  | "camera"
  | "submitting"
  | "success"
  | "error";

type AttendanceType = "in" | "out";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function MiniAppPage() {
  const { t } = useTranslation();
  const { user, initDataRaw, isLoading, error: authError, haptic, close } = useTelegram();

  const [state, setState] = useState<AppState>("loading");
  const [attendanceType, setAttendanceType] = useState<AttendanceType>("in");
  const [resultData, setResultData] = useState<any>(null);

  // Lokatsiya — oldindan so'rov
  const locationRef = useRef<{ latitude: number; longitude: number } | null>(null);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        locationRef.current = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
      },
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  }, []);

  // Auth holatini kuzatish
  useEffect(() => {
    if (isLoading) {
      setState("loading");
    } else if (authError) {
      setState("error");
      setResultData({
        error: authError === "not_registered" ? "not_registered" : authError === "not_worker" ? "not_worker" : "auth_error",
        message:
          authError === "not_registered"
            ? t("mini_app.error_not_registered")
            : authError === "not_worker"
            ? t("mini_app.error_not_worker")
            : authError,
      });
    } else if (user) {
      setState("idle");
      requestLocation();
    }
  }, [isLoading, authError, user, t, requestLocation]);

  const handleSelectType = (type: AttendanceType) => {
    setAttendanceType(type);
    setState("camera");
    haptic.impact("medium");
  };

  const handleCameraError = (error: string) => {
    setState("error");
    haptic.notification("error");
    setResultData({
      error: "camera_error",
      message:
        error === "camera_denied"
          ? t("mini_app.error_camera_denied")
          : error,
    });
  };

  const handleCapture = async (blob: Blob) => {
    setState("submitting");
    haptic.impact("heavy");

    try {
      // Lokatsiyani olish
      let location = locationRef.current;

      if (!location) {
        location = await new Promise<{ latitude: number; longitude: number }>(
          (resolve, reject) => {
            navigator.geolocation.getCurrentPosition(
              (pos) =>
                resolve({
                  latitude: pos.coords.latitude,
                  longitude: pos.coords.longitude,
                }),
              (err) => reject(err),
              { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
            );
          }
        );
      }

      if (!location) {
        setState("error");
        haptic.notification("error");
        setResultData({
          error: "location_error",
          message: t("mini_app.error_location_denied"),
        });
        return;
      }

      // API ga yuborish
      const formData = new FormData();
      formData.append("photo", blob, "selfie.jpg");
      formData.append("latitude", location.latitude.toString());
      formData.append("longitude", location.longitude.toString());
      formData.append("init_data", initDataRaw);
      formData.append("attendance_type", attendanceType);

      const res = await fetch(`${API_URL}/api/v1/attendance/verify`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (data.success) {
        setState("success");
        haptic.notification("success");
        setResultData({ ...data, attendance_type: attendanceType });
      } else {
        setState("error");
        haptic.notification("error");
        setResultData(data);
      }
    } catch (err: any) {
      setState("error");
      haptic.notification("error");

      if (err.code === 1) {
        setResultData({
          error: "location_denied",
          message: t("mini_app.error_location_denied"),
        });
      } else {
        setResultData({
          error: "network",
          message: t("mini_app.error_network"),
        });
      }
    }
  };

  const handleRetry = () => {
    setResultData(null);
    setState("idle");
    locationRef.current = null;
    requestLocation();
  };

  const handleClose = () => {
    close();
  };

  return (
    <div className="h-full flex flex-col">
      <AnimatePresence mode="wait">
        {/* LOADING */}
        {state === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center gap-4"
          >
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
            <p className="text-sm" style={{ color: "var(--tg-theme-hint-color, #94a3b8)" }}>
              {t("mini_app.loading")}
            </p>
          </motion.div>
        )}

        {/* IDLE — Keldi/Ketdi tanlash */}
        {state === "idle" && user && (
          <motion.div
            key="idle"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex-1 flex flex-col items-center justify-center px-6"
          >
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 h-20 w-20 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200">
                <ScanFace className="h-10 w-10 text-white" />
              </div>
              <h1 className="text-2xl font-bold mb-1">
                {t("mini_app.greeting", { name: user.full_name })}
              </h1>
              <p
                className="text-sm flex items-center justify-center gap-1"
                style={{ color: "var(--tg-theme-hint-color, #94a3b8)" }}
              >
                <MapPin className="h-3.5 w-3.5" />
                {t("mini_app.company", { company: user.company_name })}
              </p>
            </div>

            <div className="w-full max-w-xs space-y-3">
              {/* Keldi tugmasi */}
              <button
                onClick={() => handleSelectType("in")}
                className="w-full flex items-center justify-center gap-3 h-14 rounded-2xl font-semibold text-lg active:scale-95 transition-transform shadow-lg"
                style={{
                  backgroundColor: "var(--tg-theme-button-color, #16a34a)",
                  color: "var(--tg-theme-button-text-color, #ffffff)",
                }}
              >
                <LogIn className="h-6 w-6" />
                {t("mini_app.btn_check_in")}
              </button>

              {/* Ketdi tugmasi */}
              <button
                onClick={() => handleSelectType("out")}
                className="w-full flex items-center justify-center gap-3 h-14 rounded-2xl font-semibold text-lg active:scale-95 transition-transform shadow-lg"
                style={{
                  backgroundColor: "#dc2626",
                  color: "#ffffff",
                }}
              >
                <LogOut className="h-6 w-6" />
                {t("mini_app.btn_check_out")}
              </button>
            </div>
          </motion.div>
        )}

        {/* CAMERA */}
        {state === "camera" && (
          <motion.div
            key="camera"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col"
          >
            <div className="px-4 py-3 text-center">
              <h2 className="text-lg font-bold">
                {t("mini_app.camera_title")}
              </h2>
              <p className="text-sm mt-1" style={{ color: attendanceType === "in" ? "#16a34a" : "#dc2626" }}>
                {attendanceType === "in" ? t("mini_app.type_check_in") : t("mini_app.type_check_out")}
              </p>
            </div>
            <div className="flex-1 px-4 pb-8">
              <CameraCapture
                onCapture={handleCapture}
                onError={handleCameraError}
              />
            </div>
          </motion.div>
        )}

        {/* SUBMITTING */}
        {state === "submitting" && (
          <motion.div
            key="submitting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center gap-4"
          >
            <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
            <p className="text-base font-medium">{t("mini_app.verifying")}</p>
            <p
              className="text-sm"
              style={{ color: "var(--tg-theme-hint-color, #94a3b8)" }}
            >
              {t("mini_app.submitting")}
            </p>
          </motion.div>
        )}

        {/* SUCCESS */}
        {state === "success" && resultData && (
          <motion.div
            key="success"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1"
          >
            <ResultScreen
              type="success"
              data={resultData}
              onRetry={handleRetry}
              onClose={handleClose}
            />
          </motion.div>
        )}

        {/* ERROR */}
        {state === "error" && resultData && (
          <motion.div
            key="error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1"
          >
            <ResultScreen
              type="error"
              data={resultData}
              onRetry={handleRetry}
              onClose={handleClose}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
