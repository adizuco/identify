"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

interface TelegramUser {
  id: number;
  telegram_id: number;
  full_name: string;
  company_id: number;
  company_name: string;
  company_radius: number;
}

interface TelegramContextType {
  user: TelegramUser | null;
  initDataRaw: string;
  isLoading: boolean;
  error: string | null;
  colorScheme: "light" | "dark";
  haptic: {
    impact: (style?: string) => void;
    notification: (type: string) => void;
  };
  close: () => void;
}

const TelegramContext = createContext<TelegramContextType>({
  user: null,
  initDataRaw: "",
  isLoading: true,
  error: null,
  colorScheme: "light",
  haptic: { impact: () => {}, notification: () => {} },
  close: () => {},
});

export const useTelegram = () => useContext(TelegramContext);

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function TelegramProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [initDataRaw, setInitDataRaw] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [colorScheme, setColorScheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const init = async () => {
      try {
        const tg = (window as any).Telegram?.WebApp;
        if (!tg) {
          setError("Telegram WebApp topilmadi. Iltimos, Telegram orqali oching.");
          setIsLoading(false);
          return;
        }

        // SDK ni boshlash
        tg.ready();
        tg.expand();

        // Tema
        setColorScheme(tg.colorScheme || "light");

        // initData
        const rawData = tg.initData;
        if (!rawData) {
          setError("Telegram autentifikatsiya ma'lumotlari topilmadi");
          setIsLoading(false);
          return;
        }
        setInitDataRaw(rawData);

        // Backend dan foydalanuvchini tekshirish
        const formData = new FormData();
        formData.append("init_data", rawData);

        const res = await fetch(`${API_URL}/api/v1/auth/telegram`, {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (res.status === 404) {
            setError("not_registered");
          } else if (res.status === 403) {
            setError("not_worker");
          } else {
            setError(data.detail || "Autentifikatsiya xatosi");
          }
          setIsLoading(false);
          return;
        }

        const data = await res.json();
        if (data.success && data.user) {
          setUser(data.user);
        } else {
          setError("Foydalanuvchi topilmadi");
        }
      } catch (err: any) {
        setError(err.message || "Xatolik yuz berdi");
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, []);

  const haptic = {
    impact: (style = "medium") => {
      try {
        const tg = (window as any).Telegram?.WebApp;
        tg?.HapticFeedback?.impactOccurred(style);
      } catch {}
    },
    notification: (type: string) => {
      try {
        const tg = (window as any).Telegram?.WebApp;
        tg?.HapticFeedback?.notificationOccurred(type);
      } catch {}
    },
  };

  const close = () => {
    try {
      const tg = (window as any).Telegram?.WebApp;
      tg?.close();
    } catch {}
  };

  return (
    <TelegramContext.Provider
      value={{ user, initDataRaw, isLoading, error, colorScheme, haptic, close }}
    >
      {children}
    </TelegramContext.Provider>
  );
}
