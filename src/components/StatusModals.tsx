import React, { useRef, useState } from 'react';
import { Download, FolderOpen, Save, Upload } from 'lucide-react';
import { GameSnapshot } from '../game/types';
import { formatCompactNumber } from '../game/rules';
import { FlagIcon } from './FlagIcon';

interface StatusModalsProps {
  snapshot: GameSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onExportJson: () => string | null;
  onImportJson: (raw: string) => boolean;
}

export const StatusModals: React.FC<StatusModalsProps> = React.memo(({
  snapshot,
  onResume,
  onRestart,
  onBackToTitle,
  onSaveSlot,
  onLoadSlot,
  onExportJson,
  onImportJson,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const { phase } = snapshot;
  if (phase !== 'paused' && phase !== 'victory' && phase !== 'defeat') return null;

  const handleExport = () => {
    const json = onExportJson();
    if (!json) {
      setBackupNotice({ ok: false, text: 'Gagal membuat file cadangan JSON.' });
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `xocson-save-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupNotice({ ok: true, text: 'Backup JSON berhasil diunduh.' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = typeof reader.result === 'string' && onImportJson(reader.result);
      setBackupNotice(
        ok
          ? { ok: true, text: 'Backup JSON berhasil dimuat!' }
          : { ok: false, text: 'File JSON tidak valid atau rusak.' }
      );
    };
    reader.onerror = () => {
      setBackupNotice({ ok: false, text: 'Gagal membaca file backup.' });
    };
    reader.readAsText(file);
  };

  const mins = Math.floor(snapshot.simTime / 60);
  const secs = Math.floor(snapshot.simTime % 60);
  const timeText = `${mins}:${secs.toString().padStart(2, '0')}`;

  if (phase === 'paused') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#091423]/75">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          className="w-full max-w-md max-h-[88dvh] overflow-y-auto touch-pan-y overscroll-contain rounded-xl bg-[#0d192c] border border-slate-600/55 shadow-2xl p-4 sm:p-6 text-center"
        >
          <h2 className="font-display text-3xl font-bold tracking-wide text-white uppercase">
            Permainan Dijeda
          </h2>
          <p className="text-xs text-slate-400 mt-1 mb-4">
            Wilayah {snapshot.playerLandPct.toFixed(1)}%/{snapshot.victoryTargetPct}% · Era {snapshot.eraName} · Waktu {timeText}
          </p>

          {/* 3-Slot Offline Save & Load */}
          <div className="mb-4 rounded-lg bg-[#081526] border border-slate-700/70 p-2.5 text-left space-y-1.5">
            <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wide">
              Simpan &amp; Muat Offline
            </div>
            {snapshot.saveSlots.map((slotInfo) => (
              <div
                key={slotInfo.slot}
                className="flex items-center justify-between gap-2 rounded-md bg-[#0d1c30] border border-slate-700/60 px-2.5 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-white truncate">
                    Slot #{slotInfo.slot} · {slotInfo.occupied ? slotInfo.playerName : 'Kosong'}
                  </div>
                  <div className="text-[10px] font-mono-num text-slate-400 truncate">
                    {slotInfo.occupied
                      ? `${(slotInfo.landPct ?? 0).toFixed(1)}% · ${Math.floor((slotInfo.simTime ?? 0) / 60)}m${Math.floor((slotInfo.simTime ?? 0) % 60)}d`
                      : 'Belum ada data tersimpan'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-testid={`save-slot-${slotInfo.slot}`}
                    onClick={() => onSaveSlot(slotInfo.slot)}
                    className="min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                    Simpan
                  </button>
                  <button
                    type="button"
                    data-testid={`load-slot-${slotInfo.slot}`}
                    disabled={!slotInfo.occupied}
                    onClick={() => onLoadSlot(slotInfo.slot)}
                    className="min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <FolderOpen className="w-3 h-3" />
                    Muat
                  </button>
                </div>
              </div>
            ))}
            <div className="pt-1.5 mt-1 border-t border-slate-700/60 flex items-center gap-1.5">
              <button
                type="button"
                data-testid="export-save-json"
                onClick={handleExport}
                className="min-h-[36px] sm:min-h-0 flex-1 py-1.5 px-2 rounded bg-[#142742] hover:bg-[#1d395e] border border-sky-500/40 text-[10.5px] font-bold text-sky-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                Ekspor .json
              </button>
              <button
                type="button"
                data-testid="import-save-json"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[36px] sm:min-h-0 flex-1 py-1.5 px-2 rounded bg-[#142742] hover:bg-[#1d395e] border border-emerald-500/40 text-[10.5px] font-bold text-emerald-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                Impor .json
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {backupNotice && (
              <div
                className={`text-[10px] font-semibold px-2 py-1 rounded ${
                  backupNotice.ok
                    ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/40'
                    : 'bg-rose-950/60 text-rose-200 border border-rose-500/40'
                }`}
              >
                {backupNotice.text}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-semibold text-white cursor-pointer"
            >
              Lanjutkan [P]
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-lg bg-[#162a45] hover:bg-[#1e395c] text-sm font-semibold text-slate-100 cursor-pointer"
            >
              Mulai Ulang Peta
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="w-full py-2.5 rounded-lg border border-slate-600/60 hover:bg-slate-800/70 text-sm font-medium text-slate-300 cursor-pointer"
            >
              Kembali ke Lobi
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVictory = phase === 'victory';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#091423]/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isVictory ? 'Kemenangan Mutlak' : 'Kekalahan'}
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto touch-pan-y overscroll-contain rounded-xl bg-[#0d192c] border border-slate-600/55 shadow-2xl p-4 sm:p-6 text-center"
      >
        {snapshot.player && (
          <div className="flex justify-center mb-2">
            <FlagIcon
              flagId={snapshot.player.flagId}
              colorHex={snapshot.player.color.hex}
              className="w-10 h-6 rounded-[3px] border border-white/60 shadow"
            />
          </div>
        )}
        <h2
          className={`font-display text-4xl font-extrabold tracking-wider uppercase ${
            isVictory ? 'text-amber-400' : 'text-rose-400'
          }`}
        >
          {isVictory ? 'Kemenangan Mutlak!' : 'Negara Tumbang'}
        </h2>
        <p className="text-sm text-slate-300 mt-1 mb-5">
          {isVictory
            ? `${snapshot.player?.name ?? 'Negara Anda'} berhasil menguasai peta!`
            : `Pemenang ronde: ${snapshot.winnerName ?? 'Kekaisaran Lawan'}`}
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-6">
          <div className="rounded-lg bg-[#091423] border border-slate-700/70 p-3">
            <div className="text-[11px] text-slate-400 uppercase">Puncak Wilayah</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {snapshot.peakLandPct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded-lg bg-[#091423] border border-slate-700/70 p-3">
            <div className="text-[11px] text-slate-400 uppercase">Durasi</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">{timeText}</div>
          </div>
          <div className="rounded-lg bg-[#091423] border border-slate-700/70 p-3">
            <div className="text-[11px] text-slate-400 uppercase">Penaklukan</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {snapshot.nationsConquered}
            </div>
          </div>
        </div>

        {snapshot.player && (
          <div className="text-xs text-slate-400 mb-5 font-mono-num">
            Sisa Emas: {formatCompactNumber(snapshot.player.gold)} · Kota:{' '}
            {snapshot.buildingsCount.city} · Pelabuhan: {snapshot.buildingsCount.port}
          </div>
        )}

        <div className="flex gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-bold text-white cursor-pointer"
          >
            Main Lagi
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="px-4 py-2.5 rounded-lg border border-slate-600/60 hover:bg-slate-800/70 text-sm font-medium text-slate-300 cursor-pointer"
          >
            Lobi
          </button>
        </div>
      </div>
    </div>
  );
});
