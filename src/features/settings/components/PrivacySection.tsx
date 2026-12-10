import { useRef, useState, type ChangeEvent } from "react";
import type { ChatThread } from "@/types/chat";
import type { AssistantSettings } from "@/types/settings";

interface PrivacySectionProps {
  settings: AssistantSettings;
  threads: ChatThread[];
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  onImportHistory: (threads: ChatThread[]) => number;
  onClearHistory: () => void;
  onResetSettings: () => void;
}

export function PrivacySection({
  settings,
  threads,
  onUpdateSettings,
  onImportHistory,
  onClearHistory,
  onResetSettings,
}: PrivacySectionProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const totalMessages = threads.reduce((acc, t) => acc + t.messages.length, 0);

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: "Nexus AI",
      threads,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexus-chat-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as { threads?: ChatThread[] } | ChatThread[];
      const list = Array.isArray(parsed) ? parsed : (parsed.threads ?? []);
      const count = onImportHistory(list);
      setImportStatus(
        count > 0
          ? `Berhasil mengimpor ${count} percakapan ke IndexedDB.`
          : "File JSON tidak berisi percakapan valid."
      );
    } catch {
      setImportStatus("Gagal membaca file backup JSON.");
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Preferensi Privasi */}
      <div className="space-y-4 rounded-2xl border border-violet-200/[0.09] bg-[#181326]/80 p-5">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-white">Simpan Riwayat Chat Lokal</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Menyimpan seluruh percakapan di IndexedDB browser perangkat ini (kapasitas besar & cepat).
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.saveHistoryLocally}
            onChange={(e) => onUpdateSettings({ saveHistoryLocally: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
          <div>
            <p className="text-xs font-medium text-white">Gunakan Memori Personal</p>
            <p className="mt-0.5 text-[11px] text-white/45">
              Izinkan Nexus menyertakan preferensi tersimpan untuk jawaban yang lebih relevan.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.sendContextMemory}
            onChange={(e) => onUpdateSettings({ sendContextMemory: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
        </label>
      </div>

      {/* Ringkasan, Export & Import Data */}
      <div className="space-y-3 rounded-2xl border border-violet-300/15 bg-[#181326]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Backup & Restore Riwayat</p>
            <p className="mt-0.5 text-xs text-white/50">
              Saat ini tersimpan <strong className="text-violet-200">{threads.length}</strong> thread
              ({totalMessages} pesan) di IndexedDB browser ini.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImport(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              Import JSON
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="rounded-full border border-violet-300/35 bg-violet-500/20 px-4 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/30"
            >
              Export JSON
            </button>
          </div>
        </div>
        {importStatus && (
          <p className="text-xs text-violet-200">{importStatus}</p>
        )}
      </div>

      {/* Zona Pengelolaan Data */}
      <div className="space-y-3 rounded-2xl border border-rose-400/20 bg-rose-500/[0.05] p-5">
        <p className="text-xs font-medium text-rose-200">Pengelolaan Data</p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-white">Hapus Semua Riwayat Chat</p>
            <p className="text-[11px] text-white/45">Menghapus seluruh thread percakapan dari browser.</p>
          </div>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClear(false);
                }}
                className="rounded-full bg-rose-500/80 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-rose-500"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:text-white"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="rounded-full border border-rose-400/30 bg-rose-500/15 px-4 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25"
            >
              Hapus Riwayat
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
          <div>
            <p className="text-xs font-medium text-white">Reset Semua Pengaturan</p>
            <p className="text-[11px] text-white/45">
              Mengembalikan seluruh konfigurasi Settings ke nilai bawaan.
            </p>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSettings();
                  setConfirmReset(false);
                }}
                className="rounded-full bg-rose-500/80 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-rose-500"
              >
                Ya, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:text-white"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              Reset Default
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
