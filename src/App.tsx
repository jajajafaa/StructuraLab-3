import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, CalculationRecord } from './types/auth';
import { AuthService, DatabaseService } from './services/db';
import { AdminDashboard } from './components/AdminDashboard';
import { ConcreteDesignModule } from './components/ConcreteDesignModule';
import { StructuralAnalysisModule } from './components/StructuralAnalysisModule';
import { HistoryView } from './components/HistoryView';
import { DocumentationView } from './components/DocumentationView';
import { GlobalSearchBar } from './components/GlobalSearchBar';
import { UnitToggle } from './components/UnitToggle';
import { ArchitecturalHeroArtwork } from './components/ArchitecturalHeroArtwork';
import { useUnits } from './context/UnitContext';
import { useTheme } from './context/ThemeContext';
import { ConcreteSectionType } from './types/concrete';
import {
  Layers,
  LayoutGrid,
  Compass,
  Columns,
  History,
  BookOpen,
  Activity,
  ArrowRight,
  Key,
  Lock,
  Unlock,
  X,
  Menu,
  RotateCcw,
  GitFork,
  ShieldCheck,
  FileText,
  Play,
  Calculator,
  FileStack,
  Sun,
  Moon
} from 'lucide-react';

const STORAGE_OWNER_AUTH_KEY = 'structuralab_owner_unlocked';
const OWNER_SECRET_PIN = 'admin2026';

export function App() {
  const { isDark, toggleTheme } = useTheme();
  const {
    unitSystem,
    symbols,
    convertLength,
    convertDistLoad,
    convertMoment,
    convertForce,
    convertDim,
    toSILength,
    toSIDistLoad
  } = useUnits();

  const [currentUser, setCurrentUser] = useState<UserProfile>(AuthService.getCurrentUser());
  const [activeView, setActiveView] = useState<'dashboard' | 'structural' | 'concrete' | 'history' | 'docs' | 'admin'>('dashboard');
  const [heroPreviewCase, setHeroPreviewCase] = useState<'simple' | 'fixed'>('simple');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Quick Beam Calculator interactive SI state
  const [quickSpanM, setQuickSpanM] = useState<number>(6);
  const [quickLoadKNm, setQuickLoadKNm] = useState<number>(12);
  const [spanInput, setSpanInput] = useState<string>(() => convertLength(6).toFixed(1));
  const [loadInput, setLoadInput] = useState<string>(() => convertDistLoad(12).toFixed(1));

  // Sync Quick Beam Calculator inputs when active unit system changes
  useEffect(() => {
    setSpanInput(convertLength(quickSpanM).toFixed(1));
    setLoadInput(convertDistLoad(quickLoadKNm).toFixed(1));
  }, [unitSystem]);

  // Persisted calculation records
  const [records, setRecords] = useState<CalculationRecord[]>(() => DatabaseService.getCalculationRecords());

  useEffect(() => {
    setRecords(DatabaseService.getCalculationRecords());
  }, [activeView]);

  // Live hero structural force telemetry state (1.2s ease-out count-up + subtle live fluctuation)
  const [telemetry, setTelemetry] = useState<{ mu: number; vu: number; dc: number }>({
    mu: 0,
    vu: 0,
    dc: 0
  });

  useEffect(() => {
    const TARGET_MU = 142.5;
    const TARGET_VU = 86.4;
    const TARGET_DC = 0.64;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setTelemetry({ mu: TARGET_MU, vu: TARGET_VU, dc: TARGET_DC });
      return;
    }

    const durationMs = 1200;
    let startTime: number | null = null;
    let rafId = 0;
    let pulseInterval: ReturnType<typeof setInterval> | undefined;
    let step = 0;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.max(0, Math.min(elapsed / durationMs, 1));
      const eased = 1 - Math.pow(1 - progress, 3);

      setTelemetry({
        mu: TARGET_MU * eased,
        vu: TARGET_VU * eased,
        dc: TARGET_DC * eased
      });

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTelemetry({ mu: TARGET_MU, vu: TARGET_VU, dc: TARGET_DC });
        pulseInterval = setInterval(() => {
          step = (step + 1) % 4;
          const deltaMu = step === 1 ? 0.1 : step === 3 ? -0.1 : 0;
          const deltaVu = step === 1 ? -0.1 : step === 2 ? 0.1 : 0;
          const deltaDc = step === 2 ? 0.01 : step === 3 ? -0.01 : 0;
          setTelemetry({
            mu: Number((TARGET_MU + deltaMu).toFixed(1)),
            vu: Number((TARGET_VU + deltaVu).toFixed(1)),
            dc: Number((TARGET_DC + deltaDc).toFixed(2))
          });
        }, 2800);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (pulseInterval) clearInterval(pulseInterval);
    };
  }, []);

  // Global search navigation target states
  const [structuralInitialType, setStructuralInitialType] = useState<'beam' | 'truss' | undefined>(undefined);
  const [beamInitialPreset, setBeamInitialPreset] = useState<string | undefined>(undefined);
  const [concreteInitialSubModule, setConcreteInitialSubModule] = useState<'analysis' | 'design' | 'shear' | undefined>(undefined);
  const [concreteInitialSectionType, setConcreteInitialSectionType] = useState<ConcreteSectionType | undefined>(undefined);

  const handleGlobalSearchNavigate = (
    view: 'dashboard' | 'structural' | 'concrete' | 'history' | 'docs' | 'admin',
    params?: any
  ) => {
    if (params?.structuralType) setStructuralInitialType(params.structuralType);
    if (params?.beamPreset) setBeamInitialPreset(params.beamPreset);
    if (params?.concreteSubModule) setConcreteInitialSubModule(params.concreteSubModule);
    if (params?.concreteSectionType) setConcreteInitialSectionType(params.concreteSectionType);
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const scrollToSection = (sectionId: string, focusInputId?: string) => {
    if (activeView !== 'dashboard') {
      setActiveView('dashboard');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (focusInputId) document.getElementById(focusInputId)?.focus();
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusInputId) {
      setTimeout(() => document.getElementById(focusInputId)?.focus(), 350);
    }
  };

  // Owner Mode Authentication State (Hidden from general visitors)
  const [isOwnerUnlocked, setIsOwnerUnlocked] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_OWNER_AUTH_KEY) === 'true';
  });
  const [showOwnerModal, setShowOwnerModal] = useState<boolean>(false);
  const [ownerPinInput, setOwnerPinInput] = useState<string>('');
  const [ownerPinError, setOwnerPinError] = useState<string | null>(null);

  const logoClickCountRef = useRef<number>(0);
  const logoClickTimerRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const ownerParam = urlParams.get('owner') || urlParams.get('admin');
      if (ownerParam && (ownerParam.toLowerCase() === OWNER_SECRET_PIN.toLowerCase() || ownerParam === 'true')) {
        localStorage.setItem(STORAGE_OWNER_AUTH_KEY, 'true');
        setIsOwnerUnlocked(true);
        const adm = AuthService.switchToAdmin();
        setCurrentUser(adm);
        setActiveView('admin');
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) || (e.altKey && (e.key === 'a' || e.key === 'A'))) {
        e.preventDefault();
        setShowOwnerModal(prev => !prev);
        setOwnerPinError(null);
        setOwnerPinInput('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogoClick = () => {
    setActiveView('dashboard');
    setMobileMenuOpen(false);
    logoClickCountRef.current += 1;
    if (logoClickTimerRef.current) clearTimeout(logoClickTimerRef.current);

    if (logoClickCountRef.current >= 3) {
      logoClickCountRef.current = 0;
      setShowOwnerModal(true);
      setOwnerPinError(null);
      setOwnerPinInput('');
    } else {
      logoClickTimerRef.current = setTimeout(() => {
        logoClickCountRef.current = 0;
      }, 1500);
    }
  };

  const handleVerifyOwnerPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (ownerPinInput.trim() === OWNER_SECRET_PIN || ownerPinInput.trim() === 'admin123') {
      localStorage.setItem(STORAGE_OWNER_AUTH_KEY, 'true');
      setIsOwnerUnlocked(true);
      setShowOwnerModal(false);
      setOwnerPinError(null);
      const adm = AuthService.switchToAdmin();
      setCurrentUser(adm);
      setActiveView('admin');
    } else {
      setOwnerPinError('PIN salah! Akses khusus pemilik ditolak.');
    }
  };

  const handleLockOwnerMode = () => {
    localStorage.removeItem(STORAGE_OWNER_AUTH_KEY);
    setIsOwnerUnlocked(false);
    const guest = AuthService.switchToUser();
    setCurrentUser(guest);
    setActiveView('dashboard');
  };

  const handleSpanInputChange = (val: string) => {
    setSpanInput(val);
    const parsed = parseFloat(val);
    if (!Number.isNaN(parsed) && parsed > 0) {
      const clampedSI = Math.min(Math.max(toSILength(parsed), 0.5), 100);
      setQuickSpanM(clampedSI);
    }
  };

  const handleLoadInputChange = (val: string) => {
    setLoadInput(val);
    const parsed = parseFloat(val);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      const clampedSI = Math.min(toSIDistLoad(parsed), 5000);
      setQuickLoadKNm(clampedSI);
    }
  };

  // Real-time analytical Quick Beam Calculator equations
  const calcReactionKN = (quickLoadKNm * quickSpanM) / 2;
  const calcVmaxKN = calcReactionKN;
  const calcMposKNm =
    heroPreviewCase === 'simple'
      ? (quickLoadKNm * quickSpanM * quickSpanM) / 8
      : (quickLoadKNm * quickSpanM * quickSpanM) / 24;
  const calcMnegKNm =
    heroPreviewCase === 'simple'
      ? 0
      : (quickLoadKNm * quickSpanM * quickSpanM) / 12;
  const calcMextremeKNm = heroPreviewCase === 'simple' ? calcMposKNm : calcMnegKNm;

  // Reference flexural rigidity EI = 25,000 kN·m² (typical 300×550 mm RC beam)
  const refEI = 25000;
  const calcDeflectionMm =
    heroPreviewCase === 'simple'
      ? ((5 * quickLoadKNm * Math.pow(quickSpanM, 4)) / (384 * refEI)) * 1000
      : ((quickLoadKNm * Math.pow(quickSpanM, 4)) / (384 * refEI)) * 1000;

  const allowDeflectionMm = (quickSpanM * 1000) / 360;
  const deflectionRatioPct = allowDeflectionMm > 0
    ? Math.round((calcDeflectionMm / allowDeflectionMm) * 100)
    : 0;

  const previewL = convertLength(quickSpanM).toFixed(1);
  const previewQ = convertDistLoad(quickLoadKNm).toFixed(1);
  const previewVmax = convertForce(calcVmaxKN).toFixed(1);
  const previewMpos = convertMoment(calcMposKNm).toFixed(1);
  const previewMextreme = convertMoment(calcMextremeKNm).toFixed(1);
  const previewDeflection = convertDim(calcDeflectionMm).toFixed(2);
  const previewAllowDefl = convertDim(allowDeflectionMm).toFixed(2);

  // Underdamped spring animation for Quick Beam Calculator BMD peak node & curve
  const bmdAmplitudeFactor = (() => {
    const refMomentSimple = 54; // L = 6m, q = 12 kN/m -> 54 kN·m
    const currentMomentSimple = (quickLoadKNm * quickSpanM * quickSpanM) / 8;
    const ratio = currentMomentSimple / refMomentSimple;
    if (ratio <= 0 || !Number.isFinite(ratio)) return 0;
    if (ratio <= 1) return Math.pow(ratio, 0.55);
    return 1 + 0.12 * (1 - Math.exp(-(ratio - 1) * 0.7));
  })();

  const targetBmdSag = (heroPreviewCase === 'simple' ? 28 : 12) * bmdAmplitudeFactor;
  const targetBmdHog = (heroPreviewCase === 'simple' ? 0 : 22) * bmdAmplitudeFactor;

  const [springBmd, setSpringBmd] = useState<{ sag: number; hog: number }>({
    sag: targetBmdSag,
    hog: targetBmdHog
  });
  const springBmdRef = useRef<{ sag: number; hog: number; vSag: number; vHog: number }>({
    sag: targetBmdSag,
    hog: targetBmdHog,
    vSag: 0,
    vHog: 0
  });

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      springBmdRef.current = { sag: targetBmdSag, hog: targetBmdHog, vSag: 0, vHog: 0 };
      setSpringBmd({ sag: targetBmdSag, hog: targetBmdHog });
      return;
    }

    let rafId = 0;
    let lastTime: number | null = null;
    const stiffness = 240;
    const damping = 16;

    const tickSpring = (now: number) => {
      if (lastTime === null) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      const s = springBmdRef.current;
      const aSag = stiffness * (targetBmdSag - s.sag) - damping * s.vSag;
      const aHog = stiffness * (targetBmdHog - s.hog) - damping * s.vHog;

      s.vSag += aSag * dt;
      s.vHog += aHog * dt;
      s.sag += s.vSag * dt;
      s.hog += s.vHog * dt;

      const settled =
        Math.abs(targetBmdSag - s.sag) < 0.03 &&
        Math.abs(s.vSag) < 0.05 &&
        Math.abs(targetBmdHog - s.hog) < 0.03 &&
        Math.abs(s.vHog) < 0.05;

      if (settled) {
        s.sag = targetBmdSag;
        s.hog = targetBmdHog;
        s.vSag = 0;
        s.vHog = 0;
        setSpringBmd({ sag: targetBmdSag, hog: targetBmdHog });
        return;
      }

      setSpringBmd({ sag: s.sag, hog: s.hog });
      rafId = requestAnimationFrame(tickSpring);
    };

    rafId = requestAnimationFrame(tickSpring);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [targetBmdSag, targetBmdHog]);

  const bmdAxisY = 184;
  const simplePeakY = bmdAxisY + springBmd.sag;
  const simpleCtrlY = bmdAxisY + 2 * springBmd.sag;
  const fixedHogY = bmdAxisY - springBmd.hog;
  const fixedSagY = bmdAxisY + springBmd.sag;
  const fixedCtrlY = 2 * fixedSagY - fixedHogY;

  const navItems: Array<{
    key: 'dashboard' | 'structural' | 'concrete' | 'history' | 'docs';
    label: string;
    icon: React.ReactNode;
  }> = [
    { key: 'dashboard', label: 'Beranda', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { key: 'structural', label: 'Analisis Struktur', icon: <Compass className="w-3.5 h-3.5" /> },
    { key: 'concrete', label: 'Beton Bertulang', icon: <Columns className="w-3.5 h-3.5" /> },
    { key: 'history', label: 'Riwayat', icon: <History className="w-3.5 h-3.5" /> },
    { key: 'docs', label: 'Dokumentasi', icon: <BookOpen className="w-3.5 h-3.5" /> }
  ];

  const cadBeamStroke = isDark ? '#E2E8F0' : '#0F172A';
  const cadAccentBlue = isDark ? '#38BDF8' : '#2563EB';
  const cadAxisStroke = isDark ? '#334155' : '#CBD5E1';
  const cadSfdLabel = isDark ? '#38BDF8' : '#0284C7';
  const cadMomentFill = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.08)';

  return (
    <div className="min-h-screen bg-[var(--sl-canvas)] text-[var(--sl-ink)] font-sans selection:bg-[#2563EB] selection:text-white flex flex-col transition-colors duration-300">
      {/* Translucent Glassmorphism Top Navigation Bar */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b shadow-[0_4px_24px_rgba(31,38,135,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.45)] transition-colors duration-300 ${
          activeView === 'dashboard'
            ? 'bg-white/45 border-white/50 dark:bg-[#060B19]/65 dark:border-white/10'
            : 'bg-white/75 border-white/70 dark:bg-[#060B19]/85 dark:border-white/10'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 xl:px-8 h-16 flex items-center justify-between gap-3 xl:gap-5">
          {/* Left: Brand Lockup + Navigation Links */}
          <div className="flex items-center gap-4 xl:gap-6 shrink-0">
            <div
              onClick={handleLogoClick}
              className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
              title="StructuraLab — Workspace Rekayasa Struktur"
            >
              <div className="w-8 h-8 rounded-[10px] bg-[#1E1E1E] text-white group-hover:bg-[#2563EB] dark:bg-white dark:text-slate-950 dark:group-hover:bg-[#38BDF8] dark:group-hover:text-slate-950 flex items-center justify-center transition-colors duration-300 shadow-xs">
                <Layers className="w-4 h-4" strokeWidth={2.1} />
              </div>
              <span className="font-bold text-[16px] tracking-tight text-[var(--sl-ink)] dark:text-white whitespace-nowrap transition-colors duration-300">
                StructuraLab
              </span>
            </div>

            {/* Clean Typography Navigation Links with Active Indicator Dot */}
            <nav className="hidden lg:flex items-center gap-4" aria-label="Navigasi Utama">
              {navItems.map(item => {
                const isActive = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveView(item.key)}
                    className={`relative py-1.5 text-[13px] xl:text-sm transition-colors duration-300 cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'font-semibold text-[var(--sl-ink)] dark:text-slate-200'
                        : 'font-medium text-[var(--sl-ink-secondary)] hover:text-[var(--sl-ink)] dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-1.5 h-1.5 rounded-full bg-[var(--sl-ink)] dark:bg-[#38BDF8]"
                      />
                    )}
                  </button>
                );
              })}

              {isOwnerUnlocked && (
                <button
                  type="button"
                  onClick={() => {
                    const adm = AuthService.switchToAdmin();
                    setCurrentUser(adm);
                    setActiveView('admin');
                  }}
                  className={`relative py-1.5 text-[13px] xl:text-sm transition-colors duration-300 cursor-pointer whitespace-nowrap shrink-0 ${
                    activeView === 'admin'
                      ? 'font-semibold text-[#2563EB] dark:text-[#38BDF8]'
                      : 'font-medium text-[var(--sl-ink-secondary)] hover:text-[#2563EB] dark:text-slate-400 dark:hover:text-[#38BDF8]'
                  }`}
                >
                  <span>Monitoring</span>
                  {activeView === 'admin' && (
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-[#38BDF8]"
                    />
                  )}
                </button>
              )}
            </nav>
          </div>

          {/* Right: Search, Unit Toggle, Theme Toggle, Primary Pill CTA & Mobile Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 xl:gap-2.5 shrink-0">
            <GlobalSearchBar variant="bar" onNavigate={handleGlobalSearchNavigate} />

            <div className="hidden xl:block">
              <UnitToggle compact={false} />
            </div>
            <div className="xl:hidden">
              <UnitToggle compact={true} />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              title={isDark ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
              aria-pressed={isDark}
              className="w-8 h-8 rounded-full bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/15 backdrop-blur-md border border-white/75 dark:border-white/15 flex items-center justify-center text-[#334155] hover:text-[#0F172A] dark:text-amber-300 dark:hover:text-amber-200 shadow-[0_4px_16px_rgba(31,38,135,0.04)] dark:shadow-none transition-all duration-300 cursor-pointer shrink-0"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {isOwnerUnlocked && (
              <button
                type="button"
                onClick={handleLockOwnerMode}
                title="Kunci Akses Pemilik"
                className="w-8 h-8 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-md border border-white/75 dark:border-white/15 hover:border-[#2563EB]/40 dark:hover:border-[#38BDF8]/40 flex items-center justify-center text-[#475569] hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white transition-all duration-300 cursor-pointer shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'beam' })}
              className="hidden md:inline-flex items-center gap-1.5 px-3 xl:px-4 py-2 rounded-full bg-[#1E1E1E] hover:bg-[#0F172A] text-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-xs font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] shadow-[0_6px_18px_rgba(15,23,42,0.16)] dark:shadow-[0_6px_18px_rgba(255,255,255,0.12)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="hidden xl:inline">Jelajahi&nbsp;</span><span>Workspace</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(prev => !prev)}
              aria-label="Menu navigasi"
              className="lg:hidden w-9 h-9 rounded-full bg-white/75 dark:bg-white/10 backdrop-blur-md border border-white/80 dark:border-white/15 flex items-center justify-center text-[var(--sl-ink)] dark:text-white cursor-pointer shrink-0 transition-colors duration-300"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Glass Dropdown Nav */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/60 dark:border-white/10 bg-white/88 dark:bg-[#0B1222]/95 backdrop-blur-xl px-4 py-3 space-y-1.5 transition-colors duration-300">
            {navItems.map(item => {
              const isActive = activeView === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveView(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#0F172A] text-white dark:bg-white dark:text-slate-950 font-semibold'
                      : 'text-[#334155] hover:bg-white/80 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
            {isOwnerUnlocked && (
              <button
                type="button"
                onClick={() => {
                  const adm = AuthService.switchToAdmin();
                  setCurrentUser(adm);
                  setActiveView('admin');
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#2563EB] dark:text-[#38BDF8] hover:bg-white/80 dark:hover:bg-white/10 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Monitoring Pemilik</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {activeView === 'dashboard' && (
          <>
            {/* HERO SECTION: Full-Viewport 100vh Architectural Skyscraper & Frosted Glassmorphism */}
            <section
              id="hero-section"
              aria-label="Beranda Utama StructuraLab"
              className="relative -mt-16 pt-16 min-h-screen flex flex-col justify-between overflow-hidden border-b border-white/70 dark:border-white/10 transition-colors duration-300"
            >
              <ArchitecturalHeroArtwork />

              <div className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 pt-6 pb-5 sm:pt-8 sm:pb-7 flex flex-col justify-between gap-6">
                <div className="flex-1 flex items-center">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-6 items-center w-full">
                    {/* Left Hero Typography & Actions */}
                    <div className="lg:col-span-6 space-y-5 sm:space-y-6">
                      <h1 className="animate-sl-enter text-[clamp(2.35rem,4.3vw,4.05rem)] font-extrabold leading-[1.02] tracking-tight text-[var(--sl-ink)] dark:text-white transition-colors duration-300">
                        <span className="block">STRUCTURAL.</span>
                        <span className="block">REIMAGINED.</span>
                        <span className="block bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] dark:from-[#38BDF8] dark:via-[#3B82F6] dark:to-[#60A5FA] bg-clip-text text-transparent">
                          FUTURE.
                        </span>
                      </h1>

                      <div className="animate-sl-enter animate-sl-enter-d2 flex flex-wrap items-center gap-4 pt-1">
                        <button
                          type="button"
                          onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'beam' })}
                          className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1E1E1E] hover:bg-[#0F172A] text-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.02] active:scale-[0.98] shadow-[0_12px_28px_rgba(15,23,42,0.2)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)] cursor-pointer whitespace-nowrap"
                        >
                          <span>Mulai Analisis</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => scrollToSection('quick-calculator-section', 'quick-span-input')}
                          className="inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-white/70 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/15 backdrop-blur-md border border-white/85 dark:border-white/15 shadow-[0_6px_18px_rgba(31,38,135,0.08)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)] text-sm font-semibold text-[var(--sl-ink)] hover:text-[#2563EB] dark:text-white dark:hover:text-[#38BDF8] transition-all duration-300 hover:-translate-y-0.5 group cursor-pointer whitespace-nowrap"
                        >
                          <span className="w-8 h-8 rounded-full bg-white border border-slate-200/80 dark:bg-white/15 dark:border-white/20 flex items-center justify-center text-[var(--sl-ink)] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-[#38BDF8] group-hover:scale-105 transition-all duration-300">
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          </span>
                          <span>Kalkulator Cepat</span>
                        </button>
                      </div>
                    </div>

                    {/* Right Floating Glassmorphism Overlays */}
                    <div className="lg:col-span-6 relative min-h-[290px] sm:min-h-[330px] flex flex-col justify-between gap-4">
                      {/* Top Row: Mid-Left Callout & Top-Right Live Inspection BMD */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                        {/* Floating Card 1: Integrity. Simplified. */}
                        <div className="animate-sl-enter animate-sl-enter-d2 sm:col-span-5 sm:mt-14">
                          <button
                            type="button"
                            onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'truss' })}
                            className="w-full text-left rounded-[18px] backdrop-blur-md bg-white/65 hover:bg-white/85 border border-white/75 p-4 shadow-[0_8px_32px_rgba(31,38,135,0.09)] dark:bg-slate-900/55 dark:hover:bg-slate-900/75 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-0.5 animate-sl-float cursor-pointer"
                          >
                            <div className="text-xs font-bold text-[var(--sl-ink)] dark:text-white tracking-tight transition-colors duration-300">
                              Integritas. Disederhanakan.
                            </div>
                            <p className="text-[11px] text-[var(--sl-ink-secondary)] dark:text-slate-300 mt-1 leading-relaxed transition-colors duration-300">
                              Prediksi, analisis, dan inspeksi model balok serta rangka batang 2D secara real-time.
                            </p>
                          </button>
                        </div>

                        {/* Floating Card 2: Live Structural Inspection with Animated Beam & BMD */}
                        <div className="animate-sl-enter animate-sl-enter-d3 sm:col-span-7">
                          <button
                            type="button"
                            onClick={() => scrollToSection('quick-calculator-section', 'quick-span-input')}
                            className="w-full text-left rounded-[20px] backdrop-blur-md bg-white/68 hover:bg-white/88 border border-white/80 p-4 shadow-[0_8px_32px_rgba(31,38,135,0.1)] dark:bg-slate-900/55 dark:hover:bg-slate-900/75 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-0.5 animate-sl-float-delayed cursor-pointer overflow-hidden"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-[10px] bg-white/90 border border-white text-[#2563EB] dark:bg-white/10 dark:border-white/15 dark:text-[#38BDF8] flex items-center justify-center shadow-xs shrink-0 transition-colors duration-300">
                                  <svg
                                    viewBox="0 0 20 20"
                                    fill="none"
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                  >
                                    <line
                                      x1="2.5"
                                      y1="6.5"
                                      x2="17.5"
                                      y2="6.5"
                                      stroke="currentColor"
                                      strokeWidth="1.75"
                                      strokeLinecap="round"
                                    />
                                    <path
                                      d="M2.5 6.5 L1.5 9 H3.5 Z"
                                      fill="currentColor"
                                    />
                                    <circle cx="17.5" cy="8" r="1.15" fill="currentColor" />
                                    <path
                                      d="M3 6.5 Q 10 17.5 17 6.5"
                                      stroke="currentColor"
                                      strokeWidth="1.75"
                                      strokeLinecap="round"
                                      fill="currentColor"
                                      fillOpacity="0.14"
                                    />
                                    <circle cx="10" cy="12" r="1.4" fill="currentColor" />
                                  </svg>
                                </span>
                                <div>
                                  <div className="text-xs font-bold text-[var(--sl-ink)] dark:text-white leading-tight transition-colors duration-300">
                                    Live Structural Inspection
                                  </div>
                                  <div className="text-[10px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400 mt-0.5 tabular-nums transition-colors duration-300">
                                    L={previewL}{symbols.length} • M={heroPreviewCase === 'fixed' ? `-${previewMextreme}` : `+${previewMpos}`} {symbols.moment}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Animated Beam Deflection & Bending Moment Diagram (BMD) */}
                            <div className="mt-2.5 w-full relative">
                              <svg
                                viewBox="0 0 280 68"
                                className="w-full h-[64px] overflow-visible"
                                role="img"
                                aria-label="Diagram Momen Lentur dan Lendutan Balok Sederhana"
                              >
                                <defs>
                                  <linearGradient id="bmdStrokeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor={isDark ? '#38BDF8' : '#2563EB'} />
                                    <stop offset="50%" stopColor="#0EA5E9" />
                                    <stop offset="100%" stopColor="#2563EB" />
                                  </linearGradient>
                                  <linearGradient id="bmdGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop
                                      offset="0%"
                                      stopColor={isDark ? '#38BDF8' : '#2563EB'}
                                      stopOpacity={isDark ? 0.28 : 0.18}
                                    />
                                    <stop
                                      offset="100%"
                                      stopColor={isDark ? '#2563EB' : '#0EA5E9'}
                                      stopOpacity={isDark ? 0.05 : 0.06}
                                    />
                                  </linearGradient>
                                  <filter id="bmdPeakGlow" x="-60%" y="-60%" width="220%" height="220%">
                                    <feGaussianBlur stdDeviation={isDark ? '3.2' : '2.5'} result="blur" />
                                    <feMerge>
                                      <feMergeNode in="blur" />
                                      <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                  </filter>
                                </defs>

                                {/* Subtle Downward Distributed-Load Arrows */}
                                <g className="animate-sl-udl dark:stroke-slate-400" stroke="#94A3B8" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" fill="none">
                                  <line x1="24" y1="7" x2="256" y2="7" strokeOpacity="0.6" />
                                  {[24, 53, 82, 111, 140, 169, 198, 227, 256].map((ax) => (
                                    <g key={ax}>
                                      <line x1={ax} y1="7" x2={ax} y2="19" />
                                      <path d={`M ${ax - 2.2} 16.5 L ${ax} 19.5 L ${ax + 2.2} 16.5`} />
                                    </g>
                                  ))}
                                </g>

                                {/* Translucent Parabolic BMD Area Fill */}
                                <path
                                  d="M 16 24 Q 140 68 264 24 Z"
                                  fill="url(#bmdGradient)"
                                >
                                  <animate
                                    attributeName="d"
                                    values="M 16 24 Q 140 44 264 24 Z; M 16 24 Q 140 68 264 24 Z; M 16 24 Q 140 44 264 24 Z"
                                    dur="3.5s"
                                    keyTimes="0;0.5;1"
                                    calcMode="spline"
                                    keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
                                    repeatCount="indefinite"
                                  />
                                </path>

                                {/* Animated Parabolic Moment / Deflection Curve */}
                                <path
                                  d="M 16 24 Q 140 68 264 24"
                                  fill="none"
                                  stroke="url(#bmdStrokeGrad)"
                                  strokeWidth="2.5"
                                  strokeLinecap="round"
                                >
                                  <animate
                                    attributeName="d"
                                    values="M 16 24 Q 140 44 264 24; M 16 24 Q 140 68 264 24; M 16 24 Q 140 44 264 24"
                                    dur="3.5s"
                                    keyTimes="0;0.5;1"
                                    calcMode="spline"
                                    keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
                                    repeatCount="indefinite"
                                  />
                                </path>

                                {/* Top Baseline Beam & Architectural Pin / Roller Supports */}
                                <line
                                  x1="16"
                                  y1="24"
                                  x2="264"
                                  y2="24"
                                  stroke="#334155"
                                  className="dark:stroke-slate-300 transition-colors duration-300"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                />
                                {/* Left Pin Support (Triangle + Ground) */}
                                <g className="sl-support-hover text-[#334155] hover:text-[#2563EB] dark:text-slate-300 dark:hover:text-[#38BDF8]" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round" fill="none">
                                  <title>Tumpuan Sendi (Pin)</title>
                                  <circle cx="16" cy="29" r="10" fill="transparent" stroke="none" />
                                  <polygon points="16,25 11.5,32 20.5,32" fill="#F8FAFC" className="dark:fill-slate-900" />
                                  <line x1="9.5" y1="33.5" x2="22.5" y2="33.5" />
                                </g>
                                {/* Right Roller Support (Circle + Ground) */}
                                <g className="sl-support-hover text-[#334155] hover:text-[#2563EB] dark:text-slate-300 dark:hover:text-[#38BDF8]" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" fill="none">
                                  <title>Tumpuan Rol (Roller)</title>
                                  <circle cx="264" cy="29" r="10" fill="transparent" stroke="none" />
                                  <circle cx="264" cy="28.5" r="3" fill="#F8FAFC" className="dark:fill-slate-900" />
                                  <line x1="257.5" y1="33.5" x2="270.5" y2="33.5" />
                                </g>

                                {/* Mid-Span Glowing Peak Moment Node (Exact Bezier Vertex y = 12 + 0.5*cy) */}
                                <circle
                                  cx="140"
                                  cy="46"
                                  r="7"
                                  fill={isDark ? '#38BDF8' : '#0EA5E9'}
                                  className="animate-sl-bmd-halo pointer-events-none"
                                >
                                  <animate
                                    attributeName="cy"
                                    values="34;46;34"
                                    dur="3.5s"
                                    keyTimes="0;0.5;1"
                                    calcMode="spline"
                                    keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
                                    repeatCount="indefinite"
                                  />
                                </circle>
                                <circle
                                  cx="140"
                                  cy="46"
                                  r="3.8"
                                  fill={isDark ? '#38BDF8' : '#2563EB'}
                                  stroke="#FFFFFF"
                                  strokeWidth="1.4"
                                  filter="url(#bmdPeakGlow)"
                                  className="sl-peak-node-hover hover:fill-[#0EA5E9] dark:hover:fill-amber-400"
                                >
                                  <title>Momen Puncak Maksimum (M_max)</title>
                                  <animate
                                    attributeName="cy"
                                    values="34;46;34"
                                    dur="3.5s"
                                    keyTimes="0;0.5;1"
                                    calcMode="spline"
                                    keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
                                    repeatCount="indefinite"
                                  />
                                </circle>

                                {/* Monospace End & Mid-Span Moment Labels */}
                                <text
                                  x="16"
                                  y="45"
                                  textAnchor="middle"
                                  fill="#64748B"
                                  fontSize="9"
                                  className="font-mono dark:fill-slate-400"
                                >
                                  0
                                </text>
                                <text
                                  x="264"
                                  y="45"
                                  textAnchor="middle"
                                  fill="#64748B"
                                  fontSize="9"
                                  className="font-mono dark:fill-slate-400"
                                >
                                  0
                                </text>
                                <text
                                  x="140"
                                  y="61"
                                  textAnchor="middle"
                                  fill="#64748B"
                                  fontSize="9"
                                  fontWeight="600"
                                  className="font-mono dark:fill-slate-300"
                                >
                                  +54.0
                                  <animate
                                    attributeName="y"
                                    values="49;61;49"
                                    dur="3.5s"
                                    keyTimes="0;0.5;1"
                                    calcMode="spline"
                                    keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
                                    repeatCount="indefinite"
                                  />
                                </text>
                              </svg>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Bottom-Right Floating Live Structural Force Telemetry Cards */}
                      <div className="animate-sl-enter animate-sl-enter-d4">
                        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 animate-sl-float-slow">
                          {/* Card 1: Max Bending Moment (Mu) */}
                          <button
                            type="button"
                            onClick={() => scrollToSection('quick-calculator-section', 'quick-span-input')}
                            className="text-left rounded-[16px] backdrop-blur-md bg-white/60 hover:bg-white/80 border border-white/70 p-3 sm:p-3.5 shadow-[0_8px_32px_rgba(31,38,135,0.08)] dark:bg-slate-900/55 dark:hover:bg-slate-900/75 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="text-[17px] sm:text-[22px] font-bold text-[#0F172A] dark:text-white tabular-nums leading-none whitespace-nowrap transition-colors duration-300">
                                {telemetry.mu.toFixed(1)}
                                <span className="text-[10px] sm:text-xs font-semibold text-[#475569] dark:text-slate-400 ml-1">
                                  kNm
                                </span>
                              </div>
                              <svg
                                viewBox="0 0 20 20"
                                fill="none"
                                aria-hidden="true"
                                className="w-4 h-4 text-[#2563EB]/80 dark:text-[#38BDF8] shrink-0 mt-0.5 transition-colors duration-300"
                              >
                                <path
                                  d="M3 7.5C6.5 14 13.5 14 17 7.5"
                                  stroke="currentColor"
                                  strokeWidth="1.75"
                                  strokeLinecap="round"
                                />
                                <path
                                  d="M4.5 5.5L3 7.5L5.2 8.7"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                <path
                                  d="M15.5 5.5L17 7.5L14.8 8.7"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </div>
                            <div className="text-[11px] font-medium text-[#475569] dark:text-slate-400 mt-2 leading-tight transition-colors duration-300">
                              Momen Lentur Maks. (Mu)
                            </div>
                          </button>

                          {/* Card 2: Critical Shear Force (Vu) */}
                          <button
                            type="button"
                            onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'beam' })}
                            className="text-left rounded-[16px] backdrop-blur-md bg-white/60 hover:bg-white/80 border border-white/70 p-3 sm:p-3.5 shadow-[0_8px_32px_rgba(31,38,135,0.08)] dark:bg-slate-900/55 dark:hover:bg-slate-900/75 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="text-[17px] sm:text-[22px] font-bold text-[#0F172A] dark:text-white tabular-nums leading-none whitespace-nowrap transition-colors duration-300">
                                {telemetry.vu.toFixed(1)}
                                <span className="text-[10px] sm:text-xs font-semibold text-[#475569] dark:text-slate-400 ml-1">
                                  kN
                                </span>
                              </div>
                              <svg
                                viewBox="0 0 20 20"
                                fill="none"
                                aria-hidden="true"
                                className="w-4 h-4 text-[#0EA5E9]/85 dark:text-[#38BDF8] shrink-0 mt-0.5 transition-colors duration-300"
                              >
                                <path
                                  d="M6.5 15.5V4.5M6.5 4.5L4.2 6.8"
                                  stroke="currentColor"
                                  strokeWidth="1.75"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                <path
                                  d="M13.5 4.5V15.5M13.5 15.5L15.8 13.2"
                                  stroke="currentColor"
                                  strokeWidth="1.75"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                <line
                                  x1="10"
                                  y1="4"
                                  x2="10"
                                  y2="16"
                                  stroke="currentColor"
                                  strokeWidth="1.2"
                                  strokeDasharray="2 2"
                                  strokeOpacity="0.55"
                                />
                              </svg>
                            </div>
                            <div className="text-[11px] font-medium text-[#475569] dark:text-slate-400 mt-2 leading-tight transition-colors duration-300">
                              Gaya Geser Kritis (Vu)
                            </div>
                          </button>

                          {/* Card 3: Capacity Ratio (D/C) */}
                          <button
                            type="button"
                            onClick={() =>
                              handleGlobalSearchNavigate('concrete', {
                                concreteSubModule: 'analysis',
                                concreteSectionType: 'rectangular_single'
                              })
                            }
                            className="text-left rounded-[16px] backdrop-blur-md bg-white/60 hover:bg-white/80 border border-white/70 p-3 sm:p-3.5 shadow-[0_8px_32px_rgba(31,38,135,0.08)] dark:bg-slate-900/55 dark:hover:bg-slate-900/75 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between"
                          >
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <div className="text-[17px] sm:text-[22px] font-bold text-[#0F172A] dark:text-white tabular-nums leading-none transition-colors duration-300">
                                {telemetry.dc.toFixed(2)}
                              </div>
                              <span className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/30 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none shrink-0 transition-colors duration-300">
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"
                                />
                                OK
                              </span>
                            </div>
                            <div className="text-[11px] font-medium text-[#475569] dark:text-slate-400 mt-2 leading-tight transition-colors duration-300">
                              Rasio Kapasitas (D/C)
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Right Edge Vertical Step Index (01 - 02 - 03) */}
                      <div
                        aria-label="Navigasi bagian halaman"
                        className="hidden xl:flex flex-col items-center gap-2 absolute -right-5 top-1/2 -translate-y-1/2 text-[11px] font-mono"
                      >
                        <button
                          type="button"
                          onClick={() => scrollToSection('hero-section')}
                          className="font-bold text-[var(--sl-ink)] dark:text-white cursor-pointer hover:text-[#2563EB] dark:hover:text-[#38BDF8] transition-colors"
                        >
                          01
                        </button>
                        <span className="w-px h-8 bg-[#0F172A]/25 dark:bg-white/25 transition-colors duration-300" />
                        <button
                          type="button"
                          onClick={() => scrollToSection('quick-calculator-section')}
                          className="text-[var(--sl-ink-muted)] dark:text-slate-400 cursor-pointer hover:text-[#2563EB] dark:hover:text-[#38BDF8] transition-colors"
                        >
                          02
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollToSection('templates-section')}
                          className="text-[var(--sl-ink-muted)] dark:text-slate-400 cursor-pointer hover:text-[#2563EB] dark:hover:text-[#38BDF8] transition-colors"
                        >
                          03
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BOTTOM FEATURE TRAY: Anchored Frosted-Glass Feature Dock */}
                <div className="animate-sl-enter animate-sl-enter-d4 bg-white/60 backdrop-blur-lg border border-white/50 rounded-[24px] shadow-[0_8px_32px_rgba(31,38,135,0.08)] dark:bg-slate-900/55 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)] p-2 sm:p-2.5 transition-colors duration-300">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-slate-900/10 dark:divide-white/10">
                    {/* Dock Item 1: Structural Analysis */}
                    <button
                      type="button"
                      onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'beam' })}
                      className="group flex items-center gap-3.5 p-3.5 rounded-[18px] hover:bg-white/60 border border-transparent hover:border-white/80 dark:hover:bg-white/5 dark:hover:border-white/10 hover:-translate-y-1 transition-all duration-300 text-left cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-white/85 border border-white flex items-center justify-center text-[var(--sl-ink)] dark:bg-white/10 dark:border-white/15 dark:text-slate-100 shrink-0 shadow-xs group-hover:scale-110 group-hover:text-[#2563EB] dark:group-hover:text-[#38BDF8] transition-all duration-300">
                        <Compass className="w-4 h-4" strokeWidth={1.9} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[var(--sl-ink)] dark:text-slate-100 truncate">
                          Structural Analysis
                        </div>
                        <div className="text-[11px] text-[var(--sl-ink-muted)] dark:text-slate-400 truncate">
                          (FEM &amp; Metode Cross)
                        </div>
                      </div>
                    </button>

                    {/* Dock Item 2: Reinforced Concrete */}
                    <button
                      type="button"
                      onClick={() =>
                        handleGlobalSearchNavigate('concrete', {
                          concreteSubModule: 'analysis',
                          concreteSectionType: 'rectangular_single'
                        })
                      }
                      className="group flex items-center gap-3.5 p-3.5 rounded-[18px] hover:bg-white/60 border border-transparent hover:border-white/80 dark:hover:bg-white/5 dark:hover:border-white/10 hover:-translate-y-1 transition-all duration-300 text-left cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-white/85 border border-white flex items-center justify-center text-[var(--sl-ink)] dark:bg-white/10 dark:border-white/15 dark:text-slate-100 shrink-0 shadow-xs group-hover:scale-110 group-hover:text-[#2563EB] dark:group-hover:text-[#38BDF8] transition-all duration-300">
                        <Columns className="w-4 h-4" strokeWidth={1.9} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[var(--sl-ink)] dark:text-slate-100 truncate">
                          Reinforced Concrete
                        </div>
                        <div className="text-[11px] text-[var(--sl-ink-muted)] dark:text-slate-400 truncate">
                          (Balok &amp; SNI 2847:2013)
                        </div>
                      </div>
                    </button>

                    {/* Dock Item 3: Quick Calculators */}
                    <button
                      type="button"
                      onClick={() => scrollToSection('quick-calculator-section', 'quick-span-input')}
                      className="group flex items-center gap-3.5 p-3.5 rounded-[18px] hover:bg-white/60 border border-transparent hover:border-white/80 dark:hover:bg-white/5 dark:hover:border-white/10 hover:-translate-y-1 transition-all duration-300 text-left cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-white/85 border border-white flex items-center justify-center text-[var(--sl-ink)] dark:bg-white/10 dark:border-white/15 dark:text-slate-100 shrink-0 shadow-xs group-hover:scale-110 group-hover:text-[#2563EB] dark:group-hover:text-[#38BDF8] transition-all duration-300">
                        <Calculator className="w-4 h-4" strokeWidth={1.9} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[var(--sl-ink)] dark:text-slate-100 truncate">
                          Quick Calculators
                        </div>
                        <div className="text-[11px] text-[var(--sl-ink-muted)] dark:text-slate-400 truncate">
                          (SFD, BMD &amp; Defleksi)
                        </div>
                      </div>
                    </button>

                    {/* Dock Item 4: Template Workspace */}
                    <button
                      type="button"
                      onClick={() => scrollToSection('templates-section')}
                      className="group flex items-center gap-3.5 p-3.5 rounded-[18px] hover:bg-white/60 border border-transparent hover:border-white/80 dark:hover:bg-white/5 dark:hover:border-white/10 hover:-translate-y-1 transition-all duration-300 text-left cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-white/85 border border-white flex items-center justify-center text-[var(--sl-ink)] dark:bg-white/10 dark:border-white/15 dark:text-slate-100 shrink-0 shadow-xs group-hover:scale-110 group-hover:text-[#2563EB] dark:group-hover:text-[#38BDF8] transition-all duration-300">
                        <FileStack className="w-4 h-4" strokeWidth={1.9} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[var(--sl-ink)] dark:text-slate-100 truncate">
                          Template Workspace
                        </div>
                        <div className="text-[11px] text-[var(--sl-ink-muted)] dark:text-slate-400 truncate">
                          (Balok Menerus &amp; Truss)
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* INTERACTIVE WORKSPACE SECTION BELOW HERO */}
            <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-8 lg:py-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: Primary Modules, Quick Templates, and Recent Calculations */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Featured Primary Modules Glass Panel */}
                  <section
                    aria-label="Modul Utama"
                    className="rounded-[24px] bg-white/80 backdrop-blur-md border border-white/85 shadow-[0_8px_32px_rgba(31,38,135,0.06)] dark:bg-slate-900/65 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] overflow-hidden transition-all duration-300"
                  >
                    <div className="px-5 py-3.5 bg-white/60 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between transition-colors duration-300">
                      <span className="text-xs font-semibold text-[var(--sl-ink)] dark:text-white">
                        Modul Rekayasa Utama
                      </span>
                      <span className="text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">
                        FEM · Metode Cross · SNI 2847
                      </span>
                    </div>

                    <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                      {/* Module 1: Structural Analysis */}
                      <div className="p-5 hover:bg-white/70 dark:hover:bg-white/5 transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-[12px] border border-sky-100 bg-sky-50/80 dark:border-sky-400/25 dark:bg-sky-500/15 flex items-center justify-center text-[#2563EB] dark:text-[#38BDF8] shrink-0">
                              <Compass className="w-4 h-4" />
                            </div>
                            <h2 className="text-[15px] font-bold text-[var(--sl-ink)] dark:text-white">
                              Structural Analysis
                            </h2>
                          </div>
                          <p className="text-xs text-[var(--sl-ink-secondary)] dark:text-slate-300 leading-relaxed">
                            Analisis balok statis tertentu, balok menerus Metode Cross, rangka batang 2D (CAD), diagram SFD/BMD/defleksi, dan simulasi beban kendaraan bergerak.
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">
                            <span>Balok &amp; Portal</span>
                            <span aria-hidden="true">·</span>
                            <span>Rangka Batang 2D</span>
                            <span aria-hidden="true">·</span>
                            <span>Moving Load</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'beam' })}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1E1E1E] hover:bg-[#2563EB] text-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#38BDF8] text-xs font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <span>Buka Ruang Kerja</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Module 2: Reinforced Concrete Design */}
                      <div className="p-5 hover:bg-white/70 dark:hover:bg-white/5 transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-[12px] border border-sky-100 bg-sky-50/80 dark:border-sky-400/25 dark:bg-sky-500/15 flex items-center justify-center text-[#2563EB] dark:text-[#38BDF8] shrink-0">
                              <Columns className="w-4 h-4" />
                            </div>
                            <h2 className="text-[15px] font-bold text-[var(--sl-ink)] dark:text-white">
                              Reinforced Concrete Design
                            </h2>
                          </div>
                          <p className="text-xs text-[var(--sl-ink-secondary)] dark:text-slate-300 leading-relaxed">
                            Perancangan dan pemeriksaan penampang balok persegi tunggal/rangkap, balok T &amp; L monolit, serta desain tulangan geser sengkang sesuai SNI 2847:2013.
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">
                            <span>SNI 2847:2013</span>
                            <span aria-hidden="true">·</span>
                            <span>Lentur &amp; Kapasitas</span>
                            <span aria-hidden="true">·</span>
                            <span>Geser Sengkang</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleGlobalSearchNavigate('concrete', {
                              concreteSubModule: 'analysis',
                              concreteSectionType: 'rectangular_single'
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1E1E1E] hover:bg-[#2563EB] text-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#38BDF8] text-xs font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <span>Buka Ruang Kerja</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Quick Start Templates */}
                  <section id="templates-section" aria-label="Mulai Cepat dari Template" className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-sm font-bold text-[var(--sl-ink)] dark:text-white">
                        Mulai Cepat dari Template
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveView('docs')}
                        className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#38BDF8] dark:hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        Lihat Referensi SNI →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleGlobalSearchNavigate('structural', {
                            structuralType: 'beam',
                            beamPreset: 'continuous_2span'
                          })
                        }
                        className="group text-left rounded-[20px] bg-white/75 backdrop-blur-md border border-white/80 hover:border-[#2563EB]/40 hover:bg-white/95 shadow-[0_8px_24px_rgba(31,38,135,0.05)] dark:bg-slate-900/55 dark:hover:bg-slate-900/80 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:hover:border-[#38BDF8]/40 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] p-4 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="w-8 h-8 rounded-[10px] bg-sky-50 dark:bg-sky-500/15 flex items-center justify-center text-[#2563EB] dark:text-[#38BDF8] group-hover:scale-110 transition-transform duration-300">
                              <Compass className="w-4 h-4" />
                            </span>
                            <span className="text-[10px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">Metode Cross</span>
                          </div>
                          <h3 className="text-xs font-bold text-[var(--sl-ink)] dark:text-white">
                            Balok Menerus 2 Bentang
                          </h3>
                          <p className="text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400 mt-1 tabular-nums">
                            L={convertLength(10).toFixed(0)}{symbols.length}, q={convertDistLoad(15).toFixed(0)}{symbols.distLoad}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-[#2563EB] dark:text-[#38BDF8] inline-flex items-center gap-1">
                          Muat Model <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGlobalSearchNavigate('structural', { structuralType: 'truss' })}
                        className="group text-left rounded-[20px] bg-white/75 backdrop-blur-md border border-white/80 hover:border-[#2563EB]/40 hover:bg-white/95 shadow-[0_8px_24px_rgba(31,38,135,0.05)] dark:bg-slate-900/55 dark:hover:bg-slate-900/80 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:hover:border-[#38BDF8]/40 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] p-4 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="w-8 h-8 rounded-[10px] bg-sky-50 dark:bg-sky-500/15 flex items-center justify-center text-[#2563EB] dark:text-[#38BDF8] group-hover:scale-110 transition-transform duration-300">
                              <GitFork className="w-4 h-4" />
                            </span>
                            <span className="text-[10px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">Truss CAD</span>
                          </div>
                          <h3 className="text-xs font-bold text-[var(--sl-ink)] dark:text-white">
                            Rangka Batang Warren 2D
                          </h3>
                          <p className="text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400 mt-1">
                            Tarik/Tekan &amp; Moving Load
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-[#2563EB] dark:text-[#38BDF8] inline-flex items-center gap-1">
                          Muat Model <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleGlobalSearchNavigate('concrete', {
                            concreteSubModule: 'shear',
                            concreteSectionType: 'rectangular_single'
                          })
                        }
                        className="group text-left rounded-[20px] bg-white/75 backdrop-blur-md border border-white/80 hover:border-[#2563EB]/40 hover:bg-white/95 shadow-[0_8px_24px_rgba(31,38,135,0.05)] dark:bg-slate-900/55 dark:hover:bg-slate-900/80 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:hover:border-[#38BDF8]/40 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] p-4 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="w-8 h-8 rounded-[10px] bg-sky-50 dark:bg-sky-500/15 flex items-center justify-center text-[#2563EB] dark:text-[#38BDF8] group-hover:scale-110 transition-transform duration-300">
                              <ShieldCheck className="w-4 h-4" />
                            </span>
                            <span className="text-[10px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">SNI 2847:2013</span>
                          </div>
                          <h3 className="text-xs font-bold text-[var(--sl-ink)] dark:text-white">
                            Desain Tulangan Geser
                          </h3>
                          <p className="text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400 mt-1">
                            Vs, Vc &amp; Spasi Sengkang
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-[#2563EB] dark:text-[#38BDF8] inline-flex items-center gap-1">
                          Muat Modul <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    </div>
                  </section>

                  {/* Recent Calculation History List */}
                  <section
                    aria-label="Riwayat Perhitungan Terbaru"
                    className="rounded-[24px] bg-white/80 backdrop-blur-md border border-white/85 shadow-[0_8px_32px_rgba(31,38,135,0.05)] dark:bg-slate-900/65 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] overflow-hidden transition-colors duration-300"
                  >
                    <div className="px-5 py-3.5 bg-white/60 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--sl-ink)] dark:text-white">
                        Riwayat Perhitungan Terbaru
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveView('history')}
                        className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#38BDF8] dark:hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        Semua Dokumen ({records.length}) →
                      </button>
                    </div>

                    <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                      {records.slice(0, 3).map(rec => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() =>
                            setActiveView(rec.category === 'structural_analysis' ? 'structural' : 'concrete')
                          }
                          className="w-full text-left px-5 py-3.5 hover:bg-white/75 dark:hover:bg-white/5 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <FileText className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#38BDF8] shrink-0" />
                              <span className="text-xs font-semibold text-[var(--sl-ink)] dark:text-white truncate">
                                {rec.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--sl-ink-muted)] dark:text-slate-400 truncate mt-0.5 pl-5.5">
                              {rec.summary}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono text-[var(--sl-ink-secondary)] dark:text-slate-300 shrink-0 whitespace-nowrap">
                            {rec.standard}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>

                {/* RIGHT COLUMN: Interactive Quick Beam Calculator & CAD Diagram Panel */}
                <aside
                  id="quick-calculator-section"
                  aria-label="Kalkulator Balok Cepat"
                  className="lg:col-span-5 rounded-[24px] bg-white/85 backdrop-blur-md border border-white/90 shadow-[0_8px_32px_rgba(31,38,135,0.07)] dark:bg-slate-900/65 dark:backdrop-blur-xl dark:border-white/10 dark:border-t-white/15 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] overflow-hidden transition-all duration-300"
                >
                  {/* Panel Header */}
                  <div className="px-5 py-4 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 bg-white/65 dark:bg-slate-950/60 transition-colors duration-300">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--sl-ink)] dark:text-white">
                        Kalkulator Balok Cepat
                      </h2>
                      <p className="text-[11px] font-mono text-[var(--sl-ink-muted)] dark:text-slate-400">
                        Preview SFD, BMD &amp; Defleksi Real-time
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex p-0.5 rounded-full bg-[#F1F5F9] dark:bg-white/5 border border-[#E2E8F0] dark:border-white/10 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setHeroPreviewCase('simple')}
                          className={`px-3 py-1 rounded-full font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                            heroPreviewCase === 'simple'
                              ? 'bg-[#1E1E1E] text-white dark:bg-white dark:text-slate-950 font-semibold'
                              : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Sendi-Rol
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeroPreviewCase('fixed')}
                          className={`px-3 py-1 rounded-full font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                            heroPreviewCase === 'fixed'
                              ? 'bg-[#1E1E1E] text-white dark:bg-white dark:text-slate-950 font-semibold'
                              : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Jepit-Jepit
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setQuickSpanM(6);
                          setQuickLoadKNm(12);
                          setSpanInput(convertLength(6).toFixed(1));
                          setLoadInput(convertDistLoad(12).toFixed(1));
                        }}
                        title="Reset parameter"
                        className="w-8 h-8 rounded-full border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-white/5 hover:bg-[#F1F5F9] dark:hover:bg-white/10 flex items-center justify-center text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Monospace Inputs */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="quick-span-input"
                          className="block text-[11px] font-medium text-[#475569] dark:text-slate-300 mb-1"
                        >
                          Bentang L ({symbols.length})
                        </label>
                        <input
                          id="quick-span-input"
                          type="number"
                          min="0.5"
                          step="0.5"
                          value={spanInput}
                          onChange={e => handleSpanInputChange(e.target.value)}
                          className="w-full rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-slate-950/70 focus:bg-white dark:focus:bg-slate-950 focus:border-[#2563EB] dark:focus:border-[#38BDF8] focus:outline-none px-3 py-2 text-sm font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums transition-all duration-200"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="quick-load-input"
                          className="block text-[11px] font-medium text-[#475569] dark:text-slate-300 mb-1"
                        >
                          Beban Merata q ({symbols.distLoad})
                        </label>
                        <input
                          id="quick-load-input"
                          type="number"
                          min="0"
                          step="1"
                          value={loadInput}
                          onChange={e => handleLoadInputChange(e.target.value)}
                          className="w-full rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-slate-950/70 focus:bg-white dark:focus:bg-slate-950 focus:border-[#2563EB] dark:focus:border-[#38BDF8] focus:outline-none px-3 py-2 text-sm font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums transition-all duration-200"
                        />
                      </div>
                    </div>

                    {/* CAD Dot-Grid SVG Preview Canvas */}
                    <div className="bg-cad-dots border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-3 transition-colors duration-300">
                      <svg viewBox="0 0 360 225" className="w-full h-auto select-none">
                        {/* 1. Beam & UDL Model */}
                        <text x="12" y="16" fontSize="9" fontFamily="JetBrains Mono, monospace" fill={isDark ? '#94A3B8' : '#64748B'}>
                          MODEL BALOK (L = {previewL} {symbols.length}, q = {previewQ} {symbols.distLoad})
                        </text>

                        {/* UDL Box + Arrows */}
                        <rect
                          x="34"
                          y="28"
                          width="292"
                          height="16"
                          fill={isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(37, 99, 235, 0.12)'}
                          stroke={cadAccentBlue}
                          strokeWidth="1"
                        />
                        {[34, 82, 131, 180, 229, 278, 326].map(x => (
                          <g key={x}>
                            <line x1={x} y1="28" x2={x} y2="44" stroke={cadAccentBlue} strokeWidth="1.1" />
                            <polygon points={`${x - 2.5},40 ${x + 2.5},40 ${x},45`} fill={cadAccentBlue} />
                          </g>
                        ))}

                        {/* Beam Line */}
                        <line x1="34" y1="48" x2="326" y2="48" stroke={cadBeamStroke} strokeWidth="3.5" strokeLinecap="round" />

                        {/* Supports */}
                        {heroPreviewCase === 'simple' ? (
                          <>
                            <g className="sl-support-hover text-[#0F172A] hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-[#38BDF8]">
                              <title>Tumpuan Sendi (A)</title>
                              <circle cx="34" cy="56" r="12" fill="transparent" />
                              <polygon points="34,49 27,61 41,61" fill="none" stroke="currentColor" strokeWidth="1.5" />
                              <line x1="25" y1="63" x2="43" y2="63" stroke="currentColor" strokeWidth="1.2" />
                            </g>
                            <g className="sl-support-hover text-[#0F172A] hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-[#38BDF8]">
                              <title>Tumpuan Rol (B)</title>
                              <circle cx="326" cy="56" r="12" fill="transparent" />
                              <circle cx="326" cy="54" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                              <line x1="317" y1="61" x2="335" y2="61" stroke="currentColor" strokeWidth="1.2" />
                            </g>
                          </>
                        ) : (
                          <>
                            <g className="sl-support-hover text-[#0F172A] hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-[#38BDF8]">
                              <title>Tumpuan Jepit Kiri (A)</title>
                              <circle cx="32" cy="49" r="14" fill="transparent" />
                              <line x1="34" y1="36" x2="34" y2="62" stroke="currentColor" strokeWidth="2.5" />
                              <line x1="28" y1="40" x2="34" y2="44" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
                              <line x1="28" y1="48" x2="34" y2="52" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
                              <line x1="28" y1="56" x2="34" y2="60" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
                            </g>
                            <g className="sl-support-hover text-[#0F172A] hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-[#38BDF8]">
                              <title>Tumpuan Jepit Kanan (B)</title>
                              <circle cx="328" cy="49" r="14" fill="transparent" />
                              <line x1="326" y1="36" x2="326" y2="62" stroke="currentColor" strokeWidth="2.5" />
                              <line x1="326" y1="40" x2="332" y2="44" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
                              <line x1="326" y1="48" x2="332" y2="52" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
                              <line x1="326" y1="56" x2="332" y2="60" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
                            </g>
                          </>
                        )}

                        {/* 2. Shear Force Diagram (SFD) */}
                        <text x="12" y="84" fontSize="9" fontFamily="JetBrains Mono, monospace" fill={cadAccentBlue} fontWeight="600">
                          SFD (V_max = ±{previewVmax} {symbols.force})
                        </text>
                        <line x1="34" y1="114" x2="326" y2="114" stroke={cadAxisStroke} strokeWidth="1" />
                        <polygon
                          points="34,114 34,92 180,114 326,136 326,114"
                          fill="rgba(14, 165, 233, 0.16)"
                          stroke="#0EA5E9"
                          strokeWidth="1.6"
                        />
                        <text x="40" y="99" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill={cadSfdLabel} fontWeight="600">
                          +{previewVmax}
                        </text>
                        <text x="284" y="132" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill={cadSfdLabel} fontWeight="600">
                          -{previewVmax}
                        </text>

                        {/* 3. Bending Moment Diagram (BMD) */}
                        <text x="12" y="154" fontSize="9" fontFamily="JetBrains Mono, monospace" fill={cadBeamStroke} fontWeight="600">
                          BMD (M_max = {heroPreviewCase === 'fixed' ? `-${previewMextreme}` : `+${previewMpos}`} {symbols.moment})
                        </text>
                        <line x1="34" y1="184" x2="326" y2="184" stroke={cadAxisStroke} strokeWidth="1" />
                        {heroPreviewCase === 'simple' ? (
                          <>
                            <path
                              d={`M 34 ${bmdAxisY} Q 180 ${simpleCtrlY.toFixed(2)} 326 ${bmdAxisY} Z`}
                              fill={cadMomentFill}
                              stroke={cadBeamStroke}
                              strokeWidth="1.8"
                            />
                            <text
                              x="180"
                              y={Number((simplePeakY - 9).toFixed(2))}
                              textAnchor="middle"
                              fontSize="9"
                              fontFamily="JetBrains Mono, monospace"
                              fill={cadBeamStroke}
                              fontWeight="700"
                            >
                              +{previewMpos} {symbols.moment}
                            </text>
                            <g className="sl-peak-node-hover group">
                              <title>Puncak Momen Maksimum: +{previewMpos} {symbols.moment}</title>
                              <circle cx="180" cy={Number(simplePeakY.toFixed(2))} r="11" fill="transparent" />
                              <circle
                                cx="180"
                                cy={Number(simplePeakY.toFixed(2))}
                                r="6"
                                className="fill-[#2563EB]/20 group-hover:fill-[#0EA5E9]/35 dark:fill-[#38BDF8]/25 dark:group-hover:fill-amber-400/35 transition-colors duration-200"
                              />
                              <circle
                                cx="180"
                                cy={Number(simplePeakY.toFixed(2))}
                                r="3.4"
                                stroke="#FFFFFF"
                                strokeWidth="1.2"
                                className="fill-[#2563EB] group-hover:fill-[#0EA5E9] dark:fill-[#38BDF8] dark:group-hover:fill-amber-400 transition-colors duration-200"
                              />
                            </g>
                          </>
                        ) : (
                          <>
                            <path
                              d={`M 34 ${fixedHogY.toFixed(2)} Q 180 ${fixedCtrlY.toFixed(2)} 326 ${fixedHogY.toFixed(2)} L 326 ${bmdAxisY} L 34 ${bmdAxisY} Z`}
                              fill={cadMomentFill}
                              stroke={cadBeamStroke}
                              strokeWidth="1.8"
                            />
                            <text
                              x="42"
                              y={Number(Math.min(bmdAxisY - 6, fixedHogY + 10).toFixed(2))}
                              fontSize="8.5"
                              fontFamily="JetBrains Mono, monospace"
                              fill={cadBeamStroke}
                              fontWeight="700"
                            >
                              -{previewMextreme}
                            </text>
                            <text
                              x="180"
                              y={Number((fixedSagY + 14).toFixed(2))}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontFamily="JetBrains Mono, monospace"
                              fill={cadBeamStroke}
                              fontWeight="700"
                            >
                              +{previewMpos}
                            </text>
                            <g className="sl-peak-node-hover group">
                              <title>Momen Lapangan Positif: +{previewMpos} {symbols.moment}</title>
                              <circle cx="180" cy={Number(fixedSagY.toFixed(2))} r="11" fill="transparent" />
                              <circle
                                cx="180"
                                cy={Number(fixedSagY.toFixed(2))}
                                r="5.5"
                                className="fill-[#2563EB]/20 group-hover:fill-[#0EA5E9]/35 dark:fill-[#38BDF8]/25 dark:group-hover:fill-amber-400/35 transition-colors duration-200"
                              />
                              <circle
                                cx="180"
                                cy={Number(fixedSagY.toFixed(2))}
                                r="3.2"
                                stroke="#FFFFFF"
                                strokeWidth="1.2"
                                className="fill-[#2563EB] group-hover:fill-[#0EA5E9] dark:fill-[#38BDF8] dark:group-hover:fill-amber-400 transition-colors duration-200"
                              />
                            </g>
                            <g className="sl-peak-node-hover group">
                              <title>Momen Tumpuan Negatif: -{previewMextreme} {symbols.moment}</title>
                              <circle cx="34" cy={Number(fixedHogY.toFixed(2))} r="10" fill="transparent" />
                              <circle
                                cx="34"
                                cy={Number(fixedHogY.toFixed(2))}
                                r="3.2"
                                stroke="#FFFFFF"
                                strokeWidth="1.1"
                                className="fill-[#2563EB] group-hover:fill-amber-500 dark:fill-[#38BDF8] dark:group-hover:fill-amber-400 transition-colors duration-200"
                              />
                            </g>
                            <g className="sl-peak-node-hover group">
                              <title>Momen Tumpuan Negatif: -{previewMextreme} {symbols.moment}</title>
                              <circle cx="326" cy={Number(fixedHogY.toFixed(2))} r="10" fill="transparent" />
                              <circle
                                cx="326"
                                cy={Number(fixedHogY.toFixed(2))}
                                r="3.2"
                                stroke="#FFFFFF"
                                strokeWidth="1.1"
                                className="fill-[#2563EB] group-hover:fill-amber-500 dark:fill-[#38BDF8] dark:group-hover:fill-amber-400 transition-colors duration-200"
                              />
                            </g>
                          </>
                        )}
                      </svg>
                    </div>

                    {/* Precision Monospace Results Readout */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-[#F8FAFC]/80 dark:bg-white/5">
                        <div className="text-[10px] font-mono uppercase text-[#64748B] dark:text-slate-400">Reaksi Ra = Rb</div>
                        <div className="font-mono font-bold text-sm text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                          {previewVmax} {symbols.force}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-[#F8FAFC]/80 dark:bg-white/5">
                        <div className="text-[10px] font-mono uppercase text-[#64748B] dark:text-slate-400">Momen Ekstrem</div>
                        <div className="font-mono font-bold text-sm text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                          {heroPreviewCase === 'fixed' ? `-${previewMextreme}` : `+${previewMextreme}`} {symbols.moment}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-[#F8FAFC]/80 dark:bg-white/5 col-span-2 flex items-center justify-between">
                        <div>
                          <div className="text-[10px] font-mono uppercase text-[#64748B] dark:text-slate-400">
                            Defleksi Maks (EI = 25.000 kN·m²)
                          </div>
                          <div className="font-mono font-bold text-sm text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                            {previewDeflection} {symbols.dim}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-mono text-[#64748B] dark:text-slate-400">Batas L/360</div>
                          <div
                            className={`text-xs font-mono font-bold tabular-nums ${
                              deflectionRatioPct <= 100
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {deflectionRatioPct}% ({previewAllowDefl} {symbols.dim})
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Primary Workspace CTAs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setStructuralInitialType('beam');
                          setBeamInitialPreset(heroPreviewCase === 'fixed' ? 'fixed_fixed_udl' : undefined);
                          setActiveView('structural');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1E1E1E] hover:bg-[#2563EB] text-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#38BDF8] text-xs font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                      >
                        <span>Buka di Analisis Penuh</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleGlobalSearchNavigate('concrete', {
                            concreteSubModule: 'analysis',
                            concreteSectionType: 'rectangular_single'
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#F1F5F9] dark:bg-white/10 dark:hover:bg-white/15 border border-[#E2E8F0] dark:border-white/15 text-[#0F172A] dark:text-white text-xs font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                      >
                        <Columns className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#38BDF8]" />
                        <span>Desain Penampang</span>
                      </button>
                    </div>
                  </div>
                </aside>
              </div>
            </section>
          </>
        )}

        {/* Sub-Views (100% Preserved inside clean workspace container) */}
        {activeView !== 'dashboard' && (
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
            {activeView === 'structural' && (
              <StructuralAnalysisModule
                currentUser={currentUser}
                onBackToDashboard={() => setActiveView('dashboard')}
                initialType={structuralInitialType}
                initialPreset={beamInitialPreset}
              />
            )}

            {activeView === 'concrete' && (
              <ConcreteDesignModule
                currentUser={currentUser}
                onBackToDashboard={() => setActiveView('dashboard')}
                initialSubModule={concreteInitialSubModule}
                initialSectionType={concreteInitialSectionType}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                currentUser={currentUser}
                onOpenRecord={rec => {
                  if (rec.category === 'structural_analysis') setActiveView('structural');
                  else setActiveView('concrete');
                }}
              />
            )}

            {activeView === 'docs' && <DocumentationView />}

            {activeView === 'admin' && (
              <AdminDashboard
                currentUser={currentUser}
                onClose={() => setActiveView('dashboard')}
              />
            )}
          </div>
        )}
      </main>

      {/* Secret Owner Authentication Modal */}
      {showOwnerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/80 dark:border-white/15 rounded-[24px] p-6 max-w-md w-full shadow-[0_20px_60px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.65)] relative text-[#0F172A] dark:text-slate-100 space-y-4 transition-all duration-300">
            <button
              onClick={() => setShowOwnerModal(false)}
              className="absolute top-4 right-4 text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-[#2563EB] dark:text-[#38BDF8]">
                <Key className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white">Verifikasi Pemilik Web</h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">Akses khusus pemilik untuk memantau pengunjung &amp; analitik</p>
              </div>
            </div>

            {ownerPinError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 text-xs">
                {ownerPinError}
              </div>
            )}

            <form onSubmit={handleVerifyOwnerPin} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-[#475569] dark:text-slate-300 mb-1">
                  Masukkan PIN / Sandi Pemilik:
                </label>
                <input
                  type="password"
                  autoFocus
                  value={ownerPinInput}
                  onChange={e => {
                    setOwnerPinInput(e.target.value);
                    setOwnerPinError(null);
                  }}
                  placeholder="PIN Default: admin2026"
                  className="w-full bg-white dark:bg-slate-950/70 border border-[#E2E8F0] dark:border-white/15 rounded-xl px-3 py-2 text-[#0F172A] dark:text-white font-mono text-sm focus:outline-none focus:border-[#2563EB] dark:focus:border-[#38BDF8] transition-colors"
                />
              </div>

              <div className="bg-[#F8FAFC] dark:bg-white/5 p-3 rounded-xl border border-[#E2E8F0] dark:border-white/10 text-[11px] text-[#64748B] dark:text-slate-400 space-y-1">
                <p className="font-semibold text-[#0F172A] dark:text-white">Akses Rahasia Pemilik:</p>
                <p>• PIN Default: <code className="text-[#2563EB] dark:text-[#38BDF8] font-mono font-bold bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-white/15">admin2026</code></p>
                <p>• Setelah diverifikasi, perangkat Anda otomatis mengingat status Pemilik.</p>
                <p>• Pengunjung umum yang membuka web tidak akan melihat tombol monitoring.</p>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowOwnerModal(false)}
                  className="px-4 py-2 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] dark:bg-white/10 dark:hover:bg-white/15 text-[#475569] dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#1E1E1E] hover:bg-[#2563EB] text-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#38BDF8] font-semibold text-xs transition-all duration-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-4 h-4" /> Buka Akses Pemilik
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
