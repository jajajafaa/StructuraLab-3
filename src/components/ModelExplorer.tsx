import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CircleDot,
  Network,
  Anchor,
  Layers,
  Component,
  Boxes,
  Sliders,
  Trash2,
  Plus,
  ArrowDown,
  ArrowUp,
  RotateCw
} from 'lucide-react';
import { Support, StructuralLoad, SupportType, LoadType } from '../types/structural';
import { useUnits } from '../context/UnitContext';

interface ModelExplorerProps {
  beamLength: number;
  onUpdateBeamLength: (len: number) => void;
  supports: Support[];
  onUpdateSupports: (supports: Support[]) => void;
  loads: StructuralLoad[];
  onUpdateLoads: (loads: StructuralLoad[]) => void;
  selectedId: string | null;
  onSelectObject: (type: 'support' | 'load' | 'beam' | null, id: string | null) => void;
  materialE: number;
  onUpdateMaterialE: (e: number) => void;
  sectionI: number;
  onUpdateSectionI: (i: number) => void;
}

export const ModelExplorer: React.FC<ModelExplorerProps> = ({
  beamLength,
  onUpdateBeamLength,
  supports,
  onUpdateSupports,
  loads,
  onUpdateLoads,
  selectedId,
  onSelectObject,
  materialE,
  onUpdateMaterialE,
  sectionI,
  onUpdateSectionI
}) => {
  const {
    unitSystem,
    symbols,
    convertLength,
    convertForce,
    convertDistLoad,
    convertMoment,
    convertStress,
    convertInertia,
    toSILength,
    toSIForce,
    toSIDistLoad,
    toSIMoment,
    toSIStress,
    toSIInertia
  } = useUnits();

  const fmtDisp = (val: number, decimals = 2): string => {
    if (!Number.isFinite(val)) return '0';
    return String(Number(val.toFixed(decimals)));
  };

  // Collapsible sections state
  const [openSections, setOpenSections] = useState({
    geometry: true,
    supports: true,
    loads: true,
    materials: false,
    sections: false
  });

  // Helper to parse numbers supporting both comma (,) and dot (.)
  const parseNum = (val: string | number, fallback = 0): number => {
    if (typeof val === 'number') return isNaN(val) ? fallback : val;
    const clean = String(val).replace(',', '.').trim();
    if (clean === '') return fallback;
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? fallback : parsed;
  };

  // Local string state for beamLength to allow typing decimals like 16.9 or 16,9 freely
  const [beamLengthStr, setBeamLengthStr] = useState<string>(beamLength > 0 ? fmtDisp(convertLength(beamLength), 2) : '');

  React.useEffect(() => {
    const currentParsedSI = toSILength(parseNum(beamLengthStr, 0));
    if (beamLength === 0) {
      setBeamLengthStr('');
    } else if (Math.abs(currentParsedSI - beamLength) > 1e-3) {
      setBeamLengthStr(fmtDisp(convertLength(beamLength), 2));
    }
  }, [beamLength, unitSystem]);

  React.useEffect(() => {
    setBeamLengthStr(beamLength > 0 ? fmtDisp(convertLength(beamLength), 2) : '');
  }, [unitSystem]);

  // Inline Add Support State (string format allows typing arbitrary decimals)
  const [showAddSupport, setShowAddSupport] = useState(false);
  const [newSuppType, setNewSuppType] = useState<SupportType>('roller');
  const [newSuppPos, setNewSuppPos] = useState<string>('0');
  const [newSuppLabel, setNewSuppLabel] = useState<string>('');

  // Inline Add Load State (string format allows typing arbitrary decimals)
  const [showAddLoad, setShowAddLoad] = useState(false);
  const [newLoadType, setNewLoadType] = useState<LoadType>('point');
  const [newLoadMag, setNewLoadMag] = useState<string>('20');
  const [newLoadMagEnd, setNewLoadMagEnd] = useState<string>('0');
  const [newLoadStartPos, setNewLoadStartPos] = useState<string>('0');
  const [newLoadEndPos, setNewLoadEndPos] = useState<string>(beamLength > 0 ? fmtDisp(convertLength(beamLength), 2) : '6');
  const [newLoadDir, setNewLoadDir] = useState<'down' | 'up' | 'cw' | 'ccw'>('down');
  const [newLoadLabel, setNewLoadLabel] = useState<string>('');

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddSupport = (e: React.FormEvent) => {
    e.preventDefault();
    const nextChar = String.fromCharCode(65 + supports.length);
    const label = newSuppLabel.trim() || `Tumpuan ${nextChar}`;
    const newSupport: Support = {
      id: 'supp-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      nodeId: nextChar,
      type: newSuppType,
      position: toSILength(parseNum(newSuppPos, 0)),
      label
    };
    onUpdateSupports([...supports, newSupport]);
    setNewSuppLabel('');
    setShowAddSupport(false);
  };

  const handleAddLoad = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLoadLabel.trim() || (newLoadType === 'point' ? `P${loads.length + 1}` : newLoadType === 'distributed' ? `q${loads.length + 1}` : `Beban ${loads.length + 1}`);
    const rawMag = parseNum(newLoadMag, 0);
    const rawMagEnd = parseNum(newLoadMagEnd, 0);
    const magSI =
      newLoadType === 'point'
        ? toSIForce(rawMag)
        : newLoadType === 'moment'
          ? toSIMoment(rawMag)
          : toSIDistLoad(rawMag);
    const magEndSI =
      newLoadType === 'triangular' || newLoadType === 'trapezoidal' ? toSIDistLoad(rawMagEnd) : undefined;

    const newLoad: StructuralLoad = {
      id: 'load-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      type: newLoadType,
      magnitude: magSI,
      magnitudeEnd: magEndSI,
      startPos: toSILength(parseNum(newLoadStartPos, 0)),
      endPos: (newLoadType === 'distributed' || newLoadType === 'triangular' || newLoadType === 'trapezoidal')
        ? toSILength(parseNum(newLoadEndPos, convertLength(beamLength || 6)))
        : undefined,
      direction: newLoadDir,
      label
    };
    onUpdateLoads([...loads, newLoad]);
    setNewLoadLabel('');
    setShowAddLoad(false);
  };

  const handleDeleteSupport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateSupports(supports.filter(s => s.id !== id));
    if (selectedId === id) onSelectObject(null, null);
  };

  const handleDeleteLoad = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateLoads(loads.filter(l => l.id !== id));
    if (selectedId === id) onSelectObject(null, null);
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900/95 border-r border-[#E2E8F0] dark:border-slate-800 text-xs text-[#334155] dark:text-slate-300 flex flex-col h-full overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-800 transition-colors duration-300">
      {/* Explorer Header */}
      <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
        <span className="font-semibold text-[#0F172A] dark:text-slate-100 text-xs tracking-wide">Model Explorer</span>
        <span className="text-[10px] text-[#64748B] dark:text-slate-400 font-mono">Input Parameter</span>
      </div>

      {/* 1. MODEL GEOMETRY */}
      <div className="p-2.5">
        <button
          onClick={() => toggleSection('geometry')}
          className="w-full flex items-center justify-between py-1.5 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-xl text-left font-semibold text-[#0F172A] dark:text-slate-100 transition"
        >
          <span className="flex items-center gap-2">
            {openSections.geometry ? <ChevronDown className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-500" />}
            <Network className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" /> 1. Geometri Balok
          </span>
          <span className="text-[11px] font-mono text-[#0284C7] dark:text-[#38BDF8] font-bold">{fmtDisp(convertLength(beamLength), 2)} {symbols.length}</span>
        </button>

        {openSections.geometry && (
          <div className="pl-4 pr-2 py-2 space-y-2">
            <div>
              <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1 font-medium">Panjang Bentang Total (L, {symbols.length}):</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  value={beamLengthStr}
                  placeholder={`Ketik bentang L (${symbols.length})...`}
                  onChange={e => {
                    const raw = e.target.value;
                    setBeamLengthStr(raw);
                    const parsed = parseFloat(raw.replace(',', '.'));
                    onUpdateBeamLength(isNaN(parsed) || parsed < 0 ? 0 : toSILength(parsed));
                  }}
                  className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:border-[#0284C7] dark:focus:border-[#38BDF8] focus:outline-none rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono font-bold placeholder:text-slate-400 placeholder:font-normal text-xs"
                  min="0"
                />
                <span className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300 rounded-xl text-xs flex items-center">{symbols.length}</span>
              </div>
              <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
                Mendukung angka desimal titik maupun koma (misal: 16.9 atau 16,9).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 2. SUPPORTS */}
      <div className="p-3">
        <div className="flex items-center justify-between py-1 px-1">
          <button
            onClick={() => toggleSection('supports')}
            className="flex-1 flex items-center gap-2 text-left font-semibold text-[#0F172A] dark:text-slate-100 hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition group"
          >
            {openSections.supports ? <ChevronDown className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-500 group-hover:text-[#475569] dark:group-hover:text-slate-300" />}
            <span className="flex items-center gap-1.5 text-xs tracking-wide">
              <Anchor className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" /> 2. Tumpuan (Supports)
            </span>
            <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400 tabular-nums ml-1">
              ({supports.length})
            </span>
          </button>
          <button
            onClick={() => setShowAddSupport(!showAddSupport)}
            className="px-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 text-[#0284C7] dark:text-sky-300 text-[11px] font-semibold border border-sky-200 dark:border-sky-500/25 transition flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
            title="Tambah Tumpuan Baru"
          >
            <Plus className="w-3 h-3" /> Tambah
          </button>
        </div>

        {openSections.supports && (
          <div className="pt-2 space-y-2">
            {/* Inline Add Support Form */}
            {showAddSupport && (
              <form onSubmit={handleAddSupport} className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-2.5 text-xs shadow-sm">
                <div className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-700 pb-1.5">
                  <span className="text-[11px] tracking-wide text-[#0F172A] dark:text-slate-100">Input Tumpuan Baru</span>
                  <button
                    type="button"
                    onClick={() => setShowAddSupport(false)}
                    className="text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white text-xs px-1"
                  >
                    ✕
                  </button>
                </div>

                <div>
                  <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Tipe Tumpuan:</label>
                  <select
                    value={newSuppType}
                    onChange={e => setNewSuppType(e.target.value as SupportType)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-medium focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none text-xs"
                  >
                    <option value="pin">Sendi (Pin) — Reaksi Vertikal &amp; Horizontal</option>
                    <option value="roller">Rol (Roller) — Reaksi Vertikal saja</option>
                    <option value="fixed">Jepit (Fixed) — Reaksi V, H &amp; Momen Jepit</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Posisi x ({symbols.length}):</label>
                    <input
                      type="number"
                      step="any"
                      value={newSuppPos}
                      placeholder="misal: 16.9"
                      onChange={e => setNewSuppPos(e.target.value)}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                      min="0"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Label (opsional):</label>
                    <input
                      type="text"
                      placeholder={`Tumpuan ${String.fromCharCode(65 + supports.length)}`}
                      value={newSuppLabel}
                      onChange={e => setNewSuppLabel(e.target.value)}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-sky-600 dark:hover:bg-sky-500 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Simpan Tumpuan
                </button>
              </form>
            )}

            {/* List of existing supports */}
            {supports.length === 0 ? (
              <div className="text-[11px] text-[#64748B] dark:text-slate-400 italic p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                Belum ada tumpuan. Klik tombol "+ Tambah" di atas untuk memasukkan tumpuan (misal Sendi di x=0 dan Rol di x=L).
              </div>
            ) : (
              supports.map(supp => (
                <div
                  key={supp.id}
                  onClick={() => onSelectObject('support', supp.id)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition flex items-center justify-between ${
                    selectedId === supp.id
                      ? 'bg-sky-50 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/50 text-[#0F172A] dark:text-white shadow-xs'
                      : 'bg-slate-50/70 dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-300 dark:hover:border-sky-500/40 text-[#334155] dark:text-slate-300'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5 text-xs">
                      <CircleDot className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                      {supp.label || `Tumpuan ${supp.nodeId}`} ({supp.type === 'pin' ? 'Sendi' : supp.type === 'roller' ? 'Rol' : 'Jepit'})
                    </div>
                    <div className="text-[11px] text-[#475569] dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      x = {fmtDisp(convertLength(supp.position), 2)} {symbols.length} {supp.type === 'pin' ? '· Menahan Ux, Uy' : supp.type === 'roller' ? '· Menahan Uy' : '· Menahan Ux, Uy, M'}
                    </div>
                  </div>
                  <button
                    onClick={e => handleDeleteSupport(supp.id, e)}
                    className="p-1.5 text-[#64748B] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                    title="Hapus Tumpuan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 3. LOADS */}
      <div className="p-3">
        <div className="flex items-center justify-between py-1 px-1">
          <button
            onClick={() => toggleSection('loads')}
            className="flex-1 flex items-center gap-2 text-left font-semibold text-[#0F172A] dark:text-slate-100 hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition group"
          >
            {openSections.loads ? <ChevronDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-500 group-hover:text-[#475569] dark:group-hover:text-slate-300" />}
            <span className="flex items-center gap-1.5 text-xs tracking-wide">
              <Layers className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> 3. Beban Bekerja (Loads)
            </span>
            <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400 tabular-nums ml-1">
              ({loads.length})
            </span>
          </button>
          <button
            onClick={() => {
              if (newLoadEndPos === '0' && beamLength > 0) {
                setNewLoadEndPos(fmtDisp(convertLength(beamLength), 2));
              }
              setShowAddLoad(!showAddLoad);
            }}
            className="px-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 text-[#0284C7] dark:text-sky-300 text-[11px] font-semibold border border-sky-200 dark:border-sky-500/25 transition flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
            title="Tambah Beban Baru"
          >
            <Plus className="w-3 h-3" /> Tambah
          </button>
        </div>

        {openSections.loads && (
          <div className="pt-2 space-y-2">
            {/* Inline Add Load Form */}
            {showAddLoad && (
              <form onSubmit={handleAddLoad} className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-2.5 text-xs shadow-sm">
                <div className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-700 pb-1.5">
                  <span className="text-[11px] tracking-wide text-[#0F172A] dark:text-slate-100">Input Beban Bekerja Baru</span>
                  <button
                    type="button"
                    onClick={() => setShowAddLoad(false)}
                    className="text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white text-xs px-1"
                  >
                    ✕
                  </button>
                </div>

                <div>
                  <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Tipe Beban:</label>
                  <select
                    value={newLoadType}
                    onChange={e => setNewLoadType(e.target.value as LoadType)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-medium focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none text-xs"
                  >
                    <option value="point">Beban Terpusat (P) — Titik</option>
                    <option value="distributed">Beban Merata (q) — Panjang</option>
                    <option value="triangular">Beban Segitiga / Trapesium</option>
                    <option value="moment">Momen Titik Terpusat (M)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">
                      {newLoadType === 'distributed' ? `Besar q (${symbols.distLoad}):` : newLoadType === 'moment' ? `Momen M (${symbols.moment}):` : newLoadType === 'triangular' ? `q Awal (${symbols.distLoad}):` : `Besar P (${symbols.force}):`}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={newLoadMag}
                      onChange={e => setNewLoadMag(e.target.value)}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                      placeholder="misal: 16.9"
                      required
                    />
                  </div>

                  {(newLoadType === 'triangular' || newLoadType === 'trapezoidal') ? (
                    <div>
                      <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">q Akhir ({symbols.distLoad}):</label>
                      <input
                        type="number"
                        step="any"
                        value={newLoadMagEnd}
                        onChange={e => setNewLoadMagEnd(e.target.value)}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                        placeholder="misal: 25.5"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Arah Kerja:</label>
                      <select
                        value={newLoadDir}
                        onChange={e => setNewLoadDir(e.target.value as any)}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none text-xs"
                      >
                        {newLoadType === 'moment' ? (
                          <>
                            <option value="cw">Searah Jarum Jam (CW)</option>
                            <option value="ccw">Berlawanan Arah (CCW)</option>
                          </>
                        ) : (
                          <>
                            <option value="down">Ke Bawah (Gravitasi ↓)</option>
                            <option value="up">Ke Atas (Angkat ↑)</option>
                          </>
                        )}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Posisi x1 / Titik ({symbols.length}):</label>
                    <input
                      type="number"
                      step="any"
                      value={newLoadStartPos}
                      onChange={e => setNewLoadStartPos(e.target.value)}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                      min="0"
                      placeholder="misal: 16.9"
                      required
                    />
                  </div>

                  {(newLoadType === 'distributed' || newLoadType === 'triangular' || newLoadType === 'trapezoidal') && (
                    <div>
                      <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Posisi x2 / Akhir ({symbols.length}):</label>
                      <input
                        type="number"
                        step="any"
                        value={newLoadEndPos}
                        onChange={e => setNewLoadEndPos(e.target.value)}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                        min="0"
                        placeholder="misal: 16.9"
                        required
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[11px] text-[#475569] dark:text-slate-300 block mb-1">Label Beban (opsional):</label>
                  <input
                    type="text"
                    placeholder="Contoh: P1, q1, Beban Mati..."
                    value={newLoadLabel}
                    onChange={e => setNewLoadLabel(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-sky-600 dark:hover:bg-sky-500 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Simpan Beban
                </button>
              </form>
            )}

            {/* List of existing loads */}
            {loads.length === 0 ? (
              <div className="text-[11px] text-[#64748B] dark:text-slate-400 italic p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70">
                Belum ada beban. Klik tombol "+ Tambah" di atas untuk memasukkan beban terpusat (P) atau beban merata (q).
              </div>
            ) : (
              loads.map(load => {
                const dispMag =
                  load.type === 'moment'
                    ? fmtDisp(convertMoment(load.magnitude), 2)
                    : load.type === 'point'
                      ? fmtDisp(convertForce(load.magnitude), 2)
                      : fmtDisp(convertDistLoad(load.magnitude), 2);
                const dispUnit =
                  load.type === 'moment'
                    ? symbols.moment
                    : load.type === 'point'
                      ? symbols.force
                      : symbols.distLoad;
                return (
                <div
                  key={load.id}
                  onClick={() => onSelectObject('load', load.id)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition flex items-center justify-between ${
                    selectedId === load.id
                      ? 'bg-sky-50 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/50 text-[#0F172A] dark:text-white shadow-xs'
                      : 'bg-slate-50/70 dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-300 dark:hover:border-sky-500/40 text-[#334155] dark:text-slate-300'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5 text-xs">
                      {load.direction === 'down' ? <ArrowDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> : load.direction === 'up' ? <ArrowUp className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" /> : <RotateCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                      {load.label || (load.type === 'point' ? 'Beban Terpusat P' : load.type === 'distributed' ? 'Beban Merata q' : 'Beban Segitiga')}: {dispMag} {dispUnit}
                    </div>
                    <div className="text-[11px] text-[#475569] dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      x = {fmtDisp(convertLength(load.startPos), 2)}{symbols.length} {load.endPos ? `→ ${fmtDisp(convertLength(load.endPos), 2)}${symbols.length}` : ''} {load.magnitudeEnd !== undefined ? `(q2=${fmtDisp(convertDistLoad(load.magnitudeEnd), 2)} ${symbols.distLoad})` : ''}
                    </div>
                  </div>
                  <button
                    onClick={e => handleDeleteLoad(load.id, e)}
                    className="p-1.5 text-[#64748B] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                    title="Hapus Beban"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* 4. MATERIAL PROPERTIES */}
      <div className="p-3">
        <button
          onClick={() => toggleSection('materials')}
          className="w-full flex items-center justify-between py-1 px-1 hover:text-[#0284C7] dark:hover:text-[#38BDF8] rounded-lg text-left font-semibold text-[#0F172A] dark:text-slate-100 transition group"
        >
          <span className="flex items-center gap-2 text-xs">
            {openSections.materials ? <ChevronDown className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-500 group-hover:text-[#475569] dark:group-hover:text-slate-300" />}
            <Boxes className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> 4. Properti Material
          </span>
          <span className="text-[11px] font-mono text-[#475569] dark:text-slate-400 tabular-nums">
            {unitSystem === 'si' ? `E=${(materialE / 1000).toFixed(1)} GPa` : `E=${convertStress(materialE).toFixed(0)} ksi`}
          </span>
        </button>

        {openSections.materials && (
          <div className="pt-2 px-1 space-y-2">
            <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-2">
              <label className="text-[11px] text-[#475569] dark:text-slate-300 block">Modulus Elastisitas E ({symbols.stress})</label>
              <input
                type="number"
                step="any"
                value={Number(convertStress(materialE).toFixed(2))}
                onChange={e => onUpdateMaterialE(toSIStress(parseFloat(e.target.value.replace(',', '.')) || 0))}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => onUpdateMaterialE(23500)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition cursor-pointer ${
                    materialE === 23500
                      ? 'bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40 font-semibold'
                      : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {unitSystem === 'si' ? "Beton fc'25 (23.5 GPa)" : 'Concrete (~3408 ksi)'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateMaterialE(200000)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition cursor-pointer ${
                    materialE === 200000
                      ? 'bg-sky-50 dark:bg-sky-500/20 text-[#0284C7] dark:text-sky-300 border-sky-300 dark:border-sky-500/40 font-semibold'
                      : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {unitSystem === 'si' ? 'Baja (200 GPa)' : 'Steel (29008 ksi)'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. SECTION PROPERTIES */}
      <div className="p-3">
        <button
          onClick={() => toggleSection('sections')}
          className="w-full flex items-center justify-between py-1 px-1 hover:text-[#0284C7] dark:hover:text-[#38BDF8] rounded-lg text-left font-semibold text-[#0F172A] dark:text-slate-100 transition group"
        >
          <span className="flex items-center gap-2 text-xs">
            {openSections.sections ? <ChevronDown className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-500 group-hover:text-[#475569] dark:group-hover:text-slate-300" />}
            <Component className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> 5. Properti Penampang
          </span>
          <span className="text-[11px] font-mono text-[#475569] dark:text-slate-400 tabular-nums">
            {unitSystem === 'si'
              ? `I=${sectionI}×10⁶ mm⁴`
              : `I=${convertInertia(sectionI * 1e6).toFixed(1)} in⁴`}
          </span>
        </button>

        {openSections.sections && (
          <div className="pt-2 px-1 space-y-2">
            <div className="bg-slate-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-2">
              <label className="text-[11px] text-[#475569] dark:text-slate-300 block">
                {unitSystem === 'si' ? 'Momen Inersia I (×10⁶ mm⁴)' : 'Moment of Inertia I (in⁴)'}
              </label>
              <input
                type="number"
                step="any"
                value={unitSystem === 'si' ? sectionI : Number(convertInertia(sectionI * 1e6).toFixed(2))}
                onChange={e => {
                  const val = parseFloat(e.target.value.replace(',', '.')) || 0;
                  onUpdateSectionI(unitSystem === 'si' ? val : toSIInertia(val) / 1e6);
                }}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => onUpdateSectionI(3125)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition cursor-pointer ${
                    sectionI === 3125
                      ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40 font-semibold'
                      : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {unitSystem === 'si' ? '300×500 (3125)' : '12×20 in (7508)'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSectionI(4000)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition cursor-pointer ${
                    sectionI === 4000
                      ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40 font-semibold'
                      : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {unitSystem === 'si' ? 'Default (4000)' : 'Default (9610)'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSectionI(237)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border transition cursor-pointer ${
                    sectionI === 237
                      ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40 font-semibold'
                      : 'bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {unitSystem === 'si' ? 'WF 400 (237)' : 'W16 (569)'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
