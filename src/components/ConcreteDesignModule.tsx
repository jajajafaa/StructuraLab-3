import React, { useState } from 'react';
import {
  ConcreteSectionType,
  FlexureAnalysisInput,
  FlexureAnalysisOutput,
  FlexureDesignInput,
  FlexureDesignOutput,
  ShearDesignInput,
  ShearDesignOutput,
  STANDARD_REBARS
} from '../types/concrete';
import {
  analyzeConcreteFlexure,
  designConcreteFlexure,
  designConcreteShear
} from '../services/concreteEngine';
import { ConcreteSectionVisualizer } from './ConcreteSectionVisualizer';
import { StirrupElevationVisualizer } from './StirrupElevationVisualizer';
import { DatabaseService } from '../services/db';
import { UserProfile } from '../types/auth';
import { useUnits } from '../context/UnitContext';
import {
  Layers,
  Wrench,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  FileText,
  BookmarkCheck,
  RotateCcw,
  Sparkles,
  HelpCircle,
  BookOpen,
  AlertTriangle,
  Lightbulb,
  ArrowRight
} from 'lucide-react';
import {
  ConcreteRecommendation,
  generateFlexureRecommendations,
  generateShearRecommendations
} from '../services/concreteRecommendations';

interface ConcreteDesignModuleProps {
  currentUser: UserProfile | null;
  onBackToDashboard: () => void;
  initialSubModule?: 'analysis' | 'design' | 'shear';
  initialSectionType?: ConcreteSectionType;
}

const parseNum = (val: string | number, fallback = 0): number => {
  if (typeof val === 'number') return isNaN(val) ? fallback : val;
  const clean = String(val).replace(',', '.').trim();
  if (clean === '' || clean === '-' || clean === '.') return fallback;
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? fallback : parsed;
};

const fmtDisp = (val: number, decimals = 2): string => {
  if (!Number.isFinite(val)) return '0';
  return String(Number(val.toFixed(decimals)));
};

interface UnitNumberInputProps {
  valueSI: number;
  convert: (si: number) => number;
  toSI: (disp: number) => number;
  onChangeSI: (si: number) => void;
  onEmptyChange?: (isEmpty: boolean) => void;
  resetTrigger?: number;
  unitSystem: string;
  decimals?: number;
  className?: string;
  min?: string;
  step?: string;
}

const UnitNumberInput: React.FC<UnitNumberInputProps> = ({
  valueSI,
  convert,
  toSI,
  onChangeSI,
  onEmptyChange,
  resetTrigger = 0,
  unitSystem,
  decimals = 2,
  className = 'w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]',
  min,
  step = 'any'
}) => {
  const [text, setText] = useState<string>(() => fmtDisp(convert(valueSI), decimals));

  React.useEffect(() => {
    const parsedDisp = parseNum(text, NaN);
    if (isNaN(parsedDisp) || Math.abs(toSI(parsedDisp) - valueSI) > 1e-2) {
      setText(fmtDisp(convert(valueSI), decimals));
      onEmptyChange?.(false);
    }
  }, [valueSI]);

  React.useEffect(() => {
    setText(fmtDisp(convert(valueSI), decimals));
    onEmptyChange?.(false);
  }, [unitSystem, resetTrigger]);

  return (
    <input
      type="number"
      min={min}
      step={step}
      value={text}
      onChange={e => {
        const raw = e.target.value;
        setText(raw);
        const parsed = parseNum(raw, NaN);
        if (isNaN(parsed)) {
          onEmptyChange?.(true);
        } else {
          onEmptyChange?.(false);
          onChangeSI(toSI(parsed));
        }
      }}
      className={className}
    />
  );
};

export const ConcreteDesignModule: React.FC<ConcreteDesignModuleProps> = ({
  currentUser,
  onBackToDashboard,
  initialSubModule,
  initialSectionType
}) => {
  const units = useUnits();
  const {
    symbols,
    unitSystem,
    convertDim,
    convertArea,
    convertForce,
    convertMoment,
    convertStress,
    toSIDim,
    toSIForce,
    toSIMoment,
    toSIStress
  } = units;
  // Mode selection: 'analysis' | 'design' | 'shear'
  const [subModule, setSubModule] = useState<'analysis' | 'design' | 'shear'>(initialSubModule || 'analysis');
  const [sectionType, setSectionType] = useState<ConcreteSectionType>(initialSectionType || 'rectangular_single');

  React.useEffect(() => {
    if (initialSubModule) setSubModule(initialSubModule);
    if (initialSectionType) setSectionType(initialSectionType);
  }, [initialSubModule, initialSectionType]);

  // Input states for analysis
  const [b, setB] = useState<number>(300);
  const [h, setH] = useState<number>(550);
  const [bw, setBw] = useState<number>(300);
  const [hf, setHf] = useState<number>(120);
  const [spanL, setSpanL] = useState<number>(6.0);
  const [clearWebDist, setClearWebDist] = useState<number>(2.7);
  const [cover, setCover] = useState<number>(40);
  const [fc, setFc] = useState<number>(25);
  const [fy, setFy] = useState<number>(400);
  const [fyt, setFyt] = useState<number>(400);
  const [tensionCount, setTensionCount] = useState<number>(4);
  const [tensionCountStr, setTensionCountStr] = useState<string>('4');
  const [tensionDia, setTensionDia] = useState<number>(25);
  const [layers, setLayers] = useState<number>(1);
  const [compCount, setCompCount] = useState<number>(2);
  const [compCountStr, setCompCountStr] = useState<string>('2');
  const [compDia, setCompDia] = useState<number>(19);
  const [dPrime, setDPrime] = useState<number>(65);
  const [MuApplied, setMuApplied] = useState<number>(250); // kN.m

  // Input states for shear design
  const [VuApplied, setVuApplied] = useState<number>(215); // kN
  const [stirrupDia, setStirrupDia] = useState<number>(10);
  const [legsCount, setLegsCount] = useState<number>(2);

  // Validation & reset tracking
  const [emptyFields, setEmptyFields] = useState<Record<string, boolean>>({});
  const [presetVersion, setPresetVersion] = useState<number>(0);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Results state
  const [analysisResult, setAnalysisResult] = useState<FlexureAnalysisOutput | null>(null);
  const [designResult, setDesignResult] = useState<FlexureDesignOutput | null>(null);
  const [shearResult, setShearResult] = useState<ShearDesignOutput | null>(null);
  const [savedNotification, setSavedNotification] = useState(false);

  // Latest-state ref to keep async preset triggers & direct clicks consistent
  const latestRef = React.useRef({
    sectionType,
    b,
    h,
    bw,
    hf,
    spanL,
    clearWebDist,
    cover,
    fc,
    fy,
    fyt,
    tensionCount,
    tensionCountStr,
    tensionDia,
    layers,
    compCount,
    compCountStr,
    compDia,
    dPrime,
    MuApplied,
    VuApplied,
    stirrupDia,
    legsCount,
    emptyFields
  });
  latestRef.current = {
    sectionType,
    b,
    h,
    bw,
    hf,
    spanL,
    clearWebDist,
    cover,
    fc,
    fy,
    fyt,
    tensionCount,
    tensionCountStr,
    tensionDia,
    layers,
    compCount,
    compCountStr,
    compDia,
    dPrime,
    MuApplied,
    VuApplied,
    stirrupDia,
    legsCount,
    emptyFields
  };

  const setFieldEmpty = (field: string, isEmpty: boolean) => {
    setEmptyFields(prev => {
      if (!!prev[field] === isEmpty) return prev;
      const next = { ...prev, [field]: isEmpty };
      latestRef.current.emptyFields = next;
      return next;
    });
  };

  const validateConcreteInputs = (mode: 'analysis' | 'design' | 'shear'): string | null => {
    const s = latestRef.current;
    const ef = s.emptyFields;

    if (ef.fc || !Number.isFinite(s.fc) || s.fc <= 0) {
      return "Kuat tekan beton (f'c) tidak boleh kosong dan harus bernilai lebih besar dari 0.";
    }
    if (mode !== 'shear') {
      if (ef.fy || !Number.isFinite(s.fy) || s.fy <= 0) {
        return 'Kuat leleh baja tulangan (fy) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
      }
    } else if (!Number.isFinite(s.fyt) || s.fyt <= 0) {
      return 'Kuat leleh baja sengkang (fyt) harus bernilai lebih besar dari 0.';
    }

    if (ef.b || !Number.isFinite(s.b) || s.b <= 0) {
      return 'Lebar penampang (b / be) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
    }
    if (ef.h || !Number.isFinite(s.h) || s.h <= 0) {
      return 'Tinggi total balok (h) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
    }

    if (s.sectionType === 't_beam' || s.sectionType === 'l_beam') {
      if (ef.bw || !Number.isFinite(s.bw) || s.bw <= 0) {
        return 'Lebar badan balok (bw) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
      }
      if (ef.hf || !Number.isFinite(s.hf) || s.hf <= 0) {
        return 'Tebal pelat sayap (hf) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
      }
      if (s.bw > s.b) {
        return 'Lebar badan balok (bw) tidak boleh lebih besar dari lebar sayap efektif (be).';
      }
      if (s.hf >= s.h) {
        return 'Tebal sayap (hf) harus lebih kecil dari tinggi total balok (h).';
      }
    }

    const effectiveD = s.h - s.cover - s.stirrupDia - s.tensionDia / 2.0;
    if (!Number.isFinite(effectiveD) || effectiveD <= 0) {
      return 'Tinggi total balok (h) terlalu kecil sehingga tinggi efektif penampang (d <= 0). Harap perbesar nilai h.';
    }
    if (mode === 'analysis' && s.sectionType === 'rectangular_double' && effectiveD <= s.dPrime) {
      return 'Tinggi efektif penampang (d) harus lebih besar dari jarak selimut tulangan tekan (d\').';
    }

    if (mode === 'analysis' || mode === 'design') {
      if (ef.mu || !Number.isFinite(s.MuApplied) || s.MuApplied <= 0) {
        return 'Momen terfaktor (Mu) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
      }
    } else {
      if (ef.vu || !Number.isFinite(s.VuApplied) || s.VuApplied <= 0) {
        return 'Gaya geser terfaktor (Vu) tidak boleh kosong dan harus bernilai lebih besar dari 0.';
      }
    }

    return null;
  };

  // Run Analysis Handler
  const handleRunAnalysis = () => {
    const s = latestRef.current;
    const parsedTension = parseInt(s.tensionCountStr, 10);
    const safeTensionCount = isNaN(parsedTension) ? 2 : Math.min(16, Math.max(2, parsedTension));
    if (safeTensionCount !== s.tensionCount || s.tensionCountStr !== String(safeTensionCount)) {
      setTensionCount(safeTensionCount);
      setTensionCountStr(String(safeTensionCount));
      latestRef.current.tensionCount = safeTensionCount;
      latestRef.current.tensionCountStr = String(safeTensionCount);
    }

    const parsedComp = parseInt(s.compCountStr, 10);
    const safeCompCount = isNaN(parsedComp) ? 2 : Math.min(16, Math.max(2, parsedComp));
    if (s.sectionType === 'rectangular_double' && (safeCompCount !== s.compCount || s.compCountStr !== String(safeCompCount))) {
      setCompCount(safeCompCount);
      setCompCountStr(String(safeCompCount));
      latestRef.current.compCount = safeCompCount;
      latestRef.current.compCountStr = String(safeCompCount);
    }

    const err = validateConcreteInputs('analysis');
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);

    const input: FlexureAnalysisInput = {
      geometry: {
        sectionType: s.sectionType,
        b: s.b,
        h: s.h,
        cover: s.cover,
        bw: s.sectionType === 't_beam' || s.sectionType === 'l_beam' ? s.bw : s.b,
        hf: s.sectionType === 't_beam' || s.sectionType === 'l_beam' ? s.hf : 0,
        spanLength: s.spanL,
        clearWebDistance: s.clearWebDist,
        isInteriorBeam: s.sectionType === 't_beam'
      },
      material: {
        fc: s.fc,
        fy: s.fy,
        fyt: s.fyt,
        lambda: 1.0,
        Es: 200000
      },
      tensionBars: {
        count: safeTensionCount,
        diameter: s.tensionDia,
        layers: s.layers
      },
      compressionBars:
        s.sectionType === 'rectangular_double'
          ? {
              count: safeCompCount,
              diameter: s.compDia,
              dPrime: s.dPrime
            }
          : undefined,
      Mu_applied: s.MuApplied
    };

    try {
      const res = analyzeConcreteFlexure(input);
      setAnalysisResult(res);
    } catch (e) {
      setValidationError(e instanceof Error ? e.message : 'Parameter analisis tidak valid.');
    }
  };

  // Run Design Handler
  const handleRunDesign = () => {
    const err = validateConcreteInputs('design');
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    const s = latestRef.current;

    const input: FlexureDesignInput = {
      sectionType: s.sectionType,
      Mu: s.MuApplied,
      material: {
        fc: s.fc,
        fy: s.fy,
        fyt: s.fyt,
        lambda: 1.0,
        Es: 200000
      },
      cover: s.cover,
      stirrupDiameter: s.stirrupDia,
      preferredBarDiameter: s.tensionDia,
      b: s.sectionType === 'rectangular_single' || s.sectionType === 'rectangular_double' ? s.b : undefined,
      h: s.h > 0 ? s.h : undefined,
      bw: s.bw,
      hf: s.hf,
      spanLength: s.spanL,
      clearWebDistance: s.clearWebDist,
      isInteriorBeam: s.sectionType === 't_beam'
    };

    try {
      const res = designConcreteFlexure(input);
      setDesignResult(res);
    } catch (e) {
      setValidationError(e instanceof Error ? e.message : 'Parameter desain tidak valid.');
    }
  };

  // Run Shear Design Handler
  const handleRunShear = () => {
    const err = validateConcreteInputs('shear');
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    const s = latestRef.current;

    const dVal = s.h - s.cover - s.stirrupDia - s.tensionDia / 2.0;
    const input: ShearDesignInput = {
      Vu: s.VuApplied,
      bw: s.sectionType === 't_beam' || s.sectionType === 'l_beam' ? s.bw : s.b,
      d: dVal,
      h: s.h,
      material: {
        fc: s.fc,
        fy: s.fy,
        fyt: s.fyt,
        lambda: 1.0,
        Es: 200000
      },
      stirrupDiameter: s.stirrupDia,
      legsCount: s.legsCount,
      beamSpanL: s.spanL,
      supportWidth: 400
    };

    try {
      const res = designConcreteShear(input);
      setShearResult(res);
    } catch (e) {
      setValidationError(e instanceof Error ? e.message : 'Parameter desain geser tidak valid.');
    }
  };

  // Auto run initial calculation on mount / sectionType switch
  React.useEffect(() => {
    handleRunAnalysis();
  }, [sectionType]);

  // Synchronized section strain/stress parameters for Design mode visualizer
  const designSectionAnalysis = React.useMemo<FlexureAnalysisOutput | null>(() => {
    if (subModule !== 'design' || !designResult?.chosenDesign) return null;
    const cd = designResult.chosenDesign;
    const isDouble = cd.reinforcementType === 'Doubly Reinforced' && (cd.compressionBarsCount || 0) > 0;
    try {
      return analyzeConcreteFlexure({
        geometry: {
          sectionType: isDouble ? 'rectangular_double' : sectionType,
          b: cd.b,
          h: cd.h,
          d: cd.d,
          cover,
          bw: sectionType === 't_beam' || sectionType === 'l_beam' ? bw : cd.b,
          hf: sectionType === 't_beam' || sectionType === 'l_beam' ? hf : 0,
          spanLength: spanL,
          clearWebDistance: clearWebDist,
          isInteriorBeam: sectionType === 't_beam'
        },
        material: {
          fc: designResult.material.fc,
          fy: designResult.material.fy,
          fyt: designResult.material.fyt,
          lambda: designResult.material.lambda,
          Es: designResult.material.Es
        },
        tensionBars: {
          count: cd.tensionBarsCount,
          diameter: cd.tensionBarDiameter,
          layers: cd.layers
        },
        compressionBars: isDouble
          ? {
              count: cd.compressionBarsCount || 0,
              diameter: cd.compressionBarDiameter || 19,
              dPrime: cd.dPrime || dPrime
            }
          : undefined,
        stirrupDiameter: stirrupDia,
        Mu_applied: designResult.Mu
      });
    } catch {
      return null;
    }
  }, [subModule, designResult, sectionType, cover, bw, hf, spanL, clearWebDist, dPrime, stirrupDia]);

  const recommendationUnits = React.useMemo(
    () => ({
      unitSystem,
      convertDim,
      convertArea,
      convertForce,
      convertMoment,
      convertStress,
      symbols: {
        dim: symbols.dim,
        area: symbols.area,
        force: symbols.force,
        moment: symbols.moment,
        stress: symbols.stress
      }
    }),
    [unitSystem, convertDim, convertArea, convertForce, convertMoment, convertStress, symbols]
  );

  const flexureRecommendations = React.useMemo<ConcreteRecommendation[]>(() => {
    if (subModule !== 'analysis' || !analysisResult) return [];
    return generateFlexureRecommendations({
      sectionType,
      b,
      h,
      bw,
      hf,
      spanL,
      clearWebDist,
      cover,
      fc,
      fy,
      fyt,
      tensionCount,
      tensionDia,
      layers,
      compCount,
      compDia,
      dPrime,
      stirrupDia,
      MuApplied,
      currentResult: analysisResult,
      units: recommendationUnits
    });
  }, [
    subModule,
    analysisResult,
    sectionType,
    b,
    h,
    bw,
    hf,
    spanL,
    clearWebDist,
    cover,
    fc,
    fy,
    fyt,
    tensionCount,
    tensionDia,
    layers,
    compCount,
    compDia,
    dPrime,
    stirrupDia,
    MuApplied,
    recommendationUnits
  ]);

  const shearRecommendations = React.useMemo<ConcreteRecommendation[]>(() => {
    if (subModule !== 'shear' || !shearResult) return [];
    return generateShearRecommendations({
      sectionType,
      b,
      h,
      bw,
      cover,
      fc,
      fy,
      fyt,
      tensionDia,
      stirrupDia,
      legsCount,
      spanL,
      VuApplied,
      currentResult: shearResult,
      units: recommendationUnits
    });
  }, [
    subModule,
    shearResult,
    sectionType,
    b,
    h,
    bw,
    cover,
    fc,
    fy,
    fyt,
    tensionDia,
    stirrupDia,
    legsCount,
    spanL,
    VuApplied,
    recommendationUnits
  ]);

  const handleApplyRecommendation = (rec: ConcreteRecommendation) => {
    const p = rec.patch;
    const nextRef = { ...latestRef.current };

    setEmptyFields({});
    nextRef.emptyFields = {};
    setValidationError(null);

    if (p.sectionType !== undefined) {
      setSectionType(p.sectionType);
      nextRef.sectionType = p.sectionType;
    }
    if (p.b !== undefined) {
      setB(p.b);
      nextRef.b = p.b;
    }
    if (p.h !== undefined) {
      setH(p.h);
      nextRef.h = p.h;
    }
    if (p.bw !== undefined) {
      setBw(p.bw);
      nextRef.bw = p.bw;
    }
    if (p.fc !== undefined) {
      setFc(p.fc);
      nextRef.fc = p.fc;
    }
    if (p.fy !== undefined) {
      setFy(p.fy);
      nextRef.fy = p.fy;
    }
    if (p.tensionCount !== undefined) {
      setTensionCount(p.tensionCount);
      setTensionCountStr(String(p.tensionCount));
      nextRef.tensionCount = p.tensionCount;
      nextRef.tensionCountStr = String(p.tensionCount);
    }
    if (p.tensionDia !== undefined) {
      setTensionDia(p.tensionDia);
      nextRef.tensionDia = p.tensionDia;
    }
    if (p.layers !== undefined) {
      setLayers(p.layers);
      nextRef.layers = p.layers;
    }
    if (p.compCount !== undefined) {
      setCompCount(p.compCount);
      setCompCountStr(String(p.compCount));
      nextRef.compCount = p.compCount;
      nextRef.compCountStr = String(p.compCount);
    }
    if (p.compDia !== undefined) {
      setCompDia(p.compDia);
      nextRef.compDia = p.compDia;
    }
    if (p.dPrime !== undefined) {
      setDPrime(p.dPrime);
      nextRef.dPrime = p.dPrime;
    }

    latestRef.current = nextRef;
    setPresetVersion(v => v + 1);

    if (subModule === 'shear') {
      handleRunShear();
    } else {
      handleRunAnalysis();
    }
  };

  const renderRecommendationsPanel = (items: ConcreteRecommendation[]) => {
    if (items.length === 0) return null;
    return (
      <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-500/20 border border-amber-300/70 dark:border-amber-500/40 flex items-center justify-center shrink-0">
              <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-[#0F172A] dark:text-slate-100">
                Rekomendasi Solusi Penampang
              </h4>
              <p className="text-[11px] text-[#475569] dark:text-slate-300">
                Estimasi alternatif berbasis input aktif — verifikasi dengan perhitungan SNI penuh setelah diterapkan.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-white/90 dark:bg-slate-800 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300">
            ESTIMASI SNI 2847:2013
          </span>
        </div>

        <div className="space-y-2.5">
          {items.map(rec => (
            <div
              key={rec.id}
              className="bg-white dark:bg-slate-900/90 border border-[#E2E8F0] dark:border-slate-700/80 rounded-xl p-3.5 shadow-2xs transition hover:border-sky-300 dark:hover:border-sky-500/50"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700">
                      {rec.badge}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        rec.isCompliantCandidate
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                      }`}
                    >
                      {rec.isCompliantCandidate ? 'Memenuhi Syarat SNI' : 'Estimasi Peningkatan'}
                    </span>
                  </div>
                  <div className="font-bold text-xs text-[#0F172A] dark:text-slate-100">
                    {rec.title}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed">
                    {rec.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleApplyRecommendation(rec)}
                  className="shrink-0 self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-xs font-semibold shadow-2xs active:scale-[0.98] transition cursor-pointer"
                >
                  <span>Terapkan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]">
                <span className="font-mono font-semibold text-[#0369A1] dark:text-sky-300">
                  {rec.impactSummary}
                </span>
                <span className="text-[#64748B] dark:text-slate-400">
                  {rec.sniNote}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Save calculation to History
  const handleSaveCalculation = () => {
    if (!currentUser) return;
    if (subModule === 'analysis' && analysisResult) {
      DatabaseService.saveCalculationRecord({
        userId: currentUser.uid,
        userEmail: currentUser.email,
        title: `Analisis Lentur Balok ${sectionType} (${b}×${h} mm)`,
        category: 'concrete_design',
        subType: sectionType,
        standard: 'SNI 2847:2013 / Agus Setiawan',
        summary: `Mu = ${MuApplied} kN.m, φMn = ${analysisResult.phiMn.toFixed(2)} kN.m, As = ${analysisResult.As.toFixed(1)} mm² (${analysisResult.isAdequate ? 'Aman' : 'Tidak Memenuhi'})`,
        status: analysisResult.isAdequate ? 'safe' : 'unsafe',
        inputData: { b, h, fc, fy, tensionCount, tensionDia, sectionType },
        resultData: analysisResult
      });
    } else if (subModule === 'design' && designResult) {
      DatabaseService.saveCalculationRecord({
        userId: currentUser.uid,
        userEmail: currentUser.email,
        title: `Desain Balok Beton Bertulang (Mu = ${MuApplied} kN.m)`,
        category: 'concrete_design',
        subType: 'design_optimum',
        standard: 'SNI 2847:2013 / Agus Setiawan',
        summary: `Rekomendasi: ${designResult.chosenDesign.name}, φMn = ${designResult.chosenDesign.phiMn} kN.m`,
        status: 'optimized',
        inputData: { MuApplied, fc, fy },
        resultData: designResult
      });
    } else if (subModule === 'shear' && shearResult) {
      DatabaseService.saveCalculationRecord({
        userId: currentUser.uid,
        userEmail: currentUser.email,
        title: `Desain Tulangan Sengkang Geser (Vu = ${VuApplied} kN)`,
        category: 'shear_design',
        subType: 'stirrup_design',
        standard: 'SNI 2847:2013 / Agus Setiawan',
        summary: `Tumpuan: D${stirrupDia}-${shearResult.s_selected_support} mm | Lapangan: D${stirrupDia}-${shearResult.s_selected_field} mm`,
        status: shearResult.isSectionAdequate ? 'safe' : 'unsafe',
        inputData: { VuApplied, fc, fyt, bw, h },
        resultData: shearResult
      });
    }

    setSavedNotification(true);
    setTimeout(() => setSavedNotification(false), 2500);
  };

  // Textbook Example Preset Loader
  const loadExamplePreset = (exName: string) => {
    setEmptyFields({});
    latestRef.current.emptyFields = {};
    setValidationError(null);
    setPresetVersion(v => v + 1);

    if (exName === 'contoh_3_2') {
      // Contoh 3.2: b=300, d=550, 3D29, fc=20, fy=400
      setB(300);
      setH(600);
      setFc(20);
      setFy(400);
      setSectionType('rectangular_single');
      setTensionCount(3);
      setTensionCountStr('3');
      setTensionDia(29);
      setLayers(1);
      setMuApplied(300);
      latestRef.current = {
        ...latestRef.current,
        b: 300, h: 600, fc: 20, fy: 400, sectionType: 'rectangular_single',
        tensionCount: 3, tensionCountStr: '3', tensionDia: 29, layers: 1, MuApplied: 300
      };
    } else if (exName === 'contoh_3_7') {
      // Contoh 3.7: b=300, d=600, 6D29 (tarik), 3D22 (tekan), fc=25, fy=400, d'=50
      setB(300);
      setH(700);
      setFc(25);
      setFy(400);
      setSectionType('rectangular_double');
      setTensionCount(6);
      setTensionCountStr('6');
      setTensionDia(29);
      setLayers(2);
      setCompCount(3);
      setCompCountStr('3');
      setCompDia(22);
      setDPrime(50);
      setMuApplied(700);
      latestRef.current = {
        ...latestRef.current,
        b: 300, h: 700, fc: 25, fy: 400, sectionType: 'rectangular_double',
        tensionCount: 6, tensionCountStr: '6', tensionDia: 29, layers: 2,
        compCount: 3, compCountStr: '3', compDia: 22, dPrime: 50, MuApplied: 700
      };
    } else if (exName === 'contoh_3_9') {
      // Contoh 3.9: Balok T, be=1750, bw=300, hf=120, d=510, h=600, 6D22, fc=25, fy=400
      setSectionType('t_beam');
      setB(1750);
      setBw(300);
      setHf(120);
      setH(600);
      setSpanL(7.0);
      setClearWebDist(2.7);
      setFc(25);
      setFy(400);
      setTensionCount(6);
      setTensionCountStr('6');
      setTensionDia(22);
      setLayers(2);
      setMuApplied(380);
      latestRef.current = {
        ...latestRef.current,
        sectionType: 't_beam', b: 1750, bw: 300, hf: 120, h: 600,
        spanL: 7.0, clearWebDist: 2.7, fc: 25, fy: 400,
        tensionCount: 6, tensionCountStr: '6', tensionDia: 22, layers: 2, MuApplied: 380
      };
    } else if (exName === 'contoh_5_1') {
      // Contoh 5.1 & 5.2 Shear: bw=350, d=585, h=650, fc=20, fyt=400, Vu=317.89 kN
      setSubModule('shear');
      setB(350);
      setBw(350);
      setH(650);
      setFc(20);
      setFyt(400);
      setVuApplied(317.9);
      setStirrupDia(10);
      setLegsCount(2);
      latestRef.current = {
        ...latestRef.current,
        b: 350, bw: 350, h: 650, fc: 20, fyt: 400, VuApplied: 317.9, stirrupDia: 10, legsCount: 2
      };
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-white dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-800 rounded-3xl p-5 gap-4 shadow-sm dark:shadow-xl">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToDashboard}
            className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white font-mono transition border border-[#E2E8F0] dark:border-slate-700"
          >
            ← Dashboard
          </button>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A] dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#0284C7] dark:text-sky-400" /> Modul Beton Bertulang (Reinforced Concrete)
            </h1>
            <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
              Perancangan Balok & Sengkang Geser Berdasarkan SNI 2847:2013 & Buku Agus Setiawan
            </p>
          </div>
        </div>

        {/* Sub-module Segmented Dock */}
        <div className="flex bg-slate-100/80 dark:bg-slate-800/80 p-1 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 self-start md:self-auto">
          <button
            onClick={() => { setSubModule('analysis'); handleRunAnalysis(); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              subModule === 'analysis' ? 'bg-[#0284C7] dark:bg-sky-600 text-white shadow-sm' : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            1. Analisis Lentur
          </button>
          <button
            onClick={() => { setSubModule('design'); handleRunDesign(); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              subModule === 'design' ? 'bg-[#0284C7] dark:bg-sky-600 text-white shadow-sm' : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            2. Desain Penampang
          </button>
          <button
            onClick={() => { setSubModule('shear'); handleRunShear(); }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              subModule === 'shear' ? 'bg-[#0284C7] dark:bg-sky-600 text-white shadow-sm' : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            3. Desain Geser / Sengkang
          </button>
        </div>
      </div>

      {/* Preset Examples Helper */}
      <div className="flex flex-wrap items-center justify-between bg-white dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-800 p-3.5 rounded-2xl gap-2 text-xs shadow-xs dark:shadow-lg">
        <span className="text-[#0F172A] dark:text-slate-100 font-semibold flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
          Muat Contoh Soal Buku Agus Setiawan:
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setSubModule('analysis'); loadExamplePreset('contoh_3_2'); setTimeout(handleRunAnalysis, 50); }}
            className="px-3 py-1 bg-slate-50 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-sky-500/15 text-[#475569] dark:text-slate-300 hover:text-[#0369A1] dark:hover:text-sky-300 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-200 dark:hover:border-sky-500/40 text-[11px] font-medium transition"
          >
            Contoh 3.2 (Tulangan Tunggal 3D29)
          </button>
          <button
            onClick={() => { setSubModule('analysis'); loadExamplePreset('contoh_3_7'); setTimeout(handleRunAnalysis, 50); }}
            className="px-3 py-1 bg-slate-50 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-sky-500/15 text-[#475569] dark:text-slate-300 hover:text-[#0369A1] dark:hover:text-sky-300 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-200 dark:hover:border-sky-500/40 text-[11px] font-medium transition"
          >
            Contoh 3.7 (Tulangan Rangkap 6D29 + 3D22)
          </button>
          <button
            onClick={() => { setSubModule('analysis'); loadExamplePreset('contoh_3_9'); setTimeout(handleRunAnalysis, 50); }}
            className="px-3 py-1 bg-slate-50 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-sky-500/15 text-[#475569] dark:text-slate-300 hover:text-[#0369A1] dark:hover:text-sky-300 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-200 dark:hover:border-sky-500/40 text-[11px] font-medium transition"
          >
            Contoh 3.9 (Balok T Monolit Pelat)
          </button>
          <button
            onClick={() => { loadExamplePreset('contoh_5_1'); setTimeout(handleRunShear, 50); }}
            className="px-3 py-1 bg-slate-50 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-sky-500/15 text-[#475569] dark:text-slate-300 hover:text-[#0369A1] dark:hover:text-sky-300 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-200 dark:hover:border-sky-500/40 text-[11px] font-medium transition"
          >
            Contoh 5.2 (Desain Sengkang Balok)
          </button>
        </div>
      </div>

      {/* Validation Warning Banner */}
      {validationError && (
        <div className="bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 px-4 py-3 rounded-2xl text-xs flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{validationError}</span>
          </div>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            className="text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white font-bold px-1.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Input Parameters Form */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-800 rounded-3xl p-5 shadow-sm dark:shadow-xl space-y-4 text-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
            <h2 className="font-bold text-[#0F172A] dark:text-slate-100 text-sm flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#0284C7] dark:text-sky-400" /> Parameter Input & Geometri
            </h2>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              {unitSystem === 'si' ? 'SI Metrik (mm, MPa, kN·m)' : 'Imperial (in, ksi, kip·ft)'}
            </span>
          </div>

          {/* Section Type Selector */}
          <div>
            <label className="block text-[#0F172A] dark:text-slate-200 font-semibold mb-2">Bentuk & Konfigurasi Penampang</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSectionType('rectangular_single')}
                className={`py-2 px-3 rounded-xl border text-left transition ${
                  sectionType === 'rectangular_single'
                    ? 'bg-sky-50 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/50 text-[#0369A1] dark:text-sky-300 font-bold shadow-xs'
                    : 'bg-white dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                1. Persegi Tunggal
              </button>
              <button
                type="button"
                onClick={() => setSectionType('rectangular_double')}
                className={`py-2 px-3 rounded-xl border text-left transition ${
                  sectionType === 'rectangular_double'
                    ? 'bg-sky-50 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/50 text-[#0369A1] dark:text-sky-300 font-bold shadow-xs'
                    : 'bg-white dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                2. Persegi Rangkap
              </button>
              <button
                type="button"
                onClick={() => setSectionType('t_beam')}
                className={`py-2 px-3 rounded-xl border text-left transition ${
                  sectionType === 't_beam'
                    ? 'bg-sky-50 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/50 text-[#0369A1] dark:text-sky-300 font-bold shadow-xs'
                    : 'bg-white dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                3. Balok Penampang T
              </button>
              <button
                type="button"
                onClick={() => setSectionType('l_beam')}
                className={`py-2 px-3 rounded-xl border text-left transition ${
                  sectionType === 'l_beam'
                    ? 'bg-sky-50 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/50 text-[#0369A1] dark:text-sky-300 font-bold shadow-xs'
                    : 'bg-white dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                4. Balok Penampang L
              </button>
            </div>
          </div>

          {/* Material Properties */}
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
            <span className="font-semibold text-[#0F172A] dark:text-slate-100 block">Karakteristik Material Beton & Baja</span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Kuat Tekan Beton f'c ({symbols.stress})</label>
                <UnitNumberInput
                  valueSI={fc}
                  convert={convertStress}
                  toSI={toSIStress}
                  onChangeSI={setFc}
                  onEmptyChange={empty => setFieldEmpty('fc', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={unitSystem === 'si' ? 1 : 2}
                  min="0.1"
                />
              </div>
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Kuat Leleh Lentur fy ({symbols.stress})</label>
                <UnitNumberInput
                  valueSI={fy}
                  convert={convertStress}
                  toSI={toSIStress}
                  onChangeSI={setFy}
                  onEmptyChange={empty => setFieldEmpty('fy', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={unitSystem === 'si' ? 1 : 2}
                  min="0.1"
                />
              </div>
            </div>
          </div>

          {/* Section Geometry */}
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
            <span className="font-semibold text-[#0F172A] dark:text-slate-100 block">Dimensi Geometri Penampang</span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">
                  {sectionType === 't_beam' || sectionType === 'l_beam' ? `Lebar Sayap be (${symbols.dim})` : `Lebar Balok b (${symbols.dim})`}
                </label>
                <UnitNumberInput
                  valueSI={b}
                  convert={convertDim}
                  toSI={toSIDim}
                  onChangeSI={setB}
                  onEmptyChange={empty => setFieldEmpty('b', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={unitSystem === 'si' ? 0 : 2}
                  min="1"
                />
              </div>
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Tinggi Total Balok h ({symbols.dim})</label>
                <UnitNumberInput
                  valueSI={h}
                  convert={convertDim}
                  toSI={toSIDim}
                  onChangeSI={setH}
                  onEmptyChange={empty => setFieldEmpty('h', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={unitSystem === 'si' ? 0 : 2}
                  min="1"
                />
              </div>
            </div>

            {/* If T or L Beam */}
            {(sectionType === 't_beam' || sectionType === 'l_beam') && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0] dark:border-slate-700/70">
                <div>
                  <label className="text-[#475569] dark:text-slate-300 block mb-1">Lebar Badan bw ({symbols.dim})</label>
                  <UnitNumberInput
                    valueSI={bw}
                    convert={convertDim}
                    toSI={toSIDim}
                    onChangeSI={setBw}
                    onEmptyChange={empty => setFieldEmpty('bw', empty)}
                    resetTrigger={presetVersion}
                    unitSystem={unitSystem}
                    decimals={unitSystem === 'si' ? 0 : 2}
                    min="1"
                  />
                </div>
                <div>
                  <label className="text-[#475569] dark:text-slate-300 block mb-1">Tebal Sayap hf ({symbols.dim})</label>
                  <UnitNumberInput
                    valueSI={hf}
                    convert={convertDim}
                    toSI={toSIDim}
                    onChangeSI={setHf}
                    onEmptyChange={empty => setFieldEmpty('hf', empty)}
                    resetTrigger={presetVersion}
                    unitSystem={unitSystem}
                    decimals={unitSystem === 'si' ? 0 : 2}
                    min="1"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Reinforcement Input (for Analysis) or Action Loading */}
          {subModule === 'analysis' && (
            <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
              <span className="font-semibold text-[#0F172A] dark:text-slate-100 block">Tulangan Terpasang & Beban Momen</span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#475569] dark:text-slate-300 block mb-1">Jumlah Tulangan Tarik (n)</label>
                  <input
                    type="number"
                    value={tensionCountStr}
                    onChange={e => {
                      const raw = e.target.value;
                      setTensionCountStr(raw);
                      latestRef.current.tensionCountStr = raw;
                      const parsed = parseInt(raw, 10);
                      if (!isNaN(parsed) && parsed >= 2 && parsed <= 16) {
                        setTensionCount(parsed);
                        latestRef.current.tensionCount = parsed;
                      }
                    }}
                    onBlur={() => {
                      const parsed = parseInt(tensionCountStr, 10);
                      const normalized = isNaN(parsed) ? 2 : Math.min(16, Math.max(2, parsed));
                      setTensionCount(normalized);
                      setTensionCountStr(String(normalized));
                      latestRef.current.tensionCount = normalized;
                      latestRef.current.tensionCountStr = String(normalized);
                    }}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                    min="2"
                    max="16"
                  />
                </div>
                <div>
                  <label className="text-[#475569] dark:text-slate-300 block mb-1">Diameter Tulangan Tarik</label>
                  <select
                    value={tensionDia}
                    onChange={e => setTensionDia(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                  >
                    {STANDARD_REBARS.filter(r => r.diameter >= 12).map(r => (
                      <option key={r.diameter} value={r.diameter}>
                        {r.label} (A={fmtDisp(convertArea(r.area), unitSystem === 'si' ? 0 : 2)} {symbols.area})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Compression rebar if doubly reinforced */}
              {sectionType === 'rectangular_double' && (
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-700/70 grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[#475569] dark:text-slate-300 block mb-1">Tulangan Tekan (n')</label>
                    <input
                      type="number"
                      value={compCountStr}
                      onChange={e => {
                        const raw = e.target.value;
                        setCompCountStr(raw);
                        latestRef.current.compCountStr = raw;
                        const parsed = parseInt(raw, 10);
                        if (!isNaN(parsed) && parsed >= 2 && parsed <= 16) {
                          setCompCount(parsed);
                          latestRef.current.compCount = parsed;
                        }
                      }}
                      onBlur={() => {
                        const parsed = parseInt(compCountStr, 10);
                        const normalized = isNaN(parsed) ? 2 : Math.min(16, Math.max(2, parsed));
                        setCompCount(normalized);
                        setCompCountStr(String(normalized));
                        latestRef.current.compCount = normalized;
                        latestRef.current.compCountStr = String(normalized);
                      }}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                      min="2"
                      max="16"
                    />
                  </div>
                  <div>
                    <label className="text-[#475569] dark:text-slate-300 block mb-1">Diameter Tulangan Tekan</label>
                    <select
                      value={compDia}
                      onChange={e => setCompDia(Number(e.target.value))}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                    >
                      {STANDARD_REBARS.filter(r => r.diameter >= 12).map(r => (
                        <option key={r.diameter} value={r.diameter}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Momen Terfaktor Mu ({symbols.moment})</label>
                <UnitNumberInput
                  valueSI={MuApplied}
                  convert={convertMoment}
                  toSI={toSIMoment}
                  onChangeSI={setMuApplied}
                  onEmptyChange={empty => setFieldEmpty('mu', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={2}
                  min="0.01"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-bold focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                />
              </div>
            </div>
          )}

          {/* Loading Input for Design Module */}
          {subModule === 'design' && (
            <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
              <span className="font-semibold text-[#0F172A] dark:text-slate-100 block">Kebutuhan Momen Rencana Desain</span>
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Momen Terfaktor Mu yang Harus Dipikul ({symbols.moment})</label>
                <UnitNumberInput
                  valueSI={MuApplied}
                  convert={convertMoment}
                  toSI={toSIMoment}
                  onChangeSI={setMuApplied}
                  onEmptyChange={empty => setFieldEmpty('mu', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={2}
                  min="0.01"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-bold text-sm focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                />
              </div>
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Diameter Tulangan Tarik yang Diutamakan</label>
                <select
                  value={tensionDia}
                  onChange={e => setTensionDia(Number(e.target.value))}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                >
                  {STANDARD_REBARS.filter(r => r.diameter >= 16).map(r => (
                    <option key={r.diameter} value={r.diameter}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Loading Input for Shear Module */}
          {subModule === 'shear' && (
            <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
              <span className="font-semibold text-[#0F172A] dark:text-slate-100 block">Parameter Gaya Geser & Sengkang</span>
              <div>
                <label className="text-[#475569] dark:text-slate-300 block mb-1">Gaya Geser Terfaktor Vu pada Penampang Kritis ({symbols.force})</label>
                <UnitNumberInput
                  valueSI={VuApplied}
                  convert={convertForce}
                  toSI={toSIForce}
                  onChangeSI={setVuApplied}
                  onEmptyChange={empty => setFieldEmpty('vu', empty)}
                  resetTrigger={presetVersion}
                  unitSystem={unitSystem}
                  decimals={2}
                  min="0.01"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-bold text-sm focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#475569] dark:text-slate-300 block mb-1">Diameter Sengkang</label>
                  <select
                    value={stirrupDia}
                    onChange={e => setStirrupDia(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                  >
                    <option value={10}>D10 (Standar)</option>
                    <option value={12}>D12</option>
                    <option value={13}>D13 (Heavy)</option>
                    <option value={16}>D16</option>
                  </select>
                </div>
                <div>
                  <label className="text-[#475569] dark:text-slate-300 block mb-1">Jumlah Kaki Sengkang</label>
                  <select
                    value={legsCount}
                    onChange={e => setLegsCount(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8]"
                  >
                    <option value={2}>2 Kaki (Standar U)</option>
                    <option value={3}>3 Kaki</option>
                    <option value={4}>4 Kaki (Balok Lebar)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Action Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                if (subModule === 'analysis') handleRunAnalysis();
                else if (subModule === 'design') handleRunDesign();
                else handleRunShear();
              }}
              className="w-full py-3 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-sky-600 dark:hover:bg-sky-500 text-white font-bold text-xs shadow-sm active:scale-[0.99] transition flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-white" />
              {subModule === 'analysis' ? 'Jalankan Analisis Kapasitas Lentur' : subModule === 'design' ? 'Jalankan Desain & Optimasi Dimensi' : 'Hitung Kebutuhan Tulangan Geser'}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Visualizer & Transparent Engineering Results */}
        <div className="lg:col-span-7 space-y-6">
          {/* Visualizer Display */}
          {subModule !== 'shear' ? (() => {
            const activeVisCalc = subModule === 'design' ? designSectionAnalysis : analysisResult;
            const activeChosen = subModule === 'design' ? designResult?.chosenDesign : null;
            const visB = activeChosen?.b ?? (Number.isFinite(b) && b > 0 ? b : 300);
            const visH = activeChosen?.h ?? (Number.isFinite(h) && h > 0 ? h : 550);
            const visTensionCount = activeChosen?.tensionBarsCount ?? tensionCount;
            const visTensionDia = activeChosen?.tensionBarDiameter ?? tensionDia;
            const visLayers = activeChosen?.layers ?? layers;
            const visCompCount = activeChosen
              ? activeChosen.compressionBarsCount || 0
              : sectionType === 'rectangular_double'
              ? compCount
              : 0;
            const visCompDia = activeChosen?.compressionBarDiameter ?? compDia;
            const visD =
              activeVisCalc?.d ??
              activeChosen?.d ??
              Math.max(50, visH - cover - stirrupDia - visTensionDia / 2.0);
            const visDPrime = activeVisCalc?.dPrime ?? activeChosen?.dPrime ?? dPrime;
            const visSectionType: ConcreteSectionType =
              activeChosen && activeChosen.reinforcementType === 'Doubly Reinforced'
                ? 'rectangular_double'
                : sectionType;

            return (
              <ConcreteSectionVisualizer
                sectionType={visSectionType}
                b={visB}
                h={visH}
                d={visD}
                bw={Number.isFinite(bw) && bw > 0 ? bw : 300}
                hf={Number.isFinite(hf) && hf > 0 ? hf : 120}
                fc={Number.isFinite(fc) && fc > 0 ? fc : 25}
                fy={Number.isFinite(fy) && fy > 0 ? fy : 400}
                Es={200000}
                cover={cover}
                stirrupDia={stirrupDia}
                tensionCount={visTensionCount}
                tensionDia={visTensionDia}
                layers={visLayers}
                compressionCount={visCompCount}
                compressionDia={visCompDia}
                dPrime={visDPrime}
                a={activeVisCalc?.a}
                c={activeVisCalc?.c}
                beta1={activeVisCalc?.beta1}
                As={activeVisCalc?.As}
                AsPrime={activeVisCalc?.AsPrime}
                eps_t={activeVisCalc?.eps_t}
                fs_prime={activeVisCalc?.fs_prime}
              />
            );
          })() : (
            shearResult && (
              <StirrupElevationVisualizer
                spanL={spanL}
                h={Number.isFinite(h) && h > 0 ? h : 550}
                bw={
                  sectionType === 't_beam' || sectionType === 'l_beam'
                    ? (Number.isFinite(bw) && bw > 0 ? bw : 300)
                    : (Number.isFinite(b) && b > 0 ? b : 300)
                }
                zones={shearResult.zones}
                totalStirrupCount={shearResult.totalStirrupCount}
                longitudinalSuspenderBars={shearResult.longitudinalSuspenderBars}
              />
            )
          )}

          {/* Results Summary Card */}
          <div className="bg-white dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-800 rounded-3xl p-5 shadow-sm dark:shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold text-[#0F172A] dark:text-slate-100 uppercase tracking-wider">
                  Hasil Perhitungan Teknik
                </span>
                <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">SNI 2847:2013</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {currentUser && (
                  <button
                    onClick={handleSaveCalculation}
                    className="flex items-center gap-1.5 px-3 py-1 bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-[#0369A1] dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 rounded-xl text-xs font-medium transition cursor-pointer"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    {savedNotification ? 'Tersimpan!' : 'Simpan Riwayat'}
                  </button>
                )}
              </div>
            </div>

            {/* Analysis Output View */}
            {subModule === 'analysis' && analysisResult && (() => {
              const isFlexureFullyCompliant =
                analysisResult.isAdequate &&
                analysisResult.rho >= analysisResult.rhoMin &&
                analysisResult.eps_t >= 0.004;
              const isStrengthOkOnly = analysisResult.isAdequate && !isFlexureFullyCompliant;

              return (
              <div className="space-y-4">
                {/* Main status indicator */}
                <div
                  className={`p-4 rounded-xl border flex items-center justify-between ${
                    isFlexureFullyCompliant
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                      : isStrengthOkOnly
                      ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-300'
                      : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isFlexureFullyCompliant ? (
                      <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : isStrengthOkOnly ? (
                      <AlertTriangle className="w-7 h-7 text-amber-600 dark:text-amber-400 shrink-0" />
                    ) : (
                      <XCircle className="w-7 h-7 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <div>
                      <h3 className="font-bold text-sm">
                        {isFlexureFullyCompliant
                          ? 'PENAMPANG MEMENUHI SYARAT (AMAN)'
                          : isStrengthOkOnly
                          ? 'PENAMPANG TIDAK MEMENUHI SYARAT SNI (RASIO / DAKTILITAS)'
                          : 'PENAMPANG TIDAK MEMENUHI SYARAT'}
                      </h3>
                      <p className="text-xs opacity-90">
                        Kuat Momen Rencana φMn = {convertMoment(analysisResult.phiMn).toFixed(2)} {symbols.moment} {analysisResult.isAdequate ? '≥' : '<'} Mu = {fmtDisp(convertMoment(MuApplied), 2)} {symbols.moment} (Rasio Kapasitas = {((MuApplied / (analysisResult.phiMn || 1)) * 100).toFixed(1)}%)
                        {isStrengthOkOnly && (
                          <>
                            {' • '}
                            {analysisResult.rho < analysisResult.rhoMin
                              ? `ρ (${analysisResult.rho.toFixed(5)}) < ρ_min (${analysisResult.rhoMin.toFixed(5)})`
                              : `ε_t (${analysisResult.eps_t.toFixed(5)}) < 0.004`}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-slate-100">
                    φ = {analysisResult.phi.toFixed(3)}
                  </span>
                </div>

                {/* Actionable Section Recommendations (shown only when non-compliant) */}
                {!isFlexureFullyCompliant && renderRecommendationsPanel(flexureRecommendations)}

                {/* Key Engineering Numbers Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Luas Tulangan As</span>
                    <span className="text-lg font-bold text-[#0F172A] dark:text-slate-100">{convertArea(analysisResult.As).toFixed(unitSystem === 'si' ? 1 : 2)}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">{symbols.area} ({tensionCount}D{tensionDia})</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Rasio Tulangan ρ</span>
                    <span className="text-lg font-bold text-[#0284C7] dark:text-sky-400">{analysisResult.rho.toFixed(5)}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">ρ_min = {analysisResult.rhoMin.toFixed(5)}</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Tinggi Blok Tekan a</span>
                    <span className="text-lg font-bold text-[#EA580C] dark:text-orange-400">{convertDim(analysisResult.a).toFixed(2)} {symbols.dim}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">Garis Netral c = {convertDim(analysisResult.c).toFixed(2)} {symbols.dim}</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Regangan Baja ε_t</span>
                    <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{analysisResult.eps_t.toFixed(5)}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">{analysisResult.failureType.split(' ')[0]}</span>
                  </div>
                </div>

                {/* Step-by-Step Transparent Formulas */}
                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
                  <h4 className="font-bold text-[#0F172A] dark:text-slate-100 text-xs flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0284C7] dark:text-sky-400" /> Tahapan & Substitusi Perhitungan Matematis
                  </h4>
                  <div className="space-y-2 text-xs divide-y divide-[#E2E8F0] dark:divide-slate-700">
                    {analysisResult.steps.map((st, sIdx) => (
                      <div key={sIdx} className="pt-2 first:pt-0">
                        <div className="font-semibold text-[#0369A1] dark:text-sky-300">{st.title}</div>
                        <div className="font-mono text-[11px] text-[#0F172A] dark:text-slate-100 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 p-2.5 rounded-lg my-1 space-y-0.5">
                          <div><span className="text-[#64748B] dark:text-slate-400">Rumus: </span>{st.formula}</div>
                          <div className="text-[#0284C7] dark:text-sky-400"><span className="text-[#64748B] dark:text-slate-400">Substitusi: </span>{st.substitution}</div>
                          <div className="text-emerald-700 dark:text-emerald-400 font-bold"><span className="text-[#64748B] dark:text-slate-400">Hasil: </span>{st.result}</div>
                        </div>
                        <p className="text-[11px] text-[#475569] dark:text-slate-300">{st.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              );
            })()}

            {/* Design Output View */}
            {subModule === 'design' && designResult && (
              <div className="space-y-4">
                <div className="p-3 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 rounded-xl text-xs text-[#0369A1] dark:text-sky-300">
                  Sistem mengevaluasi batasan daktilitas lentur (ρ ≤ ρ_maks, ε_t ≥ 0.005) dan menghasilkan kombinasi dimensi serta penulangan yang paling efisien.
                </div>

                {/* Alternatives List */}
                <div className="space-y-2.5">
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100 text-xs block">
                    Alternatif Desain Terverifikasi ({designResult.alternatives.length} Opsi):
                  </span>
                  {designResult.alternatives.map((alt, idx) => (
                    <div
                      key={alt.id}
                      className={`p-3.5 rounded-xl border transition ${
                        idx === 0
                          ? 'bg-sky-50/50 dark:bg-sky-500/10 border-[#0284C7] dark:border-sky-500/50 shadow-xs'
                          : 'bg-slate-50/70 dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#0F172A] dark:text-slate-100 text-sm">{alt.name}</span>
                            {idx === 0 && (
                              <span className="px-2 py-0.5 rounded text-[10px] bg-[#0284C7] dark:bg-sky-600 text-white font-bold">
                                REKOMENDASI UTAMA
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded text-[10px] bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300">
                              {alt.reinforcementType}
                            </span>
                          </div>
                          <p className="text-[#475569] dark:text-slate-300 text-xs mt-1">
                            Tulangan Tarik: <strong className="text-[#0369A1] dark:text-sky-300">{alt.tensionBarSummary}</strong>
                            {alt.compressionBarSummary && (
                              <> | Tulangan Tekan: <strong className="text-indigo-700 dark:text-indigo-300">{alt.compressionBarSummary}</strong></>
                            )}
                          </p>
                        </div>

                        <div className="text-right sm:self-center">
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold text-sm block">
                            φMn = {convertMoment(alt.phiMn).toFixed(2)} {symbols.moment}
                          </span>
                          <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                            Efisiensi: {(alt.efficiencyRatio * 100).toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-700/70 text-[11px] text-[#475569] dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                        {alt.reasons.map((r, rIdx) => (
                          <span key={rIdx} className="flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Shear Output View */}
            {subModule === 'shear' && shearResult && (
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-xl border flex items-center justify-between ${
                    shearResult.isSectionAdequate
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {shearResult.isSectionAdequate ? (
                      <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-7 h-7 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <div>
                      <h3 className="font-bold text-sm">
                        {shearResult.isSectionAdequate
                          ? 'PENAMPANG MEMADAI UNTUK BEBAN GESER'
                          : 'DIMENSI BALOK HARUS DIPERBESAR (Vs > Vs_maks)'}
                      </h3>
                      <p className="text-xs opacity-90">
                        {shearResult.shearRequirementType} (Vu = {fmtDisp(convertForce(VuApplied), 2)} {symbols.force})
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-slate-100">
                    φ = 0.75
                  </span>
                </div>

                {/* Actionable Shear Section Recommendations (shown only when non-compliant) */}
                {!shearResult.isSectionAdequate && renderRecommendationsPanel(shearRecommendations)}

                {/* Shear parameters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Kuat Geser Beton Vc</span>
                    <span className="text-lg font-bold text-[#0F172A] dark:text-slate-100">{convertForce(shearResult.Vc).toFixed(1)} {symbols.force}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">φVc = {convertForce(shearResult.phiVc).toFixed(1)} {symbols.force}</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Kuat Geser Sengkang Vs</span>
                    <span className="text-lg font-bold text-[#0284C7] dark:text-sky-400">{convertForce(shearResult.Vs_required).toFixed(1)} {symbols.force}</span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">Vs_maks = {convertForce(shearResult.Vs_max_limit).toFixed(1)} {symbols.force}</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Sengkang Tumpuan</span>
                    <span className="text-lg font-bold text-[#EA580C] dark:text-orange-400">
                      D{stirrupDia}-{fmtDisp(convertDim(shearResult.s_selected_support), unitSystem === 'si' ? 0 : 1)} {symbols.dim}
                    </span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">
                      {legsCount} kaki (s_maks = {fmtDisp(convertDim(shearResult.s_max_code), unitSystem === 'si' ? 0 : 1)} {symbols.dim})
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                    <span className="text-[#64748B] dark:text-slate-400 block text-[11px]">Sengkang Lapangan</span>
                    <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                      D{stirrupDia}-{fmtDisp(convertDim(shearResult.s_selected_field), unitSystem === 'si' ? 0 : 1)} {symbols.dim}
                    </span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">Total = {shearResult.totalStirrupCount} buah</span>
                  </div>
                </div>

                {/* Detailed steps */}
                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
                  <h4 className="font-bold text-[#0F172A] dark:text-slate-100 text-xs flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0284C7] dark:text-sky-400" /> Langkah Penyelesaian Desain Sengkang
                  </h4>
                  <div className="space-y-2 text-xs divide-y divide-[#E2E8F0] dark:divide-slate-700">
                    {shearResult.steps.map((st, sIdx) => (
                      <div key={sIdx} className="pt-2 first:pt-0">
                        <div className="font-semibold text-[#0369A1] dark:text-sky-300">{st.title}</div>
                        <div className="font-mono text-[11px] text-[#0F172A] dark:text-slate-100 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 p-2.5 rounded-lg my-1 space-y-0.5">
                          <div><span className="text-[#64748B] dark:text-slate-400">Rumus: </span>{st.formula}</div>
                          <div className="text-[#0284C7] dark:text-sky-400"><span className="text-[#64748B] dark:text-slate-400">Substitusi: </span>{st.substitution}</div>
                          <div className="text-emerald-700 dark:text-emerald-400 font-bold"><span className="text-[#64748B] dark:text-slate-400">Hasil: </span>{st.result}</div>
                        </div>
                        <p className="text-[11px] text-[#475569] dark:text-slate-300">{st.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
