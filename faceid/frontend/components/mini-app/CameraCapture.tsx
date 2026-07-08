"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Camera, Loader2 } from "lucide-react";

interface CameraCaptureProps {
  onCapture: (blob: Blob) => void;
  onError: (error: string) => void;
}

const AUTO_CAPTURE_DELAY = 1500;
const DETECT_INTERVAL = 300;

type DetectorType = "native" | "blazeface" | "none";

export default function CameraCapture({ onCapture, onError }: CameraCaptureProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<any>(null);
  const detectLoopRef = useRef<number | null>(null);
  const stableStartRef = useRef<number | null>(null);
  const capturingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [flash, setFlash] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [progress, setProgress] = useState(0);
  const [detectorType, setDetectorType] = useState<DetectorType>("none");
  const [modelLoading, setModelLoading] = useState(true);

  // Detector ni yuklash — native yoki BlazeFace
  useEffect(() => {
    let cancelled = false;

    const initDetector = async () => {
      // 1. Native FaceDetector (Chrome/Android)
      if (typeof window !== "undefined" && "FaceDetector" in window) {
        try {
          detectorRef.current = new (window as any).FaceDetector({
            fastMode: true,
            maxDetectedFaces: 1,
          });
          if (!cancelled) {
            setDetectorType("native");
            setModelLoading(false);
          }
          return;
        } catch {}
      }

      // 2. BlazeFace fallback (iOS va boshqalar)
      try {
        const [tf, blazeface] = await Promise.all([
          import("@tensorflow/tfjs"),
          import("@tensorflow-models/blazeface"),
        ]);
        await tf.ready();
        const model = await blazeface.load();
        if (!cancelled) {
          detectorRef.current = model;
          setDetectorType("blazeface");
          setModelLoading(false);
        }
      } catch {
        if (!cancelled) {
          setDetectorType("none");
          setModelLoading(false);
        }
      }
    };

    initDetector();
    return () => { cancelled = true; };
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setReady(true);
      }
    } catch (err: any) {
      if (err.name === "NotAllowedError") {
        onError("camera_denied");
      } else {
        onError(err.message || "Camera error");
      }
    }
  }, [onError]);

  const stopCamera = useCallback(() => {
    if (detectLoopRef.current) {
      clearInterval(detectLoopRef.current);
      detectLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const capturePhoto = useCallback(async () => {
    if (!videoRef.current || capturingRef.current) return;

    capturingRef.current = true;
    setCapturing(true);
    setFlash(true);
    setTimeout(() => setFlash(false), 200);

    if (detectLoopRef.current) {
      clearInterval(detectLoopRef.current);
      detectLoopRef.current = null;
    }

    try {
      const video = videoRef.current;
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context failed");

      ctx.drawImage(video, 0, 0);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Blob creation failed"))),
          "image/jpeg",
          0.85
        );
      });

      stopCamera();
      onCapture(blob);
    } catch (err: any) {
      onError(err.message || "Capture error");
    } finally {
      setCapturing(false);
      capturingRef.current = false;
    }
  }, [stopCamera, onCapture, onError]);

  // Yuzni aniqlash loop
  useEffect(() => {
    if (!ready || detectorType === "none" || !detectorRef.current || capturing || modelLoading) return;

    const detector = detectorRef.current;

    const detectFace = async (): Promise<boolean> => {
      if (!videoRef.current) return false;

      if (detectorType === "native") {
        const faces = await detector.detect(videoRef.current);
        return faces.length > 0;
      }

      // BlazeFace
      const predictions = await detector.estimateFaces(videoRef.current, false);
      return predictions.length > 0;
    };

    detectLoopRef.current = window.setInterval(async () => {
      if (!videoRef.current || capturingRef.current) return;

      try {
        const found = await detectFace();

        if (found) {
          setFaceDetected(true);

          if (!stableStartRef.current) {
            stableStartRef.current = Date.now();
          }

          const elapsed = Date.now() - stableStartRef.current;
          const pct = Math.min((elapsed / AUTO_CAPTURE_DELAY) * 100, 100);
          setProgress(pct);

          if (elapsed >= AUTO_CAPTURE_DELAY) {
            capturePhoto();
          }
        } else {
          setFaceDetected(false);
          stableStartRef.current = null;
          setProgress(0);
        }
      } catch {
        // Detection xatosi — ignore
      }
    }, DETECT_INTERVAL);

    return () => {
      if (detectLoopRef.current) {
        clearInterval(detectLoopRef.current);
        detectLoopRef.current = null;
      }
    };
  }, [ready, detectorType, capturing, modelLoading, capturePhoto]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const autoSupported = detectorType !== "none";

  const ovalStroke = faceDetected
    ? `rgba(34, 197, 94, ${0.6 + progress * 0.004})`
    : "rgba(255, 255, 255, 0.6)";
  const ovalStrokeWidth = faceDetected ? 3 : 2;

  return (
    <div className="flex flex-col items-center justify-center h-full w-full relative">
      <div className="relative w-full max-w-sm aspect-[3/4] rounded-3xl overflow-hidden bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ transform: "scaleX(-1)" }}
        />

        {/* Oval overlay */}
        <div className="absolute inset-0 pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 300 400">
            <defs>
              <mask id="face-mask">
                <rect width="300" height="400" fill="white" />
                <ellipse cx="150" cy="175" rx="95" ry="125" fill="black" />
              </mask>
            </defs>
            <rect
              width="300"
              height="400"
              fill="rgba(0,0,0,0.5)"
              mask="url(#face-mask)"
            />
            <ellipse
              cx="150"
              cy="175"
              rx="95"
              ry="125"
              fill="none"
              stroke={ovalStroke}
              strokeWidth={ovalStrokeWidth}
              strokeDasharray={faceDetected ? "0" : "8 4"}
              className="transition-all duration-300"
            />
            {faceDetected && progress > 0 && (
              <ellipse
                cx="150"
                cy="175"
                rx="95"
                ry="125"
                fill="none"
                stroke="rgba(34, 197, 94, 0.9)"
                strokeWidth="4"
                strokeDasharray={`${(progress / 100) * 690} 690`}
                strokeLinecap="round"
                className="transition-all duration-200"
                style={{
                  transformOrigin: "150px 175px",
                  transform: "rotate(-90deg)",
                }}
              />
            )}
          </svg>
        </div>

        {/* Status tekst */}
        <div className="absolute bottom-4 left-0 right-0 text-center">
          {modelLoading && ready ? (
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-white/70" />
              <p className="text-white/70 text-sm font-medium drop-shadow-lg">
                {t("mini_app.model_loading", { defaultValue: "Yuz aniqlash yuklanmoqda..." })}
              </p>
            </div>
          ) : faceDetected ? (
            <p className="text-emerald-400 text-sm font-semibold drop-shadow-lg animate-pulse">
              {t("mini_app.face_detected")}
            </p>
          ) : (
            <p className="text-white/80 text-sm font-medium drop-shadow-lg">
              {autoSupported ? t("mini_app.camera_hint_auto") : t("mini_app.camera_hint")}
            </p>
          )}
        </div>

        {flash && (
          <div className="absolute inset-0 bg-white animate-pulse z-20" />
        )}
      </div>

      {/* Auto detect ishlamasa — manual tugma */}
      {!autoSupported && !modelLoading && (
        <div className="mt-8 flex items-center justify-center gap-6">
          <button
            onClick={capturePhoto}
            disabled={!ready || capturing}
            className="relative h-20 w-20 rounded-full bg-white shadow-lg active:scale-95 transition-transform disabled:opacity-50 flex items-center justify-center"
          >
            <div className="h-16 w-16 rounded-full border-4 border-indigo-600 flex items-center justify-center">
              <Camera className="h-7 w-7 text-indigo-600" />
            </div>
          </button>
        </div>
      )}

      {/* Avtomatik rejim statusi */}
      {autoSupported && ready && !modelLoading && (
        <div className="mt-6 text-center">
          <p className="text-xs text-slate-400">
            {t("mini_app.auto_capture_hint")}
          </p>
        </div>
      )}
    </div>
  );
}
