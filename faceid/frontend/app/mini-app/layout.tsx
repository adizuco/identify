"use client";

import { useEffect, useState } from "react";
import TelegramProvider from "@/components/mini-app/TelegramProvider";
import "@/lib/i18n";

export default function MiniAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className="flex items-center justify-center bg-white"
        style={{ height: "100dvh" }}
      >
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <TelegramProvider>
      <div
        className="bg-white text-slate-900 overflow-hidden"
        style={{
          height: "100dvh",
          backgroundColor: "var(--tg-theme-bg-color, #ffffff)",
          color: "var(--tg-theme-text-color, #1e293b)",
        }}
      >
        {children}
      </div>
    </TelegramProvider>
  );
}
