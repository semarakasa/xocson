import React from 'react';
import { BookOpen, Compass, Gamepad2, Info, ShieldCheck, X } from 'lucide-react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_STEPS = [
  {
    step: '1',
    title: 'Pilih Titik Awal Strategis',
    desc: 'Saat permainan dimulai, ketuk daratan netral dengan akses laut/sungai dan Sumber Daya Alam (SDA) bernilai tinggi seperti Tanah Vulkanik, Rempah, atau Mineral.',
    accent: 'border-sky-500/45 bg-sky-950/35 text-sky-300',
  },
  {
    step: '2',
    title: 'Bangun Ekonomi & SDA',
    desc: 'Aktifkan mode peta SDA untuk melihat zona kaya. Bangun Kota, Pertanian, dan Pelabuhan/Pasar agar kas emas tetap surplus sambil menjaga Stabilitas & Pangan.',
    accent: 'border-emerald-500/45 bg-emerald-950/35 text-emerald-300',
  },
  {
    step: '3',
    title: 'Rekrut Pasukan & Riset Era',
    desc: 'Atur rasio pasukan/pekerja di panel bawah, lalu investasikan Universitas & Akademi untuk mengumpulkan Poin Riset (RP) guna naik era dari Abad Pertengahan hingga Era Informasi.',
    accent: 'border-amber-500/45 bg-amber-950/35 text-amber-300',
  },
  {
    step: '4',
    title: 'Diplomasi & Strategi Menang',
    desc: 'Padukan serangan terarah, perjanjian damai, aliansi, embargo, dan Negara Boneka untuk menekan lawan hingga mencapai target dominasi wilayah (50% / 85% / 95%).',
    accent: 'border-violet-500/45 bg-violet-950/35 text-violet-300',
  },
] as const;

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto bg-[#050c17]/82 flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="how-to-play-modal"
        aria-label="Cara Main XOCSON"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] rounded-xl bg-[#0d192c] border border-sky-400/50 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-700/70">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-wide uppercase">
                Cara Main XOCSON
              </h2>
              <p className="text-[10.5px] text-slate-400 leading-snug">
                Panduan singkat 4 langkah untuk memimpin negara dari tahun 1444 hingga menang
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup panduan cara main"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto touch-pan-y overscroll-contain space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GUIDE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-lg bg-[#091527] border border-slate-700/75 p-3 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded border font-mono-num text-xs font-bold flex items-center justify-center shrink-0 ${item.accent}`}
                  >
                    {item.step}
                  </span>
                  <h3 className="text-xs font-bold text-white leading-tight">{item.title}</h3>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-[#081322] border border-slate-700/70 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 mb-1.5">
              <Gamepad2 className="w-3.5 h-3.5" />
              Ringkasan Kontrol Cepat
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[10.5px] text-slate-300">
              <span>• Klik / Ketuk daratan musuh: Serang</span>
              <span>• Klik / Ketuk provinsi sendiri: Kelola provinsi</span>
              <span>• Klik kanan / tahan: Menu taktis cepat</span>
              <span>• Drag peta / cubit dua jari: Geser &amp; zoom</span>
              <span>• [Spasi]: Sembunyikan/tampilkan batas</span>
              <span>• [P]: Jeda &amp; Simpan/Backup JSON · [R]: Pusatkan</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto bg-[#050c17]/82 flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="about-credits-modal"
        aria-label="Tentang dan Kredit XOCSON"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88dvh] rounded-xl bg-[#0d192c] border border-emerald-400/50 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-700/70">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold text-white tracking-wide uppercase">
                Tentang &amp; Kredit
              </h2>
              <p className="text-[10.5px] text-emerald-300 font-mono-num">
                XOCSON — Grand Strategy 8-Bit · Rilis v1.0
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup tentang dan kredit"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto touch-pan-y overscroll-contain space-y-3 text-xs text-slate-200">
          <div className="rounded-lg bg-[#091527] border border-slate-700/75 p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">XOCSON v1.0</span>
              <span className="font-mono-num text-[10px] text-sky-300">6 MP · 30.000 Provinsi</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Simulasi grand strategy geopolitik 2D real-time bergaya dark navy 8-bit. Mulai dari
              Abad Pertengahan (1444) hingga Era Informasi dengan 28 bangunan, 12 riset teknologi,
              manajemen Negara Boneka, diplomasi berlapis, ekonomi makro, serta mode offline penuh.
            </p>
          </div>

          <div className="rounded-lg bg-[#091527] border border-slate-700/75 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-300 text-[11px]">
              <Compass className="w-3.5 h-3.5" />
              Kredit Pembuat
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Dirancang dan dikembangkan secara independen sebagai proyek orisinal{' '}
              <strong className="text-white">Tim XOCSON</strong>. Seluruh peta, ikon 8-bit, sistem
              ekonomi, diplomasi, dan mekanik simulasi berjalan 100% lokal di perangkat pemain.
            </p>
          </div>

          <div className="rounded-lg bg-emerald-950/30 border border-emerald-500/40 p-3 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-emerald-100 leading-relaxed">
              <strong>Offline PWA &amp; Backup Save:</strong> Permainan tersimpan otomatis secara
              lokal di browser (3 slot). Gunakan tombol <strong>Ekspor / Impor JSON</strong> di menu
              Jeda [P] untuk mencadangkan atau memindahkan progres antar perangkat.
            </div>
          </div>

          <div className="text-[10.5px] text-slate-400 leading-relaxed border-t border-slate-800 pt-2">
            Kontrol: Klik/ketuk serang · Drag geser peta · Gulir/cubit zoom · [P] Jeda &amp; Save ·
            [M] Suara · [V] Mode ikon bangunan · [Spasi] Batas wilayah.
          </div>
        </div>
      </div>
    </div>
  );
};
