import React, { useState, useEffect, useRef, useMemo } from 'react';
import { DatabaseService } from '../services/db';
import { CalculationRecord } from '../types/auth';
import {
  Search,
  Compass,
  Layers,
  BookOpen,
  History,
  ArrowRight,
  X,
  Sliders,
  Wrench,
  CheckCircle2,
  FileText,
  CornerDownLeft,
  Command
} from 'lucide-react';

export type SearchCategory = 'all' | 'module' | 'doc' | 'record';

export interface SearchResultItem {
  id: string;
  category: 'module' | 'doc' | 'record';
  title: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  icon: React.ReactNode;
  keywords: string[];
  action: () => void;
}

interface GlobalSearchBarProps {
  variant?: 'bar' | 'icon';
  onNavigate: (view: 'dashboard' | 'structural' | 'concrete' | 'history' | 'docs' | 'admin', params?: {
    structuralType?: 'beam' | 'truss';
    beamPreset?: string;
    concreteSubModule?: 'analysis' | 'design' | 'shear';
    concreteSectionType?: 'rectangular' | 't_beam' | 'l_beam';
    openRecord?: CalculationRecord;
  }) => void;
}

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({ variant = 'bar', onNavigate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Global Keyboard Shortcut: Ctrl + K or Cmd + K or "/"
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in another input/textarea
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setIsOpen(prev => !prev);
      } else if (e.key === '/' && !isInput) {
        e.preventDefault();
        setIsOpen(true);
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    } else {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Read calculation records from DatabaseService dynamically
  const records = useMemo(() => {
    try {
      return DatabaseService.getCalculationRecords();
    } catch {
      return [];
    }
  }, [isOpen]);

  // Index of static engineering modules and documentation topics
  const searchableCatalog: SearchResultItem[] = useMemo(() => {
    const items: SearchResultItem[] = [
      // ================= MODULES =================
      {
        id: 'mod-beam-det',
        category: 'module',
        title: 'Analisis Balok Statis Tertentu (Determinate Beam)',
        subtitle: 'Perhitungan reaksi tumpuan sendi-rol, kantilever, overhang, beban titik, merata (UDL), dan segitiga.',
        badge: 'Modul Struktur',
        badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
        icon: <Compass className="w-4 h-4 text-[#0284C7]" />,
        keywords: ['balok', 'beam', 'statis tertentu', 'sendi rol', 'kantilever', 'overhang', 'reaksi tumpuan', 'simple beam'],
        action: () => {
          onNavigate('structural', { structuralType: 'beam' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-cross-indet',
        category: 'module',
        title: 'Balok Statis Tak Tentu — Metode Cross (Moment Distribution)',
        subtitle: 'Analisis balok jepit-jepit, jepit-rol, dan balok menerus multi-bentang dengan rotasi dan distribusi momen.',
        badge: 'Metode Cross',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: <Sliders className="w-4 h-4 text-indigo-600" />,
        keywords: ['metode cross', 'cross', 'statis tak tentu', 'balok menerus', 'continuous beam', 'jepit jepit', 'jepit rol', 'indeterminate'],
        action: () => {
          onNavigate('structural', { structuralType: 'beam', beamPreset: 'continuous_2span' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-truss-2d',
        category: 'module',
        title: 'Analisis Rangka Batang 2D (2D Truss CAD)',
        subtitle: 'Pemodelan interaktif rangka batang, titik buhul (joints), tumpuan, beban titik, dan metode keseimbangan titik buhul.',
        badge: 'Truss CAD',
        badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
        icon: <Layers className="w-4 h-4 text-blue-600" />,
        keywords: ['rangka batang', 'truss', '2d truss', 'titik buhul', 'method of joints', 'gaya batang', 'warren', 'pratt', 'howe'],
        action: () => {
          onNavigate('structural', { structuralType: 'truss' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-sfd-bmd',
        category: 'module',
        title: 'Diagram Gaya Geser (SFD) & Momen Lentur (BMD)',
        subtitle: 'Visualisasi kurva gaya lintang V(x) dan momen lentur M(x), titik V=0, serta nilai ekstrim V maks dan M maks.',
        badge: 'Diagram V & M',
        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <Compass className="w-4 h-4 text-emerald-600" />,
        keywords: ['sfd', 'bmd', 'gaya geser', 'momen lentur', 'diagram', 'shear force', 'bending moment', 'v maks', 'm maks'],
        action: () => {
          onNavigate('structural', { structuralType: 'beam' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-concrete-analysis',
        category: 'module',
        title: 'Analisis Kapasitas Lentur Balok Beton Bertulang (SNI 2847)',
        subtitle: 'Hitung kuat momen nominal Mn, momen rencana phiMn, regangan baja tarik epsilon_t, dan rasio tulangan rho.',
        badge: 'Analisis Beton',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: <Layers className="w-4 h-4 text-indigo-600" />,
        keywords: ['analisis lentur', 'kapasitas lentur', 'beton bertulang', 'phiMn', 'Mn', 'whitney', 'regangan baja', 'sni 2847'],
        action: () => {
          onNavigate('concrete', { concreteSubModule: 'analysis' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-concrete-design',
        category: 'module',
        title: 'Desain Kebutuhan Tulangan Lentur Balok (Singular & Doubly)',
        subtitle: 'Perhitungan kebutuhan luas tulangan baja As, rekomendasi jumlah batang D10–D36, dan cek tulangan rangkap.',
        badge: 'Desain Lentur',
        badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
        icon: <Wrench className="w-4 h-4 text-[#0284C7]" />,
        keywords: ['desain lentur', 'tulangan tarik', 'tulangan rangkap', 'luas tulangan', 'as perlu', 'rebar', 'jumlah tulangan'],
        action: () => {
          onNavigate('concrete', { concreteSubModule: 'design' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-concrete-tbeam',
        category: 'module',
        title: 'Desain Balok Penampang Sayap T & L (Flanged Beam)',
        subtitle: 'Analisis balok T dan balok L dengan lebar sayap efektif be, tebal pelat hf, dan kasus a <= hf atau a > hf.',
        badge: 'Balok T & L',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: <Layers className="w-4 h-4 text-indigo-600" />,
        keywords: ['balok t', 'balok l', 'flanged beam', 't beam', 'l beam', 'lebar sayap', 'tebal slab'],
        action: () => {
          onNavigate('concrete', { concreteSubModule: 'design', concreteSectionType: 't_beam' });
          setIsOpen(false);
        }
      },
      {
        id: 'mod-concrete-shear',
        category: 'module',
        title: 'Desain Tulangan Geser & Sengkang (Stirrup Design)',
        subtitle: 'Kuat geser beton nominal Vc, tahanan geser sengkang Vs, spasi sengkang daerah kritis tumpuan dan lapangan.',
        badge: 'Desain Geser',
        badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: <Wrench className="w-4 h-4 text-rose-600" />,
        keywords: ['sengkang', 'stirrup', 'tulangan geser', 'shear design', 'vc', 'vs', 'spasi sengkang', 'geser balok'],
        action: () => {
          onNavigate('concrete', { concreteSubModule: 'shear' });
          setIsOpen(false);
        }
      },

      // ================= DOCUMENTATION & SNI FORMULAS =================
      {
        id: 'doc-bab3',
        category: 'doc',
        title: 'Bab 3: Teori Analisis Lentur Balok Beton (Agus Setiawan)',
        subtitle: 'Asumsi blok tegangan ekuivalen Whitney, rasio tulangan seimbang rho_b, batas daktilitas tarik, dan faktor reduksi phi.',
        badge: 'Dokumentasi SNI',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: <BookOpen className="w-4 h-4 text-purple-600" />,
        keywords: ['bab 3', 'whitney', 'analisis lentur', 'buku agus setiawan', 'rho balance', 'daktilitas', 'regangan'],
        action: () => {
          onNavigate('docs');
          setIsOpen(false);
        }
      },
      {
        id: 'doc-bab4',
        category: 'doc',
        title: 'Bab 4: Prosedur Desain Tulangan Lentur (Agus Setiawan)',
        subtitle: 'Indeks ketahanan momen Ru, perhitungan luas tulangan As = rho*b*d, spasi bersih min 25 mm, dan tebal selimut 40 mm.',
        badge: 'Dokumentasi SNI',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: <BookOpen className="w-4 h-4 text-purple-600" />,
        keywords: ['bab 4', 'desain lentur', 'indeks tahanan', 'ru', 'selimut beton', 'spasi tulangan'],
        action: () => {
          onNavigate('docs');
          setIsOpen(false);
        }
      },
      {
        id: 'doc-bab5',
        category: 'doc',
        title: 'Bab 5: Landasan Desain Tulangan Geser (SNI 2847:2013)',
        subtitle: 'Formula kuat geser beton Vc = 0.17*lambda*sqrt(fc)*bw*d, tahanan sengkang Vs, batas spasi s_maks = min(d/2, 600mm).',
        badge: 'Dokumentasi SNI',
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: <BookOpen className="w-4 h-4 text-purple-600" />,
        keywords: ['bab 5', 'rumus geser', 'vc', 'vs', 'spasi sengkang', 'sni 2847 2013'],
        action: () => {
          onNavigate('docs');
          setIsOpen(false);
        }
      },
      {
        id: 'doc-sni-2847',
        category: 'doc',
        title: 'Standar Acuan Resmi: SNI 2847:2013 & Erlangga 2016',
        subtitle: 'Persyaratan beton struktural untuk bangunan gedung Indonesia dan implementasi komputasi numerik deterministik.',
        badge: 'Standar Nasional',
        badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
        icon: <BookOpen className="w-4 h-4 text-amber-600" />,
        keywords: ['sni', 'sni 2847:2013', 'erlangga', 'agus setiawan', 'standar nasional', 'spesifikasi'],
        action: () => {
          onNavigate('docs');
          setIsOpen(false);
        }
      }
    ];

    // ================= DYNAMIC CALCULATION RECORDS =================
    records.forEach(rec => {
      const isConcrete = rec.category === 'concrete_design' || rec.category === 'shear_design';
      items.push({
        id: `rec-${rec.id}`,
        category: 'record',
        title: rec.title,
        subtitle: `${rec.summary} (${new Date(rec.timestamp).toLocaleDateString('id-ID')})`,
        badge: rec.status === 'safe' ? 'Aman / Safe' : rec.status === 'analyzed' ? 'Dianalisis' : 'Perlu Evaluasi',
        badgeColor: rec.status === 'safe'
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : rec.status === 'analyzed'
          ? 'bg-sky-50 text-sky-700 border-sky-200'
          : 'bg-amber-50 text-amber-700 border-amber-200',
        icon: <History className="w-4 h-4 text-emerald-600" />,
        keywords: [
          rec.title,
          rec.summary,
          rec.standard,
          rec.subType,
          rec.category,
          'riwayat',
          'history',
          'perhitungan',
          'kalkulasi'
        ],
        action: () => {
          if (isConcrete) {
            onNavigate('concrete', { openRecord: rec });
          } else {
            onNavigate('structural', { openRecord: rec });
          }
          setIsOpen(false);
        }
      });
    });

    return items;
  }, [records, onNavigate]);

  // Filtered results based on query & active tab
  const filteredResults = useMemo(() => {
    let list = searchableCatalog;

    if (activeCategory !== 'all') {
      list = list.filter(item => item.category === activeCategory);
    }

    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery) {
      // If query is empty, show all items (prioritizing modules, then docs, then recent records)
      return list.slice(0, 10);
    }

    const queryWords = cleanQuery.split(/\s+/).filter(Boolean);

    return list
      .filter(item => {
        const textToSearch = `${item.title} ${item.subtitle} ${item.keywords.join(' ')}`.toLowerCase();
        return queryWords.every(word => textToSearch.includes(word));
      })
      .slice(0, 15);
  }, [searchableCatalog, query, activeCategory]);

  // Adjust selected index on query/filter changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeCategory]);

  // Handle keyboard navigation inside the list
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % (filteredResults.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + (filteredResults.length || 1)) % (filteredResults.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredResults[selectedIndex]) {
        filteredResults[selectedIndex].action();
      }
    }
  };

  const getCategoryLabel = (cat: 'module' | 'doc' | 'record') => {
    if (cat === 'module') return 'MODUL';
    if (cat === 'doc') return 'DOKUMEN';
    return 'RIWAYAT';
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Search Trigger */}
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Cari modul, rumus..."
          title="Cari modul, rumus SNI, atau riwayat (Ctrl+K)"
          className="w-9 h-9 rounded-full bg-white/70 dark:bg-white/5 backdrop-blur-md border border-white/75 dark:border-white/10 hover:border-[#2563EB]/50 dark:hover:border-[#38BDF8]/40 hover:bg-white dark:hover:bg-white/10 shadow-[0_4px_16px_rgba(31,38,135,0.06)] dark:shadow-none flex items-center justify-center text-[#334155] hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white transition-all duration-300 cursor-pointer shrink-0"
        >
          <Search className="w-4 h-4" strokeWidth={1.9} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Cari modul, rumus..."
          className="flex items-center justify-center sm:justify-start gap-2 w-8 h-8 sm:w-44 xl:w-56 max-w-[11rem] xl:max-w-[14rem] sm:h-auto sm:px-3 sm:py-1.5 rounded-full bg-white/65 hover:bg-white/90 dark:bg-white/5 dark:hover:bg-white/10 backdrop-blur-md border border-white/70 hover:border-[#2563EB]/40 dark:border-white/10 dark:hover:border-[#38BDF8]/40 text-xs text-[#64748B] hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white transition-all duration-300 group cursor-pointer shadow-[0_4px_16px_rgba(31,38,135,0.04)] dark:shadow-none shrink-0"
          title="Cari modul rekayasa, rumus SNI, atau riwayat perhitungan (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#2563EB] dark:text-slate-400 dark:group-hover:text-[#38BDF8] transition-colors shrink-0" />
          <span className="hidden sm:inline truncate flex-1 text-left">
            Cari modul, rumus...
          </span>
          <kbd className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono bg-white/80 text-[#64748B] border border-[#E2E8F0] dark:bg-white/10 dark:text-slate-300 dark:border-white/15 rounded-full shrink-0">
            <span className="text-[10px]">⌘</span>K
          </kbd>
        </button>
      )}

      {/* Global Search Command-Palette Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/25 dark:bg-black/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 md:p-12 animate-in fade-in duration-150">
          <div
            className="border border-white/75 dark:border-white/15 rounded-[24px] max-w-2xl w-full shadow-[0_20px_60px_rgba(15,23,42,0.16)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col max-h-[85vh] text-[#0F172A] dark:text-slate-100 animate-in zoom-in-95 duration-150 bg-white/92 dark:bg-slate-900/95 backdrop-blur-xl transition-colors duration-300"
            onClick={e => e.stopPropagation()}
          >
            {/* Top Search Input Row */}
            <div className="p-4 border-b border-[#E2E8F0] dark:border-white/10 flex items-center gap-3 bg-white/80 dark:bg-slate-900/80">
              <Search className="w-5 h-5 text-[#2563EB] dark:text-[#38BDF8] shrink-0 ml-1" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Cari modul (balok, truss, beton), bab SNI, atau riwayat kalkulasi..."
                className="w-full bg-transparent text-sm sm:text-base text-[#0F172A] dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none font-sans"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="p-1 rounded-lg text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-[#475569] dark:text-slate-300 text-xs font-mono transition border border-slate-200 dark:border-white/10"
              >
                ESC
              </button>
            </div>

            {/* Category Filter Segmented Dock */}
            <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-slate-950/60 flex items-center gap-2 overflow-x-auto text-xs">
              <button
                onClick={() => setActiveCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border whitespace-nowrap shrink-0 ${
                  activeCategory === 'all'
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-xs'
                    : 'bg-white dark:bg-white/5 text-[#475569] dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                Semua ({searchableCatalog.length})
              </button>
              <button
                onClick={() => setActiveCategory('module')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeCategory === 'module'
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-xs'
                    : 'bg-white dark:bg-white/5 text-[#475569] dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Modul ({searchableCatalog.filter(i => i.category === 'module').length})</span>
              </button>
              <button
                onClick={() => setActiveCategory('doc')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeCategory === 'doc'
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-xs'
                    : 'bg-white dark:bg-white/5 text-[#475569] dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Dokumentasi ({searchableCatalog.filter(i => i.category === 'doc').length})</span>
              </button>
              <button
                onClick={() => setActiveCategory('record')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeCategory === 'record'
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-xs'
                    : 'bg-white dark:bg-white/5 text-[#475569] dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat ({records.length})</span>
              </button>
            </div>

            {/* Results List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-white dark:bg-slate-900">
              {filteredResults.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <div className="w-12 h-12 rounded-md bg-slate-100 dark:bg-white/5 border border-[#CBD5E1] dark:border-white/10 flex items-center justify-center mx-auto text-slate-400">
                    <Search className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-[#0F172A] dark:text-white text-sm">Tidak ada hasil yang cocok</h4>
                  <p className="text-xs text-[#475569] dark:text-slate-400 max-w-sm mx-auto">
                    Coba gunakan kata kunci umum seperti: <code className="text-[#0284C7] dark:text-[#38BDF8]">balok</code>, <code className="text-[#0284C7] dark:text-[#38BDF8]">truss</code>, <code className="text-[#0284C7] dark:text-[#38BDF8]">sengkang</code>, <code className="text-[#0284C7] dark:text-[#38BDF8]">cross</code>, atau <code className="text-[#0284C7] dark:text-[#38BDF8]">bab 3</code>.
                  </p>
                </div>
              ) : (
                filteredResults.map((item, index) => {
                  const isSelected = index === selectedIndex;
                  return (
                    <div
                      key={item.id}
                      onClick={item.action}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`p-3 rounded-md cursor-pointer transition-colors flex items-start justify-between gap-3 border ${
                        isSelected
                          ? 'bg-sky-50/90 border-[#0284C7] text-[#0F172A] dark:bg-sky-500/15 dark:border-[#38BDF8]/60 dark:text-white'
                          : 'bg-white border-[#E2E8F0] hover:bg-slate-50 hover:border-[#CBD5E1] dark:bg-slate-900/70 dark:border-white/10 dark:hover:bg-white/5 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className={`p-2 rounded-lg mt-0.5 shrink-0 border transition ${
                            isSelected
                              ? 'bg-white border-sky-200 dark:bg-sky-500/20 dark:border-sky-400/40'
                              : 'bg-slate-50 border-slate-200 dark:bg-white/5 dark:border-white/10'
                          }`}
                        >
                          {item.icon}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-mono font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10">
                              {getCategoryLabel(item.category)}
                            </span>
                            <span className="font-semibold text-sm text-[#0F172A] dark:text-white">
                              {item.title}
                            </span>
                          </div>

                          <p className="text-xs text-[#475569] dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${item.badgeColor} dark:bg-white/10 dark:text-slate-200 dark:border-white/15`}>
                          {item.badge}
                        </span>
                        {isSelected && (
                          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-[#0284C7] dark:text-[#38BDF8] font-semibold">
                            Buka <CornerDownLeft className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Shortcut Hints */}
            <div className="p-3 px-5 bg-[#F8FAFC] dark:bg-slate-950/70 border-t border-[#E2E8F0] dark:border-white/10 flex flex-wrap items-center justify-between text-[11px] text-[#475569] dark:text-slate-400 font-mono gap-2">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-white/10 rounded border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200">↑</kbd>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-white/10 rounded border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200">↓</kbd>
                  <span>Pilih</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-white/10 rounded border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200">↵</kbd>
                  <span>Buka Modul</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-white/10 rounded border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200">ESC</kbd>
                  <span>Tutup</span>
                </span>
              </div>
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredResults.length} hasil ditemukan
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
