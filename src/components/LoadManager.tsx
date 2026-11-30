import React, { useState, useEffect } from 'react';
import { StructuralLoad, LoadType } from '../types/structural';
import { useUnits } from '../context/UnitContext';
import { Plus, Trash2, Layers, Pencil, Check, X } from 'lucide-react';

interface LoadManagerProps {
  loads: StructuralLoad[];
  onUpdateLoads: (loads: StructuralLoad[]) => void;
  beamLength: number;
  onSelectLoad?: (id: string) => void;
}

export const LoadManager: React.FC<LoadManagerProps> = ({
  loads,
  onUpdateLoads,
  beamLength,
  onSelectLoad
}) => {
  const {
    symbols,
    convertLength,
    convertForce,
    convertDistLoad,
    convertMoment,
    toSILength,
    toSIForce,
    toSIDistLoad,
    toSIMoment
  } = useUnits();

  const getSuggestedLabel = (type: LoadType, existingLoads: StructuralLoad[], ignoreId?: string | null): string => {
    const relevant = existingLoads.filter(l => l.id !== ignoreId);
    const prefix = type === 'point' ? 'P' : type === 'moment' ? 'M' : 'q';
    const typeCount = relevant.filter(l => {
      if (type === 'point') return l.type === 'point';
      if (type === 'moment') return l.type === 'moment';
      return l.type !== 'point' && l.type !== 'moment';
    }).length;

    let idx = typeCount + 1;
    const usedLabels = new Set(relevant.map(l => (l.label || '').trim().toLowerCase()));
    while (usedLabels.has(`${prefix}${idx}`.toLowerCase())) {
      idx += 1;
    }
    return `${prefix}${idx}`;
  };

  const [loadType, setLoadType] = useState<LoadType>('point');
  const [magnitude, setMagnitude] = useState<string>('25');
  const [magnitudeEnd, setMagnitudeEnd] = useState<string>('10');
  const [startPos, setStartPos] = useState<string>('3.0');
  const [endPos, setEndPos] = useState<string>('6.0');
  const [direction, setDirection] = useState<'down' | 'up' | 'cw' | 'ccw'>('down');
  const [label, setLabel] = useState<string>(() => getSuggestedLabel('point', loads));
  const [isCustomLabel, setIsCustomLabel] = useState<boolean>(false);
  const [editingLoadId, setEditingLoadId] = useState<string | null>(null);

  const fmtDisp = (val: number, decimals = 2) => String(Number(val.toFixed(decimals)));

  const parseNum = (val: string, fallback = 0): number => {
    const clean = val.replace(',', '.').trim();
    if (clean === '') return fallback;
    const n = parseFloat(clean);
    return isNaN(n) ? fallback : n;
  };

  // Keep auto-label synchronized with loadType and existing loads when not manually overridden or editing
  useEffect(() => {
    if (!editingLoadId && !isCustomLabel) {
      setLabel(getSuggestedLabel(loadType, loads));
    }
  }, [loadType, loads, editingLoadId, isCustomLabel]);

  const handleStartEdit = (load: StructuralLoad) => {
    setEditingLoadId(load.id);
    setLoadType(load.type);
    setLabel(load.label || getSuggestedLabel(load.type, loads, load.id));
    setIsCustomLabel(true);

    const dispMag =
      load.type === 'point'
        ? fmtDisp(convertForce(load.magnitude), 2)
        : load.type === 'moment'
          ? fmtDisp(convertMoment(load.magnitude), 2)
          : fmtDisp(convertDistLoad(load.magnitude), 2);
    setMagnitude(dispMag);

    setMagnitudeEnd(
      load.magnitudeEnd !== undefined
        ? fmtDisp(convertDistLoad(load.magnitudeEnd), 2)
        : '0'
    );
    setStartPos(fmtDisp(convertLength(load.startPos), 2));
    setEndPos(fmtDisp(convertLength(load.endPos ?? (beamLength || 6)), 2));
    setDirection(load.direction);

    if (onSelectLoad) {
      onSelectLoad(load.id);
    }
  };

  const handleCancelEdit = () => {
    setEditingLoadId(null);
    setIsCustomLabel(false);
    setLabel(getSuggestedLabel(loadType, loads));
  };

  const handleSubmitLoad = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedStart = toSILength(parseNum(startPos, 0));
    const parsedEnd = toSILength(parseNum(endPos, convertLength(beamLength || 6)));
    const rawMag = parseNum(magnitude, 20);
    const parsedMag =
      loadType === 'point'
        ? toSIForce(rawMag)
        : loadType === 'moment'
          ? toSIMoment(rawMag)
          : toSIDistLoad(rawMag);
    const parsedMagEnd = toSIDistLoad(parseNum(magnitudeEnd, 0));
    const fallbackLabel = getSuggestedLabel(loadType, loads, editingLoadId);

    const payload: StructuralLoad = {
      id: editingLoadId || 'load-' + Date.now().toString(36),
      type: loadType,
      startPos: Math.max(0, parsedStart),
      endPos: loadType !== 'point' && loadType !== 'moment' ? Math.max(parsedStart, parsedEnd) : undefined,
      magnitude: parsedMag,
      magnitudeEnd: loadType === 'triangular' || loadType === 'trapezoidal' ? parsedMagEnd : undefined,
      direction,
      label: label.trim() || fallbackLabel
    };

    if (editingLoadId) {
      onUpdateLoads(loads.map(l => (l.id === editingLoadId ? payload : l)));
      setEditingLoadId(null);
      setIsCustomLabel(false);
    } else {
      const nextLoads = [...loads, payload];
      onUpdateLoads(nextLoads);
      setIsCustomLabel(false);
      setLabel(getSuggestedLabel(loadType, nextLoads));
    }
  };

  const handleDelete = (id: string) => {
    if (editingLoadId === id) {
      setEditingLoadId(null);
      setIsCustomLabel(false);
    }
    onUpdateLoads(loads.filter(l => l.id !== id));
  };

  const dispMaxSpan = fmtDisp(convertLength(beamLength), 2);
  const isSinglePosLoad = loadType === 'point' || loadType === 'moment';

  return (
    <div className="bg-white dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl p-4 shadow-sm dark:shadow-xl text-xs space-y-4 transition-colors duration-300">
      <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
        <h3 className="font-bold text-[#0F172A] dark:text-slate-100 text-sm flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          Load Manager (Manajemen Pembebanan)
        </h3>
        <span className="font-mono text-[#0284C7] dark:text-[#38BDF8] font-semibold text-[11px]">{loads.length} Beban Aktif</span>
      </div>

      {/* Add / Edit Load Form */}
      <form onSubmit={handleSubmitLoad} className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700/70 space-y-3">
        {editingLoadId && (
          <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-slate-700">
            <span className="text-[11px] font-semibold text-[#0284C7] dark:text-[#38BDF8] flex items-center gap-1.5">
              <Pencil className="w-3 h-3" />
              Mengedit Beban: <span className="font-mono">{label || editingLoadId}</span>
            </span>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" /> Batal
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[#475569] dark:text-slate-300 font-medium block mb-1">Tipe Beban</label>
            <select
              value={loadType}
              onChange={e => {
                const t = e.target.value as LoadType;
                setLoadType(t);
                if (t === 'moment') setDirection('cw');
                else setDirection('down');
                if (!editingLoadId) {
                  setIsCustomLabel(false);
                  setLabel(getSuggestedLabel(t, loads));
                }
              }}
              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
            >
              <option value="point">Point Load (P, {symbols.force})</option>
              <option value="distributed">Uniform Distributed (q, {symbols.distLoad})</option>
              <option value="triangular">Triangular Distributed (q1→q2)</option>
              <option value="trapezoidal">Trapezoidal Distributed</option>
              <option value="moment">Applied Moment (M, {symbols.moment})</option>
            </select>
          </div>

          <div>
            <label className="text-[#475569] dark:text-slate-300 font-medium block mb-1">Label Beban</label>
            <input
              type="text"
              value={label}
              onChange={e => {
                const nextVal = e.target.value;
                setLabel(nextVal);
                setIsCustomLabel(nextVal.trim().length > 0);
              }}
              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white text-xs font-mono focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
              placeholder={getSuggestedLabel(loadType, loads, editingLoadId)}
            />
          </div>
        </div>

        {/* Magnitude inputs */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[#475569] dark:text-slate-300 font-medium block mb-1">
              {loadType === 'moment' ? `Besar Momen (${symbols.moment})` : loadType === 'point' ? `Besar Gaya P (${symbols.force})` : `Besar q1 (${symbols.distLoad})`}
            </label>
            <input
              type="number"
              step="any"
              value={magnitude}
              onChange={e => setMagnitude(e.target.value)}
              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
              placeholder="misal: 16.9"
              required
            />
          </div>

          {loadType !== 'point' && loadType !== 'moment' ? (
            <div>
              <label className="text-[#475569] dark:text-slate-300 font-medium block mb-1">Besar q2 ({symbols.distLoad})</label>
              <input
                type="number"
                step="any"
                value={magnitudeEnd}
                onChange={e => setMagnitudeEnd(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
                placeholder="misal: 16.9"
              />
            </div>
          ) : (
            <div>
              <label className="text-[#475569] dark:text-slate-300 font-medium block mb-1">Arah Beban</label>
              <select
                value={direction}
                onChange={e => setDirection(e.target.value as any)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white text-xs focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
              >
                {loadType === 'moment' ? (
                  <>
                    <option value="cw">Searah Jarum Jam (CW)</option>
                    <option value="ccw">Berlawanan Arah (CCW)</option>
                  </>
                ) : (
                  <>
                    <option value="down">Ke Bawah (Gravitasi ↓)</option>
                    <option value="up">Ke Atas (Uplift ↑)</option>
                  </>
                )}
              </select>
            </div>
          )}
        </div>

        {/* Positions */}
        <div className={`grid ${isSinglePosLoad ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'} gap-2.5`}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[#475569] dark:text-slate-300 font-medium">
                {isSinglePosLoad ? `Posisi Beban x (${symbols.length})` : `Posisi Mulai x1 (${symbols.length})`}
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                Maks: {dispMaxSpan} {symbols.length}
              </span>
            </div>
            <input
              type="number"
              step="any"
              value={startPos}
              onChange={e => setStartPos(e.target.value)}
              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
              min="0"
              max={beamLength > 0 ? Number(convertLength(beamLength).toFixed(4)) : undefined}
              placeholder="misal: 3.0"
              required
            />
          </div>

          {!isSinglePosLoad && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-[#475569] dark:text-slate-300 font-medium">
                  Posisi Akhir x2 ({symbols.length})
                </label>
                <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                  Maks: {dispMaxSpan} {symbols.length}
                </span>
              </div>
              <input
                type="number"
                step="any"
                value={endPos}
                onChange={e => setEndPos(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[#0F172A] dark:text-white font-mono tabular-nums focus:border-[#0284C7] dark:focus:border-[#38BDF8] outline-none"
                min="0"
                max={beamLength > 0 ? Number(convertLength(beamLength).toFixed(4)) : undefined}
                placeholder="misal: 6.0"
                required
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 py-2 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-sky-600 dark:hover:bg-sky-500 text-white rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            {editingLoadId ? (
              <>
                <Check className="w-3.5 h-3.5" /> Simpan Perubahan Beban
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" /> Tambahkan Beban ke Model
              </>
            )}
          </button>
          {editingLoadId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-3.5 py-2 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#475569] dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              Batal
            </button>
          )}
        </div>
      </form>

      {/* Active Loads List */}
      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {loads.map(l => {
          const dispMag =
            l.type === 'point'
              ? fmtDisp(convertForce(l.magnitude), 2)
              : l.type === 'moment'
                ? fmtDisp(convertMoment(l.magnitude), 2)
                : fmtDisp(convertDistLoad(l.magnitude), 2);
          const dispUnit =
            l.type === 'point' ? symbols.force : l.type === 'moment' ? symbols.moment : symbols.distLoad;
          const isEditing = editingLoadId === l.id;
          return (
            <div
              key={l.id}
              onClick={() => onSelectLoad && onSelectLoad(l.id)}
              className={`p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition text-[11px] ${
                isEditing
                  ? 'bg-sky-50/90 dark:bg-sky-500/15 border-[#0284C7] dark:border-sky-500/60'
                  : 'bg-slate-50 hover:bg-sky-50/70 dark:bg-slate-800/80 dark:hover:bg-slate-800 border-[#E2E8F0] dark:border-slate-700/70 hover:border-sky-300 dark:hover:border-sky-500/40'
              }`}
            >
              <div className="min-w-0">
                <span className="font-bold text-[#0F172A] dark:text-slate-100 mr-1.5">{l.label}</span>
                <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums font-semibold">
                  {dispMag} {dispUnit}
                </span>
                <span className="text-[#64748B] dark:text-slate-400 ml-2 font-mono tabular-nums">
                  [x = {fmtDisp(convertLength(l.startPos), 2)} {symbols.length} {l.endPos !== undefined ? `→ ${fmtDisp(convertLength(l.endPos), 2)} ${symbols.length}` : ''}]
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0 ml-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartEdit(l);
                  }}
                  className="text-[#64748B] dark:text-slate-400 hover:text-[#0284C7] dark:hover:text-[#38BDF8] hover:bg-sky-50 dark:hover:bg-sky-500/15 p-1 rounded transition cursor-pointer"
                  title={`Edit ${l.label || 'beban'}`}
                  aria-label={`Edit ${l.label || 'beban'}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(l.id);
                  }}
                  className="text-[#64748B] dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 p-1 rounded transition cursor-pointer"
                  title={`Hapus ${l.label || 'beban'}`}
                  aria-label={`Hapus ${l.label || 'beban'}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

