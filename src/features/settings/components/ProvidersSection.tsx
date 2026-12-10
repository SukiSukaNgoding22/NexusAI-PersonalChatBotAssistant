import { useCallback, useEffect, useState } from "react";
import {
  deleteProviderKeyOnServer,
  fetchProvidersFromServer,
  saveProviderOnServer,
  setActiveProviderOnServer,
  testProviderOnServer,
} from "@/services/ai/client";
import type {
  AssistantSettings,
  ProviderConfig,
  ProviderId,
  ProviderTestResult,
} from "@/types/settings";

interface ProvidersSectionProps {
  settings: AssistantSettings;
  onUpdateSettings: (patch: Partial<AssistantSettings>) => void;
  onSyncServerProviders: (activeProvider: ProviderId, providers: ProviderConfig[]) => void;
  onAddCustomModel: (modelId: string) => void;
  onSetDiscoveredModels: (providerId: ProviderId, models: string[]) => void;
}

const CUSTOM_PRESETS = [
  { label: "DeepSeek", endpoint: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { label: "Mistral", endpoint: "https://api.mistral.ai/v1", model: "mistral-large-latest" },
  { label: "Together AI", endpoint: "https://api.together.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct-Turbo" },
  { label: "LM Studio", endpoint: "http://localhost:1234/v1", model: "local-model" },
];

export function ProvidersSection({
  settings,
  onUpdateSettings,
  onSyncServerProviders,
  onAddCustomModel,
  onSetDiscoveredModels,
}: ProvidersSectionProps) {
  const [selectedId, setSelectedId] = useState<ProviderId>(settings.activeProvider);
  const [proxyStatus, setProxyStatus] = useState<"checking" | "online" | "offline">("checking");
  const [proxyError, setProxyError] = useState<string | null>(null);

  const selected = settings.providers[selectedId];

  const [endpointInput, setEndpointInput] = useState(selected.endpoint);
  const [defaultModelInput, setDefaultModelInput] = useState(selected.defaultModel);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [testResult, setTestResult] = useState<ProviderTestResult | null>(null);

  // Sync form fields ketika ganti provider terpilih
  useEffect(() => {
    const current = settings.providers[selectedId];
    setEndpointInput(current.endpoint);
    setDefaultModelInput(current.defaultModel);
    setApiKeyInput("");
    setShowKey(false);
    setFeedback(null);
    setTestResult(null);
  }, [selectedId, settings.providers]);

  const loadFromServer = useCallback(async () => {
    setProxyStatus("checking");
    setProxyError(null);
    try {
      const data = await fetchProvidersFromServer(settings.proxyBaseUrl);
      onSyncServerProviders(data.activeProvider, data.providers);
      setProxyStatus("online");
    } catch (err) {
      setProxyStatus("offline");
      setProxyError(
        err instanceof Error
          ? err.message
          : "Proxy server tidak merespons. Jalankan: npm.cmd run dev:server"
      );
    }
  }, [onSyncServerProviders, settings.proxyBaseUrl]);

  useEffect(() => {
    void loadFromServer();
  }, [loadFromServer]);

  const handleQuickActivate = async (id: ProviderId) => {
    setSelectedId(id);
    setFeedback(null);
    try {
      const data = await setActiveProviderOnServer(id, settings.proxyBaseUrl);
      onSyncServerProviders(data.activeProvider, data.providers);
      const target = data.providers.find((p) => p.id === id);
      if (target?.defaultModel) {
        onUpdateSettings({ activeProvider: id, model: target.defaultModel });
      } else {
        onUpdateSettings({ activeProvider: id });
      }
      setFeedback({ type: "ok", text: `Provider aktif diganti ke ${target?.label ?? id}.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mengganti provider aktif.",
      });
    }
  };

  const handleSave = async (activate: boolean) => {
    setSaving(true);
    setFeedback(null);
    try {
      const data = await saveProviderOnServer(
        selectedId,
        {
          endpoint: endpointInput.trim(),
          defaultModel: defaultModelInput.trim(),
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          setActive: activate,
          enabled: true,
        },
        settings.proxyBaseUrl
      );
      onSyncServerProviders(data.activeProvider, data.providers);
      if (activate) {
        onUpdateSettings({
          activeProvider: selectedId,
          model: defaultModelInput.trim() || data.provider.defaultModel,
        });
      }
      setApiKeyInput("");
      setFeedback({
        type: "ok",
        text: activate
          ? `${data.provider.label} disimpan aman di server dan langsung diaktifkan.`
          : `Konfigurasi ${data.provider.label} berhasil disimpan di server.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan konfigurasi provider.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteKey = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const data = await deleteProviderKeyOnServer(selectedId, settings.proxyBaseUrl);
      onSyncServerProviders(data.activeProvider, data.providers);
      setTestResult(null);
      setFeedback({ type: "ok", text: `API key tersimpan untuk ${selected.label} telah dihapus.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus API key.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setFeedback(null);
    try {
      const res = await testProviderOnServer(
        selectedId,
        {
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          ...(endpointInput.trim() ? { endpoint: endpointInput.trim() } : {}),
        },
        settings.proxyBaseUrl
      );
      setTestResult(res);
      if (res.ok && res.models && res.models.length > 0) {
        onSetDiscoveredModels(selectedId, res.models);
      }
    } catch (err) {
      setTestResult({
        ok: false,
        provider: selectedId,
        latencyMs: 0,
        message: err instanceof Error ? err.message : "Gagal mengetes koneksi provider.",
      });
    } finally {
      setTesting(false);
    }
  };

  const providerList = Object.values(settings.providers);

  return (
    <div className="max-w-3xl space-y-6">
      {/* Status Proxy Backend */}
      <div className="rounded-2xl border border-violet-300/15 bg-[#181326]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-medium text-white">Backend Proxy Server</h3>
              {proxyStatus === "online" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-500/15 px-2.5 py-0.5 text-[11px] text-violet-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]" />
                  Online
                </span>
              )}
              {proxyStatus === "offline" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-0.5 text-[11px] text-rose-200">
                  Offline
                </span>
              )}
              {proxyStatus === "checking" && (
                <span className="text-[11px] text-white/45">Mengecek...</span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-white/50">
              API key yang kamu simpan dikelola aman oleh backend proxy lokal (<code className="text-violet-300">server/.nexus-providers.json</code>).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadFromServer()}
            className="rounded-full border border-violet-300/35 bg-violet-500/20 px-4 py-1.5 text-xs font-medium text-violet-100 transition hover:bg-violet-500/30"
          >
            Refresh Status
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={settings.proxyBaseUrl}
            onChange={(e) => onUpdateSettings({ proxyBaseUrl: e.target.value })}
            placeholder="/api"
            className="flex-1 rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
          />
          <span className="text-[11px] text-white/45">
            Aktif sekarang: <strong className="text-violet-200">{settings.providers[settings.activeProvider]?.label}</strong>
          </span>
        </div>

        {proxyError && (
          <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {proxyError} — jalankan <code className="text-white">npm.cmd run dev:server</code> agar penyimpanan API key dan koneksi provider berjalan.
          </p>
        )}
      </div>

      {/* Daftar Provider */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-white/75">Pilih AI Provider</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {providerList.map((p) => {
            const isActive = settings.activeProvider === p.id;
            const isEditing = selectedId === p.id;
            const isReady = !p.requiresKey || p.hasApiKey;

            return (
              <div
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setSelectedId(p.id);
                }}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  isEditing
                    ? "border-violet-300/50 bg-[#221936]/95 shadow-[0_0_24px_-12px_rgba(167,139,250,0.75)]"
                    : "border-white/[0.06] bg-[#181326]/70 hover:border-violet-300/25 hover:bg-[#1e1730]/85"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-white">{p.label}</p>
                      {isReady && (
                        <span
                          title={p.hasApiKey ? `Key tersimpan (${p.maskedKey})` : "Siap digunakan"}
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                        />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-white/50">{p.description}</p>
                    <p className="mt-2 text-[11px] text-white/40">
                      {!p.requiresKey
                        ? "Tanpa API key"
                        : p.hasApiKey
                          ? `Key: ${p.maskedKey} (${p.keySource})`
                          : "API key belum disimpan"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleQuickActivate(p.id);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                      isActive
                        ? "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-[0_0_16px_-4px_rgba(167,139,250,0.8)]"
                        : "border border-white/10 bg-white/[0.04] text-white/65 hover:border-violet-300/30 hover:text-white"
                    }`}
                  >
                    {isActive ? "Aktif" : "Pakai"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Form Konfigurasi & Simpan API Key */}
      <div className="space-y-4 rounded-2xl border border-violet-200/[0.1] bg-[#181326]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-white">Sambungkan {selected.label}</h3>
            <p className="mt-0.5 text-xs text-white/45">
              Default model: <code className="text-violet-300">{selected.defaultModel}</code> · Env fallback:{" "}
              <code className="text-violet-300">{selected.envVar}</code>
            </p>
          </div>

          {selected.hasApiKey && selected.keySource === "saved" && (
            <button
              type="button"
              onClick={() => void handleDeleteKey()}
              disabled={saving}
              className="rounded-full border border-rose-400/30 bg-rose-500/10 px-3 py-1 text-[11px] text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-40"
            >
              Hapus Key ({selected.maskedKey})
            </button>
          )}
        </div>

        {/* Preset cepat khusus provider Custom OpenAI-compatible */}
        {selected.id === "custom" && (
          <div className="space-y-1.5">
            <p className="text-[11px] text-white/50">Preset Cepat Provider Lain:</p>
            <div className="flex flex-wrap gap-1.5">
              {CUSTOM_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setEndpointInput(preset.endpoint);
                    setDefaultModelInput(preset.model);
                  }}
                  className="rounded-full border border-violet-300/25 bg-violet-500/10 px-3 py-1 text-[11px] text-violet-200 transition hover:bg-violet-500/25"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs text-white/70">Endpoint Base URL</span>
            <input
              type="text"
              value={endpointInput}
              onChange={(e) => setEndpointInput(e.target.value)}
              className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-white/70">Model Default Provider</span>
            <input
              type="text"
              value={defaultModelInput}
              onChange={(e) => setDefaultModelInput(e.target.value)}
              className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
            />
          </label>
        </div>

        {selected.requiresKey && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/70">API Key {selected.label}</span>
              {selected.hasApiKey && (
                <span className="text-[11px] text-violet-300">
                  Sudah tersimpan ({selected.maskedKey}) — kosongkan jika tidak ingin mengganti
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type={showKey ? "text" : "password"}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                autoComplete="off"
                placeholder={
                  selected.hasApiKey
                    ? "Masukkan API key baru untuk mengganti..."
                    : `Tempel API key ${selected.label} di sini...`
                }
                className="flex-1 rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-xs text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {showKey ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}

        {/* Tombol Aksi */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={saving || proxyStatus === "offline"}
            onClick={() => void handleSave(true)}
            className="rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 px-5 py-2 text-xs font-medium text-white shadow-[0_0_24px_-4px_rgba(167,139,250,0.85)] transition hover:brightness-110 disabled:opacity-40"
          >
            {saving ? "Menyimpan..." : "Simpan & Aktifkan"}
          </button>

          <button
            type="button"
            disabled={saving || proxyStatus === "offline"}
            onClick={() => void handleSave(false)}
            className="rounded-full border border-violet-300/25 bg-violet-500/15 px-4 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25 disabled:opacity-40"
          >
            Simpan Saja
          </button>

          <button
            type="button"
            disabled={testing || proxyStatus === "offline"}
            onClick={() => void handleTest()}
            className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            {testing ? "Mengetes..." : "Test Koneksi"}
          </button>
        </div>

        {/* Feedback Simpan */}
        {feedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              feedback.type === "ok"
                ? "border-violet-300/30 bg-violet-500/15 text-violet-100"
                : "border-rose-400/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Hasil Live Test Koneksi + Model Terdeteksi */}
        {testResult && (
          <div
            className={`space-y-3 rounded-xl border p-4 text-xs ${
              testResult.ok
                ? "border-violet-300/35 bg-violet-500/10 text-violet-100"
                : "border-rose-400/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">
                {testResult.ok ? "✓ Koneksi Berhasil" : "✕ Koneksi Gagal"}
              </span>
              {testResult.latencyMs > 0 && (
                <span className="text-[11px] opacity-75">{testResult.latencyMs} ms</span>
              )}
            </div>
            <p className="opacity-90">{testResult.message}</p>

            {testResult.ok && testResult.models && testResult.models.length > 0 && (
              <div className="space-y-2 border-t border-white/10 pt-3">
                <p className="text-[11px] text-white/60">
                  Model live terdeteksi (klik untuk pakai langsung):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {testResult.models.slice(0, 12).map((modelId) => (
                    <button
                      key={modelId}
                      type="button"
                      onClick={() => {
                        setDefaultModelInput(modelId);
                        onAddCustomModel(modelId);
                        onUpdateSettings({ model: modelId });
                        setFeedback({ type: "ok", text: `Model aktif dipilih: ${modelId}` });
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                        settings.model === modelId
                          ? "border-violet-300/60 bg-violet-500/35 text-white"
                          : "border-white/15 bg-black/30 text-violet-100/85 hover:border-violet-300/40"
                      }`}
                    >
                      {modelId}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
