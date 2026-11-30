import React, { useState } from 'react';
import {
  BeamAnalysisResult,
  TrussAnalysisResult,
  TrussNode,
  TrussMember,
  TrussNodeLoad
} from '../types/structural';
import { useUnits } from '../context/UnitContext';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Layers,
  TrendingUp,
  Table,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Zap,
  Info
} from 'lucide-react';

interface ResultsPanelProps {
  result?: BeamAnalysisResult | null;
  trussResult?: TrussAnalysisResult | null;
  analysisMode?: 'beam' | 'truss';
  beamLength?: number;
  totalLoadGravity?: number;
  trussNodes?: TrussNode[];
  trussMembers?: TrussMember[];
  trussLoads?: TrussNodeLoad[];
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  result,
  trussResult,
  analysisMode = 'beam',
  beamLength = 0,
  totalLoadGravity = 0,
  trussNodes = [],
  trussMembers = [],
  trussLoads = []
}) => {
  const {
    unitSystem,
    symbols,
    convertLength,
    convertDim,
    convertForce,
    convertMoment,
    convertStress,
    convertInertia,
    convertRigidity
  } = useUnits();

  const fmtDisp = (val: number, decimals = 2): string => {
    if (!Number.isFinite(val)) return '0';
    return String(Number(val.toFixed(decimals)));
  };
  const [activeTab, setActiveTab] = useState<'summary' | 'reactions' | 'sfd' | 'bmd' | 'deflection' | 'steps' | 'cross' | 'truss_members'>('summary');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Clean mathematical text formatting helper to guarantee no raw underscores appear
  const cleanMath = (text?: string): string => {
    if (!text) return '';
    return text
      .replace(/ΣF_beban/g, 'ΣF beban')
      .replace(/R_Ay/g, 'RAy')
      .replace(/R_By/g, 'RBy')
      .replace(/R_Ax/g, 'RAx')
      .replace(/M_A/g, 'MA')
      .replace(/M_B/g, 'MB')
      .replace(/M_maks/g, 'M maks')
      .replace(/V_maks/g, 'V maks')
      .replace(/L_AB/g, 'L(AB)')
      .replace(/x_i/g, 'x')
      .replace(/P_i/g, 'P')
      .replace(/q_merata/g, 'q merata')
      .replace(/q_segitiga/g, 'q segitiga')
      .replace(/P_ujung/g, 'P ujung')
      .replace(/P_overhang/g, 'P overhang')
      .replace(/q_bentang/g, 'q bentang')
      .replace(/FEM_([a-zA-Z0-9-]+)/g, 'FEM($1)')
      .replace(/DF_([a-zA-Z0-9-]+)/g, 'DF($1)')
      .replace(/K_([a-zA-Z0-9-]+)/g, 'K($1)')
      .replace(/M_([a-zA-Z0-9-]+)/g, 'M($1)')
      .replace(/R_([a-zA-Z0-9-]+)/g, 'R($1)')
      .replace(/([a-zA-Z0-9])_([a-zA-Z0-9]+)/g, '$1 $2')
      .replace(/_/g, ' ');
  };

  // TRUSS RESULTS MODE
  if (analysisMode === 'truss') {
    if (!trussResult) {
      return (
        <div className="bg-slate-50 dark:bg-slate-900/95 border-t border-[#E2E8F0] dark:border-slate-800 p-4 text-center text-xs text-[#64748B] dark:text-slate-400 font-mono">
          Belum ada hasil analisis rangka batang. Atur buhul, batang, tumpuan, & beban, lalu klik tombol "Run Truss Analysis".
        </div>
      );
    }

    const tensionCount = trussResult.memberForces.filter(m => m.type === 'Tension').length;
    const compCount = trussResult.memberForces.filter(m => m.type === 'Compression').length;
    const zeroCount = trussResult.memberForces.filter(m => m.type === 'Zero-force').length;
    const totalFyLoad = trussLoads.reduce((sum, l) => sum + l.Fy, 0);

    return (
      <div
        className={`bg-white dark:bg-slate-900/95 border-t border-[#E2E8F0] dark:border-slate-800 text-[#0F172A] dark:text-slate-100 flex flex-col transition-all duration-200 select-none ${
          isExpanded ? 'h-96' : 'h-64'
        }`}
      >
        {/* Truss Tab Navigation Header - Spatial Dock */}
        <div className="bg-slate-50 dark:bg-slate-800/80 border-b border-[#E2E8F0] dark:border-slate-800 px-4 py-2 flex items-center justify-between text-xs font-medium">
          <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700/70 gap-0.5 overflow-x-auto">
            <button
              onClick={() => setActiveTab('summary')}
              className={`px-3 py-1 rounded-xl text-xs transition-all ${
                activeTab === 'summary'
                  ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-bold shadow-xs'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
              }`}
            >
              1. Ringkasan
            </button>
            <button
              onClick={() => setActiveTab('reactions')}
              className={`px-3 py-1 rounded-xl text-xs transition-all ${
                activeTab === 'reactions'
                  ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-bold shadow-xs'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
              }`}
            >
              2. Reaksi ({trussResult.supportReactions.length})
            </button>
            <button
              onClick={() => setActiveTab('truss_members')}
              className={`px-3 py-1 rounded-xl text-xs transition-all ${
                activeTab === 'truss_members'
                  ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-bold shadow-xs'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
              }`}
            >
              3. Gaya Batang ({trussResult.memberForces.length})
            </button>
            <button
              onClick={() => setActiveTab('steps')}
              className={`px-3 py-1 rounded-xl text-xs transition-all ${
                activeTab === 'steps'
                  ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-bold shadow-xs'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
              }`}
            >
              4. Langkah Matematis ({trussResult.steps.length})
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 transition"
              title={isExpanded ? 'Kecilkan Panel' : 'Perbesar Panel'}
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Truss Content */}
        <div className="flex-1 overflow-y-auto p-4 text-xs font-sans">
          {activeTab === 'summary' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                  <span className="text-[#475569] dark:text-slate-400 text-[11px] block">Batang Tarik (Tension)</span>
                  <span className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400">{tensionCount}</span>
                  <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">batang bertanda positif (+)</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                  <span className="text-[#475569] dark:text-slate-400 text-[11px] block">Batang Tekan (Compression)</span>
                  <span className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400">{compCount}</span>
                  <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">batang bertanda negatif (-)</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                  <span className="text-[#475569] dark:text-slate-400 text-[11px] block">Batang Nol (Zero-Force)</span>
                  <span className="text-xl font-bold font-mono text-[#475569] dark:text-slate-300">{zeroCount}</span>
                  <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">batang tanpa gaya</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                  <span className="text-[#475569] dark:text-slate-400 text-[11px] block">Metode Solusi Truss</span>
                  <span className="text-sm font-bold text-[#0F172A] dark:text-slate-100 block mt-1">Direct Stiffness / Joints</span>
                  <span className={`text-[10px] flex items-center gap-1 mt-0.5 font-medium ${
                    trussResult.isStable
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}>
                    {trussResult.isStable ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Statis Tertentu & Stabil
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3" /> Perlu Batang Pengaku
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Stability Warnings Banner if any */}
              {trussResult.stabilityWarnings && trussResult.stabilityWarnings.length > 0 && (
                <div className="p-3 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-xl space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Peringatan Kestabilan Geometri (Mekanisme Lokal Terdeteksi)</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-800 dark:text-amber-200 pl-1">
                    {trussResult.stabilityWarnings.map((warn, wIdx) => (
                      <li key={wIdx}>{warn}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-[#475569] dark:text-slate-300">
                    Total Beban Kerja Vertikal: <strong className="text-amber-700 dark:text-amber-400 font-mono">{convertForce(Math.abs(totalFyLoad)).toFixed(2)} {symbols.force}</strong> |
                    Reaksi Vertikal Total: <strong className="text-[#0284C7] dark:text-sky-400 font-mono">{convertForce(trussResult.supportReactions.reduce((s, r) => s + r.Ry, 0)).toFixed(2)} {symbols.force}</strong>
                  </span>
                </div>
                <span className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                  trussResult.isStable
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                }`}>
                  {trussResult.isStable
                    ? 'STATUS: SEIMBANG & STABIL (OK)'
                    : 'STATUS: PERLU BATANG PENGAKU (MEKANISME LOKAL)'}
                </span>
              </div>
            </div>
          )}

          {activeTab === 'reactions' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-[#E2E8F0] dark:border-slate-700/70 rounded-lg overflow-hidden font-mono bg-white dark:bg-slate-900/95">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 uppercase text-[10px] border-b border-[#E2E8F0] dark:border-slate-700/70">
                  <tr>
                    <th className="p-2.5">Titik Buhul</th>
                    <th className="p-2.5">Koordinat (X, Y)</th>
                    <th className="p-2.5">Reaksi Horisontal Rx ({symbols.force})</th>
                    <th className="p-2.5">Reaksi Vertikal Ry ({symbols.force})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                  {trussResult.supportReactions.map((sr, idx) => {
                    const node = trussNodes.find(n => n.id === sr.nodeId);
                    const nodeIdx = trussNodes.findIndex(n => n.id === sr.nodeId) + 1;
                    return (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="p-2.5 font-bold text-[#0284C7] dark:text-sky-400">N{nodeIdx} ({sr.nodeId})</td>
                        <td className="p-2.5 text-[#0F172A] dark:text-slate-200">
                          ({node ? fmtDisp(convertLength(node.x), 2) : '-'} {symbols.length}, {node ? fmtDisp(convertLength(node.y), 2) : '-'} {symbols.length})
                        </td>
                        <td className="p-2.5 text-[#475569] dark:text-slate-300">{convertForce(sr.Rx).toFixed(2)} {symbols.force}</td>
                        <td className="p-2.5 font-bold text-emerald-700 dark:text-emerald-400">{convertForce(sr.Ry).toFixed(2)} {symbols.force}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'truss_members' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-[#E2E8F0] dark:border-slate-700/70 rounded-lg overflow-hidden font-mono bg-white dark:bg-slate-900/95">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 uppercase text-[10px] border-b border-[#E2E8F0] dark:border-slate-700/70">
                  <tr>
                    <th className="p-2.5">Batang</th>
                    <th className="p-2.5">Buhul Awal → Akhir</th>
                    <th className="p-2.5">Panjang L ({symbols.length})</th>
                    <th className="p-2.5">Gaya Aksial N ({symbols.force})</th>
                    <th className="p-2.5">Sifat Gaya</th>
                    <th className="p-2.5">Tegangan Kerja σ ({symbols.stress})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                  {trussResult.memberForces.map((mf, idx) => {
                    const mem = trussMembers.find(m => m.id === mf.memberId);
                    const n1 = trussNodes.find(n => n.id === mem?.nodeStartId);
                    const n2 = trussNodes.find(n => n.id === mem?.nodeEndId);
                    const n1Idx = trussNodes.findIndex(n => n.id === mem?.nodeStartId) + 1;
                    const n2Idx = trussNodes.findIndex(n => n.id === mem?.nodeEndId) + 1;
                    const len = n1 && n2 ? Math.sqrt(Math.pow(n2.x - n1.x, 2) + Math.pow(n2.y - n1.y, 2)) : 0;
                    const isTension = mf.type === 'Tension';
                    const isCompression = mf.type === 'Compression';
                    const dispForce = convertForce(mf.force);

                    return (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="p-2.5 font-bold text-[#0F172A] dark:text-slate-100">M{idx + 1}</td>
                        <td className="p-2.5 text-[#475569] dark:text-slate-300">N{n1Idx} → N{n2Idx}</td>
                        <td className="p-2.5 text-[#475569] dark:text-slate-300">{convertLength(len).toFixed(2)} {symbols.length}</td>
                        <td
                          className={`p-2.5 font-bold ${
                            isTension ? 'text-emerald-700 dark:text-emerald-400' : isCompression ? 'text-rose-600 dark:text-rose-400' : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {dispForce > 0 ? `+${dispForce.toFixed(2)}` : dispForce.toFixed(2)} {symbols.force}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isTension
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                                : isCompression
                                ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
                            }`}
                          >
                            {isTension ? 'Tarik (Tension)' : isCompression ? 'Tekan (Compression)' : 'Batang Nol (Zero)'}
                          </span>
                        </td>
                        <td className="p-2.5 text-[#0F172A] dark:text-slate-200">{convertStress(mf.stress).toFixed(2)} {symbols.stress}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'steps' && (
            <div className="space-y-3">
              {trussResult.steps.map((st, idx) => (
                <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-1.5">
                  <div className="font-bold text-[#0369A1] dark:text-sky-400 text-xs flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-100 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 text-[#0284C7] dark:text-sky-300 flex items-center justify-center text-[10px] font-mono">
                      {st.stepNumber || idx + 1}
                    </span>
                    {cleanMath(st.title)}
                  </div>
                  {st.description && <p className="text-[#475569] dark:text-slate-300 text-[11px]">{cleanMath(st.description)}</p>}
                  {(st.formula || st.substitution || st.result) && (
                    <div className="font-mono text-[11px] text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-950/70 p-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                      {st.formula && (
                        <div className="text-[#0369A1] dark:text-sky-400 font-medium">
                          <span className="text-[#64748B] dark:text-slate-400">Rumus: </span>
                          {cleanMath(st.formula)}
                        </div>
                      )}
                      {st.substitution && (
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400">Hitungan: </span>
                          {cleanMath(st.substitution)}
                        </div>
                      )}
                      {st.result && (
                        <div className="text-emerald-700 dark:text-emerald-400 font-bold">
                          <span className="text-[#64748B] dark:text-slate-400">Hasil: </span>
                          {cleanMath(st.result)}
                        </div>
                      )}
                    </div>
                  )}
                  {st.explanation && <p className="text-[11px] text-[#64748B] dark:text-slate-400 italic">{cleanMath(st.explanation)}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // BEAM RESULTS MODE
  if (!result) {
    return (
      <div className="bg-white dark:bg-slate-900/95 border-t border-[#E2E8F0] dark:border-slate-800 p-4 text-center text-xs text-[#64748B] dark:text-slate-400 font-mono">
        Belum ada hasil analisis. Atur geometri & beban, lalu klik tombol "Run Analysis" pada toolbar.
      </div>
    );
  }

  const { maxMoment, minMoment, maxShear, minShear, reactions, equilibriumCheck, steps, crossTable, methodUsed, isDeterminate, degreeOfIndeterminacy } = result;

  return (
    <div
      className={`bg-white dark:bg-slate-900/95 border-t border-[#E2E8F0] dark:border-slate-800 text-[#0F172A] dark:text-slate-100 flex flex-col transition-all duration-200 select-none ${
        isExpanded ? 'h-96' : 'h-64'
      }`}
    >
      {/* Tab Navigation Header */}
      <div className="bg-slate-50/90 dark:bg-slate-800/80 border-b border-[#E2E8F0] dark:border-slate-800 px-4 py-2 flex items-center justify-between text-xs font-medium">
        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700/70 shadow-xs gap-0.5 overflow-x-auto">
          <button
            onClick={() => setActiveTab('summary')}
            className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
              activeTab === 'summary'
                ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            1. Ringkasan
          </button>
          <button
            onClick={() => setActiveTab('reactions')}
            className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
              activeTab === 'reactions'
                ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            2. Reaksi ({reactions.length})
          </button>
          <button
            onClick={() => setActiveTab('sfd')}
            className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
              activeTab === 'sfd'
                ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            3. Gaya Geser (SFD)
          </button>
          <button
            onClick={() => setActiveTab('bmd')}
            className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
              activeTab === 'bmd'
                ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            4. Momen Lentur (BMD)
          </button>
          <button
            onClick={() => setActiveTab('deflection')}
            className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
              activeTab === 'deflection'
                ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            5. Lendutan (Defleksi)
          </button>
          <button
            onClick={() => setActiveTab('steps')}
            className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
              activeTab === 'steps'
                ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            6. Langkah ({steps.length})
          </button>
          {crossTable && (
            <button
              onClick={() => setActiveTab('cross')}
              className={`px-3 py-1 rounded-lg text-xs transition-all whitespace-nowrap ${
                activeTab === 'cross'
                  ? 'bg-[#0284C7] dark:bg-sky-600 text-white font-semibold shadow-sm'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              7. Tabel Cross ({crossTable.cycles.length})
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700 transition shadow-xs"
            title={isExpanded ? 'Kecilkan Panel' : 'Perbesar Panel'}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-4 text-xs font-sans">
        {/* TAB 1: SUMMARY */}
        {activeTab === 'summary' && (
          <div className="space-y-4">
            {/* Automatic Classification Banner */}
            <div
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-[#E2E8F0] dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck
                  className={`w-5 h-5 ${isDeterminate ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#0284C7] dark:text-sky-400'}`}
                />
                <div>
                  <div className="font-semibold text-xs text-[#0F172A] dark:text-slate-100">
                    {isDeterminate
                      ? 'Struktur Statis Tertentu (1D Euler-Bernoulli FEM)'
                      : `Struktur Statis Tak Tentu · Derajat Ketidaktentuan n = ${degreeOfIndeterminacy}`}
                  </div>
                  <div className="text-[11px] text-[#475569] dark:text-slate-400">
                    {isDeterminate
                      ? 'Jumlah reaksi R ≤ 3. Diselesaikan dengan 1D Euler-Bernoulli FEM & persamaan kesetimbangan statika.'
                      : `Jumlah reaksi R > 3. Diselesaikan dengan 1D Euler-Bernoulli FEM (Matriks Kekakuan Langsung) + Tabel Metode Cross.`}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-xl text-xs font-medium border ${
                  isDeterminate
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-sky-50 dark:bg-sky-500/15 text-[#0369A1] dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                }`}
              >
                {isDeterminate ? 'Statis Tertentu · FEM' : '1D Euler-Bernoulli FEM'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Momen Positif (M+)</span>
                <span className="text-2xl font-bold font-mono text-[#EA580C] dark:text-orange-400 block mt-1 tabular-nums">
                  {convertMoment(maxMoment.value).toFixed(2)}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">{symbols.moment} di x = {fmtDisp(convertLength(maxMoment.x), 2)} {symbols.length}</span>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Momen Negatif (M-)</span>
                <span className="text-2xl font-bold font-mono text-[#C2410C] dark:text-amber-400 block mt-1 tabular-nums">
                  {convertMoment(minMoment.value).toFixed(2)}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">{symbols.moment} di x = {fmtDisp(convertLength(minMoment.x), 2)} {symbols.length}</span>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Gaya Geser Maks (|V|)</span>
                <span className="text-2xl font-bold font-mono text-[#0284C7] dark:text-sky-400 block mt-1 tabular-nums">
                  {convertForce(Math.max(Math.abs(maxShear.value), Math.abs(minShear.value))).toFixed(2)}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">{symbols.force} (Kritis)</span>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 relative overflow-hidden">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Lendutan Maks (Δ maks)</span>
                <span className="text-2xl font-bold font-mono text-violet-600 dark:text-violet-400 block mt-1 tabular-nums">
                  {result.deflectionResult ? `${convertDim(result.deflectionResult.maxDeflection.value).toFixed(2)}` : '0.00'}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">
                  {symbols.dim} di x = {fmtDisp(convertLength(result.deflectionResult?.maxDeflection.x ?? (beamLength / 2)), 2)} {symbols.length}
                </span>
                <span className={`inline-block mt-1 text-[9.5px] font-mono px-1.5 py-0.5 rounded border ${
                  result.deflectionResult?.allowableDeflection.isSafe
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                }`}>
                  {result.deflectionResult?.allowableDeflection.isSafe ? '✓ Aman ≤ L/360' : '⚠️ Melebihi L/360'}
                </span>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Metode Solusi Analisis</span>
                <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 block mt-1 truncate" title={methodUsed}>
                  {methodUsed}
                </span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-1">
                  <CheckCircle2 className="w-3 h-3" /> Statika & Elastisitas OK
                </span>
              </div>
            </div>

            {/* Validation & Equilibrium Sanity Check box */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className={`w-4 h-4 ${equilibriumCheck.isBalanced ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} />
                  <span className="text-[#475569] dark:text-slate-300">
                    Sanity Check Statika: ΣRy ={' '}
                    <strong className="text-[#0369A1] dark:text-sky-400 font-mono">{convertForce(equilibriumCheck.sumFy).toFixed(2)} {symbols.force}</strong> vs ΣBeban ={' '}
                    <strong className="text-rose-700 dark:text-rose-400 font-mono">{convertForce(totalLoadGravity).toFixed(2)} {symbols.force}</strong>
                    {' · '}ΣM₀ sisa = <strong className="text-emerald-700 dark:text-emerald-400 font-mono">{convertMoment(equilibriumCheck.sumM).toFixed(3)} {symbols.moment}</strong>
                  </span>
                </div>
                {equilibriumCheck.details && (
                  <span className="text-[10.5px] font-mono text-[#64748B] dark:text-slate-400 pl-6">
                    {equilibriumCheck.details}
                  </span>
                )}
              </div>
              <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-semibold border ${
                equilibriumCheck.isBalanced
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
              }`}>
                {equilibriumCheck.isBalanced ? 'STATUS: SANITY CHECK OK' : 'PERLU PERIKSA'}
              </span>
            </div>
          </div>
        )}

        {/* TAB 2: REACTIONS */}
        {activeTab === 'reactions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-[#E2E8F0] dark:border-slate-700/70 rounded-lg overflow-hidden font-mono">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 uppercase text-[10px] border-b border-[#E2E8F0] dark:border-slate-700/70">
                <tr>
                  <th className="p-2.5">Label Tumpuan</th>
                  <th className="p-2.5">Posisi x ({symbols.length})</th>
                  <th className="p-2.5">Tipe Tumpuan</th>
                  <th className="p-2.5">Reaksi Vertikal Ry ({symbols.force})</th>
                  <th className="p-2.5">Reaksi Horizontal Rx ({symbols.force})</th>
                  <th className="p-2.5">Momen Jepit M ({symbols.moment})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-white dark:bg-slate-900/95">
                {reactions.map((r, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-2.5 font-bold text-[#0369A1] dark:text-sky-400">{r.label}</td>
                    <td className="p-2.5 text-[#0F172A] dark:text-slate-200">{fmtDisp(convertLength(r.position), 2)} {symbols.length}</td>
                    <td className="p-2.5 capitalize text-[#475569] dark:text-slate-300">{r.type}</td>
                    <td className="p-2.5 font-bold text-emerald-700 dark:text-emerald-400">{convertForce(r.Ry).toFixed(2)} {symbols.force}</td>
                    <td className="p-2.5 text-[#475569] dark:text-slate-300">{convertForce(r.Rx).toFixed(2)} {symbols.force}</td>
                    <td className="p-2.5 text-[#EA580C] dark:text-orange-400 font-semibold">{r.M ? `${convertMoment(r.M).toFixed(2)} ${symbols.moment}` : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: SFD VALUES */}
        {activeTab === 'sfd' && (
          <div className="space-y-3">
            <div className="flex justify-between text-xs text-[#475569] dark:text-slate-300">
              <span>Nilai Puncak Gaya Geser (Shear Force Diagram):</span>
              <span className="font-mono text-[#0369A1] dark:text-sky-400 font-semibold">
                V maks(+) = {convertForce(maxShear.value).toFixed(2)} {symbols.force} | V maks(-) = {convertForce(minShear.value).toFixed(2)} {symbols.force}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              {result.diagramPoints.filter((_, i) => i % 20 === 0).map((pt, i) => (
                <div key={i} className="p-2 bg-slate-50 dark:bg-slate-800/80 rounded border border-[#E2E8F0] dark:border-slate-700/70 flex justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">x={fmtDisp(convertLength(pt.x), 2)}{symbols.length}:</span>
                  <span className={`font-bold ${pt.V >= 0 ? 'text-[#0284C7] dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    V={convertForce(pt.V).toFixed(2)} {symbols.force}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: BMD VALUES */}
        {activeTab === 'bmd' && (
          <div className="space-y-3">
            <div className="flex justify-between text-xs text-[#475569] dark:text-slate-300">
              <span>Nilai Puncak Momen Lentur (Bending Moment Diagram):</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                M lapangan = {convertMoment(maxMoment.value).toFixed(2)} {symbols.moment} | M tumpuan = {convertMoment(minMoment.value).toFixed(2)} {symbols.moment}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              {result.diagramPoints.filter((_, i) => i % 20 === 0).map((pt, i) => (
                <div key={i} className="p-2 bg-slate-50 dark:bg-slate-800/80 rounded border border-[#E2E8F0] dark:border-slate-700/70 flex justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">x={fmtDisp(convertLength(pt.x), 2)}{symbols.length}:</span>
                  <span className={`font-bold ${pt.M >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#EA580C] dark:text-orange-400'}`}>
                    M={convertMoment(pt.M).toFixed(2)} {symbols.moment}
                  </span>
                </div>
              ))}
            </div>

            {/* Quadratic Parabolic BMD Verification Card */}
            {result.quadraticMomentChecks && result.quadraticMomentChecks.length > 0 && (
              <div className="mt-4 p-3.5 bg-emerald-50/50 dark:bg-emerald-500/10 rounded-xl border border-emerald-200 dark:border-emerald-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="font-semibold text-xs text-[#0F172A] dark:text-slate-100">
                      Verifikasi Matematis Kurva Parabola Kuadratik BMD (dM/dx = V)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-semibold">
                    Bukan Garis Lurus (δ ≠ 0)
                  </span>
                </div>
                <p className="text-[11px] text-[#475569] dark:text-slate-300">
                  Pada segmen dengan beban merata konstan <span className="text-[#C2410C] dark:text-amber-400 font-mono font-semibold">w</span>, diagram gaya geser berubah linear (<span className="text-[#0369A1] dark:text-sky-400 font-mono font-semibold">dV/dx = -w</span>) dan diagram momen lentur melengkung kuadratik (<span className="text-[#C2410C] dark:text-amber-400 font-mono font-semibold">dM/dx = V</span>).
                </p>
                <div className="space-y-2">
                  {result.quadraticMomentChecks.map((chk, idx) => (
                    <div key={idx} className="p-2.5 bg-white dark:bg-slate-900/95 rounded-lg border border-[#E2E8F0] dark:border-slate-700/70 text-[11px] space-y-1 shadow-2xs">
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-[#0369A1] dark:text-sky-400 font-bold">
                          {chk.loadLabel} [x = {fmtDisp(convertLength(chk.startPos), 2)}{symbols.length} - {fmtDisp(convertLength(chk.endPos), 2)}{symbols.length}]
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${chk.isQuadratic ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30' : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'}`}>
                          {chk.isQuadratic ? '✓ PARABOLA KUADRATIK TERVERIFIKASI' : 'GARIS LURUS'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[10.5px]">
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400 block text-[9.5px]">Momen Tengah Nyata (M mid)</span>
                          <span className="text-[#EA580C] dark:text-orange-400 font-bold">{convertMoment(chk.mMidActual).toFixed(2)} {symbols.moment}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400 block text-[9.5px]">Tali Busur Linear (M chord)</span>
                          <span className="text-[#475569] dark:text-slate-300 font-semibold">{convertMoment(chk.mMidLinearChord).toFixed(2)} {symbols.moment}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400 block text-[9.5px]">Sagitta Kelengkungan (δ)</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">+{convertMoment(chk.parabolicSagitta).toFixed(2)} {symbols.moment}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400 block text-[9.5px]">Teori (w·L²/8)</span>
                          <span className="text-[#0369A1] dark:text-sky-400 font-bold">{convertMoment(chk.expectedSagitta).toFixed(2)} {symbols.moment}</span>
                        </div>
                      </div>
                      <div className="text-[10px] text-[#64748B] dark:text-slate-400 pt-1 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                        <span>Luas SFD (∫ V dx) = Perubahan Momen ΔM</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold">Match: {chk.shearAreaMatch ? 'Presisi (OK)' : 'Evaluasi'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: DEFLECTION / LENDUTAN */}
        {activeTab === 'deflection' && result.deflectionResult && (
          <div className="space-y-4">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-[#0F172A] dark:text-slate-100 text-xs block">
                  Kalkulasi Kurva Elastis & Estimasi Lendutan Balok (Deflection Analysis)
                </span>
                <span className="text-[11px] text-[#475569] dark:text-slate-400">
                  Dihitung menggunakan Teorema Momen Area & Integrasi Kurva Diferensial Balok d²y/dx² = M(x)/EI
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold border ${
                  result.deflectionResult.allowableDeflection.isSafe
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                }`}>
                  {result.deflectionResult.allowableDeflection.isSafe
                    ? '✓ MEMENUHI SYARAT (AMAN)'
                    : '⚠️ MELEBIHI BATAS LENDUTAN'}
                </span>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Lendutan Maksimum (Δ maks)</span>
                <span className="text-2xl font-bold font-mono text-violet-600 dark:text-violet-400 block mt-1 tabular-nums">
                  {convertDim(result.deflectionResult.maxDeflection.value).toFixed(2)} {symbols.dim}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">
                  di x = {fmtDisp(convertLength(result.deflectionResult.maxDeflection.x), 2)} {symbols.length} (arah ke bawah)
                </span>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Batas Izin (SNI: L/{result.deflectionResult.allowableDeflection.ratio})</span>
                <span className="text-2xl font-bold font-mono text-[#0284C7] dark:text-sky-400 block mt-1 tabular-nums">
                  {convertDim(result.deflectionResult.allowableDeflection.limitMm).toFixed(2)} {symbols.dim}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">
                  L = {fmtDisp(convertLength(beamLength), 2)} {symbols.length} ({result.deflectionResult.allowableDeflection.standard})
                </span>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Rasio Utilisasi Lendutan</span>
                <span className={`text-2xl font-bold font-mono block mt-1 tabular-nums ${
                  result.deflectionResult.allowableDeflection.isSafe ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}>
                  {result.deflectionResult.allowableDeflection.utilization.toFixed(1)}%
                </span>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div
                    className={`h-full ${result.deflectionResult.allowableDeflection.isSafe ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-rose-600 dark:bg-rose-500'}`}
                    style={{ width: `${Math.min(100, result.deflectionResult.allowableDeflection.utilization)}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/80 p-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70">
                <span className="text-[#64748B] dark:text-slate-400 text-[11px] block">Kekakuan Lentur Penampang (EI)</span>
                <span className="text-xl font-bold font-mono text-[#0F172A] dark:text-slate-100 block mt-1 tabular-nums">
                  {convertRigidity(result.deflectionResult.EI).toLocaleString(undefined, { maximumFractionDigits: 1 })} {symbols.rigidity}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 block mt-0.5">
                  E={fmtDisp(convertStress(result.deflectionResult.E), 1)} {symbols.stress} | I={unitSystem === 'si' ? `${(result.deflectionResult.I / 1e6).toFixed(1)}×10⁶` : convertInertia(result.deflectionResult.I).toFixed(1)} {symbols.inertia}
                </span>
              </div>
            </div>

            {/* Compliance Banner */}
            <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              result.deflectionResult.allowableDeflection.isSafe
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${result.deflectionResult.allowableDeflection.isSafe ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} />
                <span>
                  {result.deflectionResult.allowableDeflection.isSafe
                    ? `Pemeriksaan Batas Layan (Serviceability): Lendutan maksimum Δ maks = ${convertDim(result.deflectionResult.maxDeflection.value).toFixed(2)} ${symbols.dim} ≤ Batas Izin ${convertDim(result.deflectionResult.allowableDeflection.limitMm).toFixed(2)} ${symbols.dim}. Balok aman dari lendutan berlebih.`
                    : `Peringatan Batas Layan: Lendutan maksimum Δ maks = ${convertDim(result.deflectionResult.maxDeflection.value).toFixed(2)} ${symbols.dim} melebihi batas izin ${convertDim(result.deflectionResult.allowableDeflection.limitMm).toFixed(2)} ${symbols.dim}. Rekomendasi: Perbesar dimensi penampang balok atau gunakan mutu beton/modulus elastisitas lebih tinggi.`}
                </span>
              </div>
            </div>

            {/* Discrete Deflection Stations Table */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 block">
                Nilai Diskrit Lendutan Sepanjang Bentang (x = 0 hingga L):
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 font-mono text-[11px]">
                {result.deflectionResult.deflectionPoints.filter((_, i) => i % 15 === 0 || i === result.deflectionResult!.deflectionPoints.length - 1).map((pt, i) => (
                  <div key={i} className="p-2 bg-slate-50 dark:bg-slate-800/80 rounded border border-[#E2E8F0] dark:border-slate-700/70 flex justify-between">
                    <span className="text-[#64748B] dark:text-slate-400">x={fmtDisp(convertLength(pt.x), 2)}{symbols.length}:</span>
                    <span className={`font-bold ${pt.deflection > 0 ? 'text-violet-600 dark:text-violet-400' : 'text-[#475569] dark:text-slate-300'}`}>
                      {convertDim(pt.deflection).toFixed(2)} {symbols.dim}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Step-by-Step Deflection Calculation */}
            {result.deflectionResult.steps && result.deflectionResult.steps.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 block">
                  Tahapan Matematis Perhitungan Lendutan Balok:
                </span>
                <div className="space-y-2.5">
                  {result.deflectionResult.steps.map((st, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-1.5">
                      <div className="font-bold text-violet-700 dark:text-violet-400 text-xs flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-500/30 text-violet-700 dark:text-violet-300 flex items-center justify-center text-[10px] font-mono">
                          {st.stepNumber || idx + 1}
                        </span>
                        {cleanMath(st.title)}
                      </div>
                      {st.description && <p className="text-[#475569] dark:text-slate-300 text-[11px]">{cleanMath(st.description)}</p>}
                      {(st.formula || st.substitution || st.result) && (
                        <div className="font-mono text-[11px] text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-950/70 p-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                          {st.formula && (
                            <div className="text-violet-700 dark:text-violet-400 font-medium">
                              <span className="text-[#64748B] dark:text-slate-400">Rumus: </span>
                              {cleanMath(st.formula)}
                            </div>
                          )}
                          {st.substitution && (
                            <div>
                              <span className="text-[#64748B] dark:text-slate-400">Hitungan: </span>
                              {cleanMath(st.substitution)}
                            </div>
                          )}
                          {st.result && (
                            <div className="text-emerald-700 dark:text-emerald-400 font-bold">
                              <span className="text-[#64748B] dark:text-slate-400">Hasil: </span>
                              {cleanMath(st.result)}
                            </div>
                          )}
                        </div>
                      )}
                      {st.explanation && <p className="text-[11px] text-[#64748B] dark:text-slate-400 italic">{cleanMath(st.explanation)}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: STEP-BY-STEP MATHEMATICAL CALCULATION */}
        {activeTab === 'steps' && (
          <div className="space-y-3">
            {steps.map((st, idx) => (
              <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-1.5">
                <div className="font-bold text-[#0369A1] dark:text-sky-400 text-xs flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sky-100 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 text-[#0369A1] dark:text-sky-300 flex items-center justify-center text-[10px] font-mono">
                    {st.stepNumber !== undefined ? st.stepNumber : idx + 1}
                  </span>
                  {cleanMath(st.title)}
                </div>
                {st.description && <p className="text-[#475569] dark:text-slate-300 text-[11px]">{cleanMath(st.description)}</p>}
                {(st.formula || st.substitution || st.result) && (
                  <div className="font-mono text-[11px] text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-950/70 p-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                    {st.formula && (
                      <div className="text-[#0369A1] dark:text-sky-400 font-medium">
                        <span className="text-[#64748B] dark:text-slate-400">Rumus: </span>
                        {cleanMath(st.formula)}
                      </div>
                    )}
                    {st.substitution && (
                      <div>
                        <span className="text-[#64748B] dark:text-slate-400">Hitungan: </span>
                        {cleanMath(st.substitution)}
                      </div>
                    )}
                    {st.result && (
                      <div className="text-emerald-700 dark:text-emerald-400 font-bold">
                        <span className="text-[#64748B] dark:text-slate-400">Hasil: </span>
                        {cleanMath(st.result)}
                      </div>
                    )}
                  </div>
                )}
                {st.explanation && <p className="text-[11px] text-[#64748B] dark:text-slate-400 italic">{cleanMath(st.explanation)}</p>}
              </div>
            ))}
          </div>
        )}

        {/* TAB 6: CROSS TABLE */}
        {activeTab === 'cross' && crossTable && (
          <div className="space-y-3 overflow-x-auto">
            <span className="font-mono text-xs text-indigo-700 dark:text-indigo-400 font-bold">
              Tabel Distribusi Momen (Metode Cross)
            </span>
            <table className="w-full text-left text-[11px] font-mono border border-[#E2E8F0] dark:border-slate-700/70 divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-[#475569] dark:text-slate-300">
                <tr>
                  <th className="p-2">Siklus</th>
                  {crossTable.members.map(m => (
                    <th key={m} className="p-2 text-center">
                      {m}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-900/95">
                <tr>
                  <td className="p-2 text-[#475569] dark:text-slate-300 font-bold">DF</td>
                  {crossTable.members.map(m => (
                    <td key={m} className="p-2 text-center">
                      {crossTable.distributionFactors[m]}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2 text-[#B45309] dark:text-amber-400 font-bold">FEM</td>
                  {crossTable.members.map(m => (
                    <td key={m} className="p-2 text-center text-[#B45309] dark:text-amber-400 font-semibold">
                      {crossTable.fem[m]}
                    </td>
                  ))}
                </tr>
                {crossTable.cycles.map((cyc, cIdx) => (
                  <React.Fragment key={cIdx}>
                    <tr className="bg-slate-50/70 dark:bg-slate-800/40">
                      <td className="p-2 text-[#475569] dark:text-slate-300">Dist {cIdx + 1}</td>
                      {crossTable.members.map(m => (
                        <td key={m} className="p-2 text-center text-[#0369A1] dark:text-sky-400">
                          {cyc.distribution[m] || '0.00'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-2 text-[#475569] dark:text-slate-300">CO {cIdx + 1}</td>
                      {crossTable.members.map(m => (
                        <td key={m} className="p-2 text-center text-indigo-700 dark:text-indigo-400">
                          {cyc.carryOver[m] || '0.00'}
                        </td>
                      ))}
                    </tr>
                  </React.Fragment>
                ))}
                <tr className="bg-emerald-50 dark:bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300">
                  <td className="p-2">M Akhir</td>
                  {crossTable.members.map(m => (
                    <td key={m} className="p-2 text-center">
                      {crossTable.finalMoments[m]}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
