import assets from '../config/assets';
import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Lightbulb,
  Menu,
  Moon,
  Rocket,
  Sun,
  UsersRound,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const principles = [
  ['01', 'CURIOSITY', 'Begin by noticing what others overlook.', '#bd6c45', Lightbulb],
  ['02', 'COLLABORATION', 'Build beside people who sharpen the idea.', '#bd845c', UsersRound],
  ['03', 'COURAGE', 'Take the work beyond the comfort zone.', '#8b5a43', Rocket],
];

const backgroundVideos = {
  night: assets.backdropNightVideo,
  day: assets.backdropDayVideo,
};
const mobileBackgroundImages = {
  night: assets.backdropNightImage,
  day: assets.backdropDayImage,
};
const logoExtrusionDepths = Array.from({ length: 25 }, (_, index) => index - 12);

export default function UiPreview() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [themeMode, setThemeMode] = useState('night');
  const shouldReduceMotion = useReducedMotion();
  const logoRotateX = useMotionValue(11);
  const logoRotateY = useMotionValue(-17);
  const logoDrag = useRef(null);
  const backgroundVideoRefs = useRef({});
  const { pathname } = useLocation();

  useEffect(() => {
    Object.entries(backgroundVideoRefs.current).forEach(([mode, video]) => {
      if (!video) return;
      if (mode === themeMode) {
        const playPromise = video.play();
        if (playPromise) playPromise.catch(() => {});
      } else {
        video.pause();
      }
    });
  }, [themeMode]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleLogoPointerMove = (event) => {
      const drag = logoDrag.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - drag.x;
      const deltaY = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      logoRotateY.set(logoRotateY.get() + deltaX * 0.8);
      logoRotateX.set(Math.max(-55, Math.min(55, logoRotateX.get() - deltaY * 0.6)));
    };
    const finishLogoDrag = (event) => {
      if (logoDrag.current?.pointerId === event.pointerId) logoDrag.current = null;
    };

    window.addEventListener('pointermove', handleLogoPointerMove);
    window.addEventListener('pointerup', finishLogoDrag);
    window.addEventListener('pointercancel', finishLogoDrag);
    return () => {
      window.removeEventListener('pointermove', handleLogoPointerMove);
      window.removeEventListener('pointerup', finishLogoDrag);
      window.removeEventListener('pointercancel', finishLogoDrag);
    };
  }, [logoRotateX, logoRotateY]);

  return (
    <div className={`preview-page relative min-h-screen overflow-hidden ${themeMode === 'night' ? 'bg-[#211a16] text-[#fff8f1]' : 'bg-[#d8c6af] text-[#211a16]'}`}>
      <header className={`fixed inset-x-4 top-4 z-50 mx-auto flex max-w-[88rem] items-center justify-between rounded-full border px-5 py-2.5 backdrop-blur-xl transition-all duration-300 sm:inset-x-8 sm:px-7 lg:inset-x-12 ${
        isScrolled
          ? 'border-white/20 bg-[#171815]/90 shadow-[0_16px_50px_rgba(0,0,0,.28)]'
          : 'border-white/15 bg-[#171815]/45 shadow-[0_12px_40px_rgba(0,0,0,.12)]'
      }`}>
        <Link to="/" className="flex items-center gap-3" aria-label="E-Cell DAV Jalandhar home">
          <img src={assets.logo} alt="E-Cell DAV Jalandhar" className="h-12 w-12 object-contain" />
          <div>
            <p className="text-lg font-black leading-none tracking-tight text-white">E-CELL</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.29em] text-[#f1b58b]">DAV Jalandhar</p>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-5 text-[10px] font-bold uppercase tracking-[0.2em] md:flex">
          {[
            ['Home', '/'],
            ['About', '/about'],
            ['Events', '/events'],
            ['Achievements', '/achievements'],
            ['Team', '/team'],
          ].map(([label, path]) => {
            const isActive = path === '/'
              ? pathname === '/'
              : pathname.startsWith(path);
            return (
              <Link
                key={path}
                to={path}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 transition ${
                  isActive ? 'font-extrabold text-[#f1b58b]' : 'text-white/75 hover:text-[#f1b58b]'
                }`}
              >
                {label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full bg-[#f1b58b]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => setThemeMode((mode) => (mode === 'night' ? 'day' : 'night'))}
            className="grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
            aria-label={themeMode === 'night' ? 'Switch to day mode' : 'Switch to night mode'}
            title={themeMode === 'night' ? 'Day mode' : 'Night mode'}
          >
            {themeMode === 'night' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link
            to="/join"
            className="group inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-md transition hover:-translate-y-1 hover:bg-[#bd6c45]"
          >
            Join E-Cell
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className="grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md sm:hidden"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={() => setThemeMode((mode) => (mode === 'night' ? 'day' : 'night'))}
          className="absolute right-[4.25rem] grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md sm:hidden"
          aria-label={themeMode === 'night' ? 'Switch to day mode' : 'Switch to night mode'}
          title={themeMode === 'night' ? 'Day mode' : 'Night mode'}
        >
          {themeMode === 'night' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute left-5 right-5 top-[78px] rounded-[1.5rem] border border-white/15 bg-[#211a16]/95 p-3 text-white shadow-[0_20px_60px_rgba(0,0,0,.3)] backdrop-blur-xl sm:hidden"
          >
            {[
              ['About', '/about'],
              ['Events', '/events'],
              ['Achievements', '/achievements'],
              ['Team', '/team'],
            ].map(([label, path]) => (
              <Link
                key={path}
                to={path}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-sm font-bold uppercase tracking-[0.12em] transition hover:bg-white/10"
              >
                {label}
              </Link>
            ))}
            <Link
              to="/join"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 flex items-center justify-between rounded-xl bg-[#1b1831] px-4 py-3 text-sm font-bold text-white"
            >
              Join E-Cell
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.nav>
        )}
      </header>

      <main>
        <section className="relative isolate flex min-h-[100svh] items-center overflow-hidden bg-[#171815] px-5 pb-20 pt-28 sm:px-8 sm:pt-32 lg:px-12">
          <img
            key={`mobile-${themeMode}`}
            src={mobileBackgroundImages[themeMode]}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 h-full w-full object-cover md:hidden"
          />
          {Object.entries(backgroundVideos).map(([mode, src]) => (
            <video
              key={mode}
              ref={(video) => {
                backgroundVideoRefs.current[mode] = video;
              }}
              className={`absolute inset-0 -z-20 hidden h-full w-full object-cover transition-opacity duration-700 md:block ${
                themeMode === mode ? 'opacity-100' : 'opacity-0'
              }`}
              src={src}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              onCanPlay={() => {
                if (mode === themeMode) {
                  const playPromise = backgroundVideoRefs.current[mode]?.play();
                  if (playPromise) playPromise.catch(() => {});
                }
              }}
              aria-hidden="true"
              style={{
                filter: mode === 'night'
                  ? 'brightness(1.06) saturate(1.12) contrast(1.03)'
                  : 'brightness(1.12) saturate(1.04) contrast(1)',
                transform: 'translateZ(0) scale(1.001)',
                backfaceVisibility: 'hidden',
                willChange: 'opacity, transform',
                pointerEvents: 'none',
              }}
            />
          ))}
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(13,17,15,.26)_0%,rgba(13,17,15,.12)_50%,rgba(13,17,15,.02)_100%)]" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(13,17,15,.26)_0%,transparent_55%,rgba(13,17,15,.04)_100%)]" />

          <div className="relative mx-auto grid w-full max-w-[88rem] items-end gap-10 py-10 sm:gap-12 lg:grid-cols-12 lg:gap-16">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="min-w-0 lg:col-span-8"
            >
              <div className="mb-7 flex flex-wrap items-center gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/85 sm:gap-3 sm:text-[10px] sm:tracking-[0.24em]">
                <span className="h-px w-8 bg-[#f1b58b]" />
                <span>DAV Jalandhar</span>
                <span className="text-white/40">/</span>
                <span>Entrepreneurship Cell</span>
              </div>

              <h1 className="hero-headline max-w-5xl font-serif text-[clamp(2.7rem,8vw,4.5rem)] font-medium leading-[0.96] tracking-[-0.055em] text-white sm:text-7xl lg:text-[6.6rem]">
                Turn your
                <br />
                <span className="hero-what-if">what if</span> into
                <br />
                what&apos;s next.
              </h1>

              <p className="hero-copy mt-7 max-w-lg text-sm leading-6 text-white/80 sm:text-base sm:leading-7">
                A community for curious minds to test ideas, build ventures and make a real-world impact.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
                <Link
                  to="/events"
                  className="group inline-flex items-center gap-4 rounded-full bg-[#f1b58b] px-6 py-3.5 text-sm font-bold text-[#211a16] shadow-[0_15px_40px_rgba(0,0,0,.2)] transition hover:-translate-y-1 hover:bg-white"
                >
                  Explore E-Cell
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/join"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-white/90 transition hover:text-[#f1b58b]"
                >
                  Join the community <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.35 }}
                className="mt-10 flex max-w-md items-center gap-7 border-t border-white/20 pt-5 lg:hidden"
                aria-label="E-Cell community highlights"
              >
                <div>
                  <p className="font-serif text-3xl leading-none">500<span className="text-[#f1b58b]">+</span></p>
                  <p className="mt-2 text-[10px] text-white/65 sm:text-xs">Curious minds</p>
                </div>
                <span className="h-10 w-px bg-white/20" aria-hidden="true" />
                <div>
                  <p className="font-serif text-3xl leading-none">20<span className="text-[#f1b58b]">+</span></p>
                  <p className="mt-2 text-[10px] text-white/65 sm:text-xs">Events & experiences</p>
                </div>
              </motion.div>
            </motion.div>

            <motion.aside
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative hidden min-h-[26rem] items-center justify-center text-white lg:col-span-4 lg:flex lg:-translate-y-6"
              aria-label="E-Cell community"
            >
              <div className="flex flex-col items-center">
                <div className="relative grid h-[21rem] w-[21rem] max-w-full place-items-center [perspective:1100px]">
                  <div className="hero-logo-stage-glow" aria-hidden="true" />
                  <div className="hero-logo-glass-ring" aria-hidden="true" />
                  <div className="hero-logo-floor-reflection" aria-hidden="true" />
                  <div className="hero-logo-orbital-ring hero-logo-orbital-ring-one" aria-hidden="true">
                    <span className="hero-logo-metal-ball hero-logo-metal-ball-one" />
                    <span className="hero-logo-metal-ball hero-logo-metal-ball-two" />
                  </div>
                  <div className="hero-logo-orbital-ring hero-logo-orbital-ring-two" aria-hidden="true">
                    <span className="hero-logo-metal-ball hero-logo-metal-ball-three" />
                  </div>
                  <div className="hero-logo-orbital-ring hero-logo-orbital-ring-front hero-logo-orbital-ring-one-front" aria-hidden="true">
                    <span className="hero-logo-metal-ball hero-logo-metal-ball-four" />
                  </div>
                  <div className="hero-logo-orbital-ring hero-logo-orbital-ring-front hero-logo-orbital-ring-two-front" aria-hidden="true">
                    <span className="hero-logo-metal-ball hero-logo-metal-ball-five" />
                  </div>
                  <div
                    className="absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(241,181,139,.24)_0%,rgba(241,181,139,.08)_42%,transparent_72%)] blur-xl"
                    aria-hidden="true"
                  />
                  <svg
                    className="hero-saturn-ring hero-saturn-ring-back"
                    viewBox="0 0 400 220"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="saturn-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#8f542c" stopOpacity=".92" />
                        <stop offset="20%" stopColor="#ffd39a" stopOpacity=".98" />
                        <stop offset="48%" stopColor="#d97835" stopOpacity=".96" />
                        <stop offset="72%" stopColor="#fff0cf" stopOpacity=".98" />
                        <stop offset="100%" stopColor="#9d572d" stopOpacity=".88" />
                      </linearGradient>
                      <radialGradient id="orbit-planet-gradient" cx="30%" cy="25%" r="75%">
                        <stop offset="0%" stopColor="#fff4d8" />
                        <stop offset="42%" stopColor="#f1b58b" />
                        <stop offset="78%" stopColor="#bd6c45" />
                        <stop offset="100%" stopColor="#573728" />
                      </radialGradient>
                      <radialGradient id="orbit-moon-gradient" cx="30%" cy="25%" r="75%">
                        <stop offset="0%" stopColor="#fff8e8" />
                        <stop offset="48%" stopColor="#55d6c2" />
                        <stop offset="100%" stopColor="#185c72" />
                      </radialGradient>
                      <radialGradient id="orbit-second-planet-gradient" cx="30%" cy="25%" r="75%">
                        <stop offset="0%" stopColor="#f8eaff" />
                        <stop offset="45%" stopColor="#a78bfa" />
                        <stop offset="80%" stopColor="#6650b5" />
                        <stop offset="100%" stopColor="#312354" />
                      </radialGradient>
                      <radialGradient id="orbit-second-moon-gradient" cx="30%" cy="25%" r="75%">
                        <stop offset="0%" stopColor="#fffbd7" />
                        <stop offset="48%" stopColor="#b6e36c" />
                        <stop offset="100%" stopColor="#52733e" />
                      </radialGradient>
                    </defs>
                    <ellipse cx="200" cy="110" rx="194" ry="83" fill="none" stroke="url(#saturn-ring-gradient)" strokeOpacity=".9" strokeWidth="2.8" />
                    <ellipse cx="200" cy="110" rx="190" ry="80" fill="none" stroke="#fff7eb" strokeOpacity=".68" strokeWidth="1" />
                    <ellipse cx="200" cy="110" rx="177" ry="70" fill="none" stroke="#171815" strokeOpacity=".34" strokeWidth="2" />
                    <ellipse cx="200" cy="110" rx="177" ry="70" fill="none" stroke="#f6e5cd" strokeOpacity=".78" strokeWidth="1.2" />
                    <ellipse cx="200" cy="110" rx="160" ry="59" fill="none" stroke="#fff2dc" strokeOpacity=".76" strokeWidth="1.8" />
                    {shouldReduceMotion === false && (
                      <>
                        <g>
                          <animateMotion
                            dur="28s"
                            repeatCount="indefinite"
                            calcMode="linear"
                            keyPoints="0;1;0"
                            keyTimes="0;0.5;1"
                            path="M 200 27 A 194 83 0 0 1 394 110 A 194 83 0 0 1 200 193 A 194 83 0 0 1 6 110 A 194 83 0 0 1 200 27"
                          />
                          <ellipse cx="0" cy="0" rx="12" ry="4.5" transform="rotate(-18)" fill="none" stroke="#f6e5cd" strokeOpacity=".85" strokeWidth="1" />
                          <circle cx=".7" cy="1" r="7.1" fill="#211a16" fillOpacity=".48" />
                          <circle r="6.8" fill="url(#orbit-planet-gradient)" stroke="#fff2dc" strokeOpacity=".8" strokeWidth=".7" />
                          <circle cx="-2" cy="-2.2" r="1.5" fill="#fff9ec" fillOpacity=".82" />
                          <path d="M -11 1 C -7 7 7 7 11 1" transform="rotate(-18)" fill="none" stroke="#fff2dc" strokeOpacity=".9" strokeWidth="1" />
                        </g>
                        <g>
                          <animateMotion
                            begin="-14s"
                            dur="28s"
                            repeatCount="indefinite"
                            calcMode="linear"
                            keyPoints="0;1;0"
                            keyTimes="0;0.5;1"
                            path="M 200 27 A 194 83 0 0 1 394 110 A 194 83 0 0 1 200 193 A 194 83 0 0 1 6 110 A 194 83 0 0 1 200 27"
                          />
                          <ellipse cx="0" cy="0" rx="8" ry="3" transform="rotate(22)" fill="none" stroke="#fff2dc" strokeOpacity=".72" strokeWidth=".7" />
                          <circle r="4.2" fill="url(#orbit-moon-gradient)" stroke="#fff2dc" strokeOpacity=".72" strokeWidth=".5" />
                          <circle cx="-1.1" cy="-1.3" r=".9" fill="#fff9ec" fillOpacity=".78" />
                        </g>
                      </>
                    )}
                    <g transform="rotate(52 200 110)">
                      <ellipse cx="200" cy="110" rx="194" ry="83" fill="none" stroke="url(#saturn-ring-gradient)" strokeOpacity=".72" strokeWidth="2" />
                      <ellipse cx="200" cy="110" rx="190" ry="80" fill="none" stroke="#fff7eb" strokeOpacity=".48" strokeWidth=".9" />
                      {shouldReduceMotion === false && (
                        <>
                          <g>
                            <animateMotion
                              dur="36s"
                              repeatCount="indefinite"
                              calcMode="linear"
                              keyPoints="0;1;0"
                              keyTimes="0;0.5;1"
                              path="M 200 27 A 194 83 0 0 0 6 110 A 194 83 0 0 0 200 193 A 194 83 0 0 0 394 110 A 194 83 0 0 0 200 27"
                            />
                            <ellipse cx="0" cy="0" rx="12" ry="4.5" transform="rotate(-18)" fill="none" stroke="#f6e5cd" strokeOpacity=".85" strokeWidth="1" />
                            <circle cx=".7" cy="1" r="7.1" fill="#211a16" fillOpacity=".48" />
                            <circle r="6.8" fill="url(#orbit-second-planet-gradient)" stroke="#f8eaff" strokeOpacity=".8" strokeWidth=".7" />
                            <circle cx="-2" cy="-2.2" r="1.5" fill="#fff9ec" fillOpacity=".82" />
                            <path d="M -11 1 C -7 7 7 7 11 1" transform="rotate(-18)" fill="none" stroke="#fff2dc" strokeOpacity=".9" strokeWidth="1" />
                          </g>
                          <g>
                            <animateMotion
                              begin="-18s"
                              dur="36s"
                              repeatCount="indefinite"
                              calcMode="linear"
                              keyPoints="0;1;0"
                              keyTimes="0;0.5;1"
                              path="M 200 27 A 194 83 0 0 0 6 110 A 194 83 0 0 0 200 193 A 194 83 0 0 0 394 110 A 194 83 0 0 0 200 27"
                            />
                            <ellipse cx="0" cy="0" rx="8" ry="3" transform="rotate(22)" fill="none" stroke="#fff2dc" strokeOpacity=".72" strokeWidth=".7" />
                            <circle r="4.2" fill="url(#orbit-second-moon-gradient)" stroke="#fffbd7" strokeOpacity=".72" strokeWidth=".5" />
                            <circle cx="-1.1" cy="-1.3" r=".9" fill="#fff9ec" fillOpacity=".78" />
                          </g>
                        </>
                      )}
                    </g>
                  </svg>
                  <svg
                    className="hero-saturn-ring hero-saturn-ring-front z-[5]"
                    viewBox="0 0 400 220"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <g transform="rotate(52 200 110)">
                      <path d="M 6 92 A 194 83 0 0 0 394 92" fill="none" stroke="#171815" strokeOpacity=".5" strokeWidth="3" />
                      <path d="M 6 92 A 194 83 0 0 0 394 92" fill="none" stroke="#fff2dc" strokeOpacity=".78" strokeWidth="1.7" />
                    </g>
                  </svg>
                  <motion.div
                    animate={shouldReduceMotion ? undefined : { y: [0, -10, 0] }}
                    transition={shouldReduceMotion ? undefined : { duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      event.preventDefault();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      logoDrag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowLeft') {
                        event.preventDefault();
                        logoRotateY.set(logoRotateY.get() - 15);
                      }
                      if (event.key === 'ArrowRight') {
                        event.preventDefault();
                        logoRotateY.set(logoRotateY.get() + 15);
                      }
                      if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        logoRotateX.set(Math.max(-55, logoRotateX.get() - 10));
                      }
                      if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        logoRotateX.set(Math.min(55, logoRotateX.get() + 10));
                      }
                    }}
                    style={{ transformStyle: 'preserve-3d', rotateX: logoRotateX, rotateY: logoRotateY }}
                    className="relative z-10 grid h-80 w-80 cursor-grab touch-none place-items-center active:cursor-grabbing"
                    role="img"
                    aria-label="Interactive 3D E-Cell logo. Drag to rotate; use arrow keys to view the back."
                    aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
                    tabIndex={0}
                  >
                    {logoExtrusionDepths.map((depth) => (
                      <div
                        key={depth}
                        className="hero-logo-core-layer"
                        style={{
                          transform: `translateZ(${depth}px) scale(${0.9 + (1 - Math.abs(depth) / 12) * 0.1})`,
                        }}
                        aria-hidden="true"
                      />
                    ))}
                    <img src={assets.logo} alt="" className="hero-logo-art-back" aria-hidden="true" />
                    <img src={assets.logo} alt="" className="hero-logo-art" aria-hidden="true" />
                  </motion.div>
                  <svg
                    className="hero-saturn-ring hero-saturn-ring-front z-20"
                    viewBox="0 0 400 220"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M 6 92 A 194 83 0 0 0 394 92" fill="none" stroke="#171815" strokeOpacity=".62" strokeWidth="4" />
                    <path d="M 6 92 A 194 83 0 0 0 394 92" fill="none" stroke="#fff2dc" strokeOpacity=".92" strokeWidth="2.2" />
                  </svg>
                </div>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.28em] text-[#f1b58b]">
                  Big ideas start together
                </p>
                <p className="mt-1 text-[9px] text-white/50">Drag the logo to see its 3D back</p>
                <div className="mt-4 flex items-center gap-6 text-center">
                  <div>
                    <p className="font-serif text-3xl leading-none">500<span className="text-[#f1b58b]">+</span></p>
                    <p className="mt-1.5 text-[10px] text-white/65">Curious minds</p>
                  </div>
                  <span className="h-8 w-px bg-white/20" aria-hidden="true" />
                  <div>
                    <p className="font-serif text-3xl leading-none">20<span className="text-[#f1b58b]">+</span></p>
                    <p className="mt-1.5 text-[10px] text-white/65">Events & experiences</p>
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>

          <a
            href="#method"
            className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-white/55 transition hover:text-[#f1b58b] sm:flex"
          >
            Discover our approach
            <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
          </a>
        </section>

        <section id="method" className="scroll-mt-24 border-y border-[#4c352a]/10 bg-[#eadbca] px-5 py-20 text-[#211a16] sm:px-8 sm:py-24 lg:px-12">
          <div className="mx-auto max-w-[92rem]">
            <div className="grid gap-8 lg:grid-cols-[0.65fr_1.35fr]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#a95532]">The E-Cell method</p>
                <p className="mt-5 max-w-xs text-sm leading-6 text-[#211a16]/60">
                  A clear, creative process for turning early possibilities into useful work.
                </p>
              </div>
              <h2
                aria-label="START WITH CURIOSITY. FINISH WITH IMPACT."
                className="text-4xl font-black leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl"
              >
                <span className="block" aria-hidden="true">
                  {['START', 'WITH', 'CURIOSITY.'].map((word, wordIndex) => (
                    <React.Fragment key={word}>
                      {wordIndex > 0 ? ' ' : ''}
                      <span className="inline-block whitespace-nowrap">
                        {word.split('').map((letter, letterIndex) => (
                          <span
                            key={`${word}-${letterIndex}`}
                            className="headline-wave-letter inline-block"
                            style={{ animationDelay: `${wordIndex * 0.16 + letterIndex * 0.045}s` }}
                          >
                            {letter}
                          </span>
                        ))}
                      </span>
                    </React.Fragment>
                  ))}
                </span>
                <span className="block text-[#a95532]" aria-hidden="true">
                  {['FINISH', 'WITH', 'IMPACT.'].map((word, wordIndex) => (
                    <React.Fragment key={word}>
                      {wordIndex > 0 ? ' ' : ''}
                      <span className="inline-block whitespace-nowrap">
                        {word.split('').map((letter, letterIndex) => (
                          <span
                            key={`${word}-${letterIndex}`}
                            className="headline-wave-letter inline-block"
                            style={{ animationDelay: `${0.4 + wordIndex * 0.16 + letterIndex * 0.045}s` }}
                          >
                            {letter}
                          </span>
                        ))}
                      </span>
                    </React.Fragment>
                  ))}
                </span>
              </h2>
            </div>

            <div className="mt-14 grid gap-5 md:grid-cols-3">
              {principles.map(([number, title, copy, color, Icon], index) => (
                <motion.article
                  key={title}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.6, delay: index * 0.12 }}
                  className="preview-principle-card rounded-[1.75rem] border border-[#4c352a]/10 bg-[#fff9f3] p-5 text-left shadow-[0_12px_35px_rgba(56,40,32,.06)] sm:p-6"
                >
                  <div
                    className="relative flex h-40 items-center justify-center overflow-hidden rounded-[1.25rem]"
                    style={{ backgroundColor: `${color}12` }}
                  >
                    <svg
                      viewBox="0 0 320 160"
                      className="absolute inset-0 h-full w-full"
                      aria-hidden="true"
                    >
                      <ellipse
                        cx="160"
                        cy="80"
                        rx="104"
                        ry="38"
                        fill="none"
                        stroke={color}
                        strokeOpacity="0.22"
                        strokeDasharray="3 7"
                      />
                      <ellipse
                        cx="160"
                        cy="80"
                        rx="66"
                        ry="56"
                        fill="none"
                        stroke={color}
                        strokeOpacity="0.14"
                        transform="rotate(-28 160 80)"
                      />
                      <path
                        className="principle-sparkle"
                        d="M82 37l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"
                        fill={color}
                        style={{ animationDelay: `${index * 0.4}s` }}
                      />
                      <path
                        className="principle-sparkle"
                        d="M230 105l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"
                        fill={color}
                        style={{ animationDelay: `${1 + index * 0.35}s` }}
                      />
                      <g
                        className="principle-orbit-motion"
                        style={{ animationDuration: `${20 + index * 4}s` }}
                      >
                        <circle cx="264" cy="80" r="4" fill={color} />
                        <circle cx="56" cy="80" r="2.5" fill={color} fillOpacity="0.55" />
                      </g>
                    </svg>
                    <span className="absolute left-4 top-3 text-xs font-black tracking-[0.18em]" style={{ color }}>
                      {number}
                    </span>
                    <span className="absolute right-3 top-0 text-[6rem] font-black leading-none tracking-tighter text-[#382820]/[0.04]" aria-hidden="true">
                      {number}
                    </span>
                    <span
                      className="principle-icon-float relative grid h-24 w-24 place-items-center rounded-full bg-[#fff9f3] shadow-[0_12px_28px_rgba(56,40,32,.12)]"
                      style={{ color, animationDelay: `${index * 0.45}s` }}
                    >
                      <Icon className="h-11 w-11" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-black tracking-[0.08em] sm:text-xl">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#211a16]/65">{copy}</p>
                  <span className="mt-5 block h-1 w-10 rounded-full" style={{ backgroundColor: color }} />
                </motion.article>
              ))}
            </div>

            <div className="relative isolate mt-12 grid gap-8 overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#493126] via-[#382820] to-[#2b201b] p-6 text-white shadow-[0_24px_70px_rgba(56,40,32,.2)] sm:p-8 lg:grid-cols-[1fr_17rem] lg:items-stretch lg:p-9">
              <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-[#f1b58b]/[0.08] blur-3xl" />
              <svg
                viewBox="0 0 220 140"
                className="pointer-events-none absolute right-[19rem] top-1/2 hidden h-36 w-56 -translate-y-1/2 xl:block"
                aria-hidden="true"
              >
                <ellipse cx="110" cy="70" rx="100" ry="34" fill="none" stroke="#f1b58b" strokeOpacity="0.2" strokeDasharray="3 7" />
                <ellipse cx="110" cy="70" rx="64" ry="50" fill="none" stroke="#fff9f3" strokeOpacity="0.12" transform="rotate(-25 110 70)" />
                <g className="cta-orbit-motion">
                  <circle cx="210" cy="70" r="3.5" fill="#f1b58b" />
                  <circle cx="10" cy="70" r="2" fill="#fff9f3" fillOpacity="0.7" />
                </g>
                <g className="cta-bulb-glow">
                  <circle cx="110" cy="70" r="30" fill="#f1b58b" fillOpacity="0.08" />
                  <path d="M95 66a15 15 0 1 1 30 0c0 7-4 10-7 14-2 2-3 4-3 7h-10c0-3-1-5-3-7-3-4-7-7-7-14Z" fill="#f1b58b" fillOpacity="0.12" stroke="#f1b58b" strokeOpacity="0.85" strokeWidth="1.5" />
                  <path d="M105 91h10m-9 5h8M110 32v7m-28 7 6 5m44-5-6 5" fill="none" stroke="#f1b58b" strokeLinecap="round" strokeOpacity="0.8" strokeWidth="1.5" />
                </g>
              </svg>
              <div className="relative z-10 flex flex-col justify-center py-2">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.28em] text-[#f1b58b]">
                  <span className="h-px w-7 bg-[#f1b58b]" />
                  Your next big move
                </p>
                <h3 className="mt-4 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
                  Have an idea?<br className="hidden sm:block" /> Let&apos;s make it happen.
                </h3>
                <p className="mt-4 max-w-xl text-sm leading-6 text-white/65">
                  Find your people, build your skills and take your first step with E-Cell.
                </p>
              </div>
              <Link
                to="/events"
                className="group relative z-10 flex min-h-36 w-full flex-col justify-between rounded-[1.5rem] border border-white/10 bg-white/[0.06] p-5 transition duration-300 hover:-translate-y-1 hover:border-[#f1b58b]/70 hover:bg-[#f1b58b] hover:text-[#211a16] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f1b58b] lg:min-h-40 lg:p-6"
              >
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f1b58b] transition-colors group-hover:text-[#211a16]">
                  Explore what&apos;s next
                </span>
                <span className="flex items-center justify-between gap-3 text-sm font-black uppercase tracking-[0.12em]">
                  Take a look
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#f1b58b] text-[#211a16] transition-colors group-hover:bg-[#382820] group-hover:text-white">
                    <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#211a16] px-5 py-8 text-white sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[92rem] flex-col gap-6 border-t border-white/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="flex w-fit items-center gap-3" aria-label="E-Cell DAV Jalandhar home">
            <img src={assets.logo} alt="" className="h-10 w-10 object-contain" />
            <span>
              <span className="block text-sm font-black tracking-wide">E-CELL</span>
              <span className="mt-1 block text-[8px] font-bold uppercase tracking-[0.22em] text-[#f1b58b]">DAV Jalandhar</span>
            </span>
          </Link>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-white/65">
            <Link to="/about" className="transition hover:text-[#f1b58b]">About</Link>
            <Link to="/events" className="transition hover:text-[#f1b58b]">Programs</Link>
            <Link to="/achievements" className="transition hover:text-[#f1b58b]">Impact</Link>
            <Link to="/team" className="transition hover:text-[#f1b58b]">People</Link>
            <Link to="/contact" className="transition hover:text-[#f1b58b]">Contact</Link>
          </nav>
          <p className="text-[10px] text-white/40">Entrepreneurship Cell · DAV College Jalandhar</p>
        </div>
      </footer>
    </div>
  );
}
