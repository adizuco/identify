"use client";

import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { motion, type Variants } from "framer-motion";
import Link from "next/link";
import {
  ScanFace,
  MapPin,
  BarChart3,
  Bot,
  Building2,
  FileText,
  UserPlus,
  ImagePlus,
  PlayCircle,
  ArrowRight,
  ArrowUpRight,
  Sun,
  Moon,
  Globe,
  Shield,
  Menu,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import "@/lib/i18n";

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.08,
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
    },
  }),
};

const stagger: Variants = {
  visible: { transition: { staggerChildren: 0.08 } },
};

const navLinks = [
  { id: "features", key: "features" },
  { id: "how-it-works", key: "how_it_works" },
  { id: "stats", key: "stats" },
];

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  // Shrink / solidify the navbar after a little scroll.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll-spy: highlight the nav link whose section is centered in the viewport.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    navLinks.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [mounted]);

  const languages = [
    { code: "uz", label: "O'zbek", flag: "\u{1F1FA}\u{1F1FF}" },
    { code: "en", label: "English", flag: "\u{1F1EC}\u{1F1E7}" },
    { code: "ru", label: "Русский", flag: "\u{1F1F7}\u{1F1FA}" },
  ];

  const currentLang = languages.find((l) => l.code === i18n.language) || languages[0];

  const features = [
    { icon: ScanFace, key: "face_id" },
    { icon: MapPin, key: "geolocation" },
    { icon: BarChart3, key: "dashboard" },
    { icon: Bot, key: "telegram" },
    { icon: Building2, key: "multi_tenant" },
    { icon: FileText, key: "reports" },
  ];

  const steps = [
    { icon: UserPlus, key: "step1" },
    { icon: ImagePlus, key: "step2" },
    { icon: PlayCircle, key: "step3" },
  ];

  const stats = [
    { value: "99.7%", key: "accuracy" },
    { value: "<1s", key: "speed" },
    { value: "24/7", key: "uptime" },
  ];

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-[#0a0a0f]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="font-body min-h-screen bg-white text-slate-900 antialiased transition-colors dark:bg-[#0a0a0f] dark:text-white">
      {/* ───────────────────────── Navbar ───────────────────────── */}
      <nav
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-white/5 dark:bg-[#0a0a0f]/85"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-indigo-600 shadow-sm shadow-indigo-600/30">
              <ScanFace className="h-4 w-4 text-white" />
            </span>
            <span className="font-display text-[19px] font-bold tracking-tight">
              Identify
            </span>
          </Link>

          {/* Centered nav links with sliding active underline */}
          <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex">
            {navLinks.map((link) => {
              const active = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={() => setActiveSection(link.id)}
                  className={`relative px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  {t(`landing.nav.${link.key}`)}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute -bottom-px left-3 right-3 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400"
                    />
                  )}
                </a>
              );
            })}
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-1.5">
            {/* Language */}
            <div className="relative">
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
              >
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                {currentLang.code.toUpperCase()}
              </button>
              {langOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setLangOpen(false)} />
                  <div className="absolute right-0 z-50 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-[#13131a]">
                    {languages.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => {
                          i18n.changeLanguage(lang.code);
                          setLangOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                          i18n.language === lang.code
                            ? "bg-indigo-50 font-medium text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400"
                            : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5"
                        }`}
                      >
                        <span>{lang.flag}</span>
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Theme toggle */}
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
              className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
            >
              {theme === "dark" ? (
                <Moon className="h-4 w-4 text-indigo-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
            </button>

            {/* Login CTA */}
            <Link
              href="/dashboard"
              className="hidden items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/30 transition-all hover:bg-indigo-700 active:scale-95 sm:inline-flex"
            >
              {t("landing.nav.login")}
              <ArrowUpRight className="h-4 w-4" />
            </Link>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-700 dark:border-white/10 dark:text-slate-300 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200/70 bg-white/95 px-5 py-4 backdrop-blur-xl dark:border-white/5 dark:bg-[#0a0a0f]/95 md:hidden">
            <div className="space-y-1">
              {navLinks.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={() => {
                    setActiveSection(link.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                    activeSection === link.id
                      ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400"
                      : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-white/5"
                  }`}
                >
                  {t(`landing.nav.${link.key}`)}
                </a>
              ))}
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                {t("landing.nav.login")}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="relative overflow-hidden px-5 pb-24 pt-36 sm:pb-28 sm:pt-44">
        {/* Atmospheric glow "stage" */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-24 -z-0 h-[560px] w-[min(1080px,94vw)] -translate-x-1/2"
        >
          <div className="absolute inset-0 rounded-[56px] bg-gradient-to-b from-indigo-50 via-white to-white [mask-image:radial-gradient(120%_85%_at_50%_28%,#000,transparent_72%)] dark:from-indigo-500/[0.07] dark:via-transparent dark:to-transparent" />
          <div className="absolute left-1/2 top-[44%] h-[360px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] bg-[radial-gradient(closest-side,rgba(99,102,241,0.42),rgba(139,92,246,0.16)_55%,transparent)] blur-[64px] dark:bg-[radial-gradient(closest-side,rgba(99,102,241,0.45),rgba(139,92,246,0.2)_55%,transparent)]" />
        </div>

        <motion.div
          initial="hidden"
          animate="visible"
          variants={stagger}
          className="relative z-10 mx-auto max-w-3xl text-center"
        >
          {/* Announcement pill */}
          <motion.div variants={fadeUp} custom={0}>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/70 px-3.5 py-1.5 text-sm font-medium text-slate-600 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-500 opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-indigo-600" />
              </span>
              {t("landing.hero.badge")}
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </span>
          </motion.div>

          {/* Two-tone headline */}
          <motion.h1
            variants={fadeUp}
            custom={1}
            className="font-display mt-7 text-[2.6rem] font-bold leading-[1.05] tracking-tight sm:text-6xl"
          >
            <span className="text-indigo-600 dark:text-indigo-400">
              {t("landing.hero.title_highlight")}
            </span>{" "}
            <span className="text-slate-900 dark:text-white">
              {t("landing.hero.title_rest")}
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            variants={fadeUp}
            custom={2}
            className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-500 dark:text-slate-400 sm:text-lg"
          >
            {t("landing.hero.description")}
          </motion.p>

          {/* CTAs */}
          <motion.div
            variants={fadeUp}
            custom={3}
            className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <a
              href="https://t.me/AIdeveloper7"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-700 hover:shadow-indigo-600/40 active:scale-95 sm:w-auto"
            >
              {t("landing.hero.cta")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
            <a
              href="#features"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3.5 text-sm font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-95 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 sm:w-auto"
            >
              {t("landing.hero.learn_more")}
            </a>
          </motion.div>
        </motion.div>
      </section>

      {/* ───────────────────────── Features ───────────────────────── */}
      <section id="features" className="scroll-mt-24 px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.4 }}
            variants={stagger}
            className="mx-auto max-w-2xl text-center"
          >
            <motion.p
              variants={fadeUp}
              custom={0}
              className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400"
            >
              {t("landing.nav.features")}
            </motion.p>
            <motion.h2
              variants={fadeUp}
              custom={1}
              className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-[2.5rem]"
            >
              {t("landing.features.title")}
            </motion.h2>
            <motion.p
              variants={fadeUp}
              custom={2}
              className="mt-4 text-base leading-relaxed text-slate-500 dark:text-slate-400"
            >
              {t("landing.features.subtitle")}
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            variants={stagger}
            className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {features.map((feature, i) => (
              <motion.div
                key={feature.key}
                variants={fadeUp}
                custom={i}
                className="group rounded-2xl border border-slate-200/80 bg-white p-7 transition-all duration-300 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-500/5 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-indigo-500/30"
              >
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/10 dark:text-indigo-400">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display mt-5 text-lg font-semibold">
                  {t(`landing.features.${feature.key}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {t(`landing.features.${feature.key}.description`)}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ───────────────────────── How it works ───────────────────────── */}
      <section id="how-it-works" className="scroll-mt-24 px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.4 }}
            variants={stagger}
            className="mx-auto max-w-2xl text-center"
          >
            <motion.p
              variants={fadeUp}
              custom={0}
              className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400"
            >
              {t("landing.nav.how_it_works")}
            </motion.p>
            <motion.h2
              variants={fadeUp}
              custom={1}
              className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-[2.5rem]"
            >
              {t("landing.how_it_works.title")}
            </motion.h2>
            <motion.p
              variants={fadeUp}
              custom={2}
              className="mt-4 text-base leading-relaxed text-slate-500 dark:text-slate-400"
            >
              {t("landing.how_it_works.subtitle")}
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={stagger}
            className="relative mt-16 grid grid-cols-1 gap-10 md:grid-cols-3"
          >
            {/* connecting line */}
            <div className="absolute left-[16%] right-[16%] top-7 hidden border-t border-dashed border-slate-200 dark:border-white/10 md:block" />
            {steps.map((step, i) => (
              <motion.div
                key={step.key}
                variants={fadeUp}
                custom={i}
                className="relative text-center"
              >
                <div className="relative z-10 mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-slate-200/80 bg-white text-indigo-600 shadow-sm dark:border-white/10 dark:bg-[#13131a] dark:text-indigo-400">
                  <step.icon className="h-6 w-6" />
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                </div>
                <h3 className="font-display mt-5 text-lg font-semibold">
                  {t(`landing.how_it_works.${step.key}.title`)}
                </h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {t(`landing.how_it_works.${step.key}.description`)}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ───────────────────────── Stats ───────────────────────── */}
      <section id="stats" className="scroll-mt-24 px-5 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={stagger}
            className="overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]"
          >
            <div className="grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {stats.map((stat, i) => (
                <motion.div
                  key={stat.key}
                  variants={fadeUp}
                  custom={i}
                  className="px-8 py-10 text-center"
                >
                  <div className="font-display text-4xl font-bold tracking-tight text-indigo-600 dark:text-indigo-400 sm:text-5xl">
                    {stat.value}
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                    {t(`landing.stats.${stat.key}`)}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ───────────────────────── CTA ───────────────────────── */}
      <section className="px-5 py-20 sm:py-28">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          variants={stagger}
          className="relative mx-auto max-w-5xl overflow-hidden rounded-[28px] bg-[#0c0c14] px-8 py-16 text-center sm:px-16 sm:py-20"
        >
          {/* corner glow */}
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(99,102,241,0.55),transparent)] blur-2xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(139,92,246,0.4),transparent)] blur-2xl"
          />
          <motion.div variants={fadeUp} custom={0} className="relative">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/5 text-indigo-300 mx-auto">
              <Shield className="h-6 w-6" />
            </span>
            <h2 className="font-display mx-auto mt-6 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {t("landing.cta.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-slate-400">
              {t("landing.cta.description")}
            </p>
            <a
              href="https://t.me/AIdeveloper7"
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-slate-900 shadow-lg transition-all hover:bg-slate-100 active:scale-95"
            >
              {t("landing.cta.button")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </motion.div>
        </motion.div>
      </section>

      {/* ───────────────────────── Footer ───────────────────────── */}
      <footer className="border-t border-slate-200/70 px-5 py-10 dark:border-white/5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 sm:flex-row">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-indigo-600">
              <ScanFace className="h-4 w-4 text-white" />
            </span>
            <span className="font-display text-base font-bold tracking-tight">Identify</span>
          </Link>

          <div className="flex items-center gap-6 text-sm text-slate-500 dark:text-slate-400">
            <a
              href="https://t.me/AIdeveloper7"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Telegram
            </a>
            <a
              href="mailto:info@identify.uz"
              className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              info@identify.uz
            </a>
          </div>

          <p className="text-sm text-slate-400 dark:text-slate-500">
            &copy; {new Date().getFullYear()} Identify. {t("landing.footer.rights")}
          </p>
        </div>
      </footer>
    </div>
  );
}
