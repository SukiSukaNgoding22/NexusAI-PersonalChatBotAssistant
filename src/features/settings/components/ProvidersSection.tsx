import { useCallback, useEffect, useState } from "react";
import {
  createLocalRouterOnServer,
  deleteLocalRouterOnServer,
  deleteProviderKeyOnServer,
  fetchProvidersFromServer,
  saveProviderOnServer,
  scanLocalRoutersOnServer,
  setActiveProviderOnServer,
  testProviderOnServer,
} from "@/services/ai/client";
import type {
  AssistantSettings,
  CreateLocalRouterPayload,
  DetectedLocalRouter,
  ProviderConfig,
  ProviderId,
  ProviderTestResult,
} from "@/types/settings";
import {
  AddLocalRouterModal,
  LOCAL_ROUTER_PRESETS,
  parseHeadersText,
  type LocalRouterPresetOption,
} from "./AddLocalRouterModal";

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
];

function getRouterBadge(p: ProviderConfig): string {
  if (!p.isLocalRouter) return p.requiresKey ? "API Key" : "Lokal";
  switch (p.routerKind) {
    case "9router":
      return "9Router";
    case "xrouter":
      return "xRouter";
    case "cliproxyapi":
      return "CLIProxyAPI";
    case "litellm":
      return "LiteLLM";
    case "localrouter":
      return "LocalRouter";
    case "lmstudio":
      return "LM Studio";
    case "vllm":
      return "vLLM";
    default:
      return "Router Lokal";
  }
}

function getProviderStatusLine(p: ProviderConfig): string {
  if (p.isLocalRouter) {
    const keyNote = p.hasApiKey ? `Key: ${p.maskedKey}` : "Tanpa API key";
    return `${p.endpoint} · ${keyNote}`;
  }
  if (!p.requiresKey) return "Tanpa API key";
  if (p.hasApiKey) return `Key tersimpan: ${p.maskedKey} (${p.keySource})`;
  return "API key belum disimpan";
}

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

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [modalPreset, setModalPreset] = useState<LocalRouterPresetOption | null>(null);
  const [modalDetected, setModalDetected] = useState<DetectedLocalRouter | null>(null);

  const [scanningRouters, setScanningRouters] = useState(false);
  const [scannedRouters, setScannedRouters] = useState<DetectedLocalRouter[] | null>(null);
  const [quickConnectingId, setQuickConnectingId] = useState<string | null>(null);

  const selected: ProviderConfig =
    settings.providers[selectedId] ??
    settings.providers[settings.activeProvider] ??
    Object.values(settings.providers)[0];

  const [labelInput, setLabelInput] = useState(selected?.label ?? "");
  const [dashboardUrlInput, setDashboardUrlInput] = useState(selected?.dashboardUrl ?? "");
  const [endpointInput, setEndpointInput] = useState(selected?.endpoint ?? "");
  const [defaultModelInput, setDefaultModelInput] = useState(selected?.defaultModel ?? "");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [headersTextInput, setHeadersTextInput] = useState("");
  const [showAdvancedHeaders, setShowAdvancedHeaders] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [testResult, setTestResult] = useState<ProviderTestResult | null>(null);

  // Pastikan selectedId selalu valid ketika ada router lokal yang dihapus
  useEffect(() => {
    if (!settings.providers[selectedId]) {
      setSelectedId(settings.activeProvider);
    }
  }, [selectedId, settings.activeProvider, settings.providers]);

  // Sync form fields ketika ganti provider terpilih
  useEffect(() => {
    const current = settings.providers[selectedId];
    if (!current) return;
    setLabelInput(current.label);
    setDashboardUrlInput(current.dashboardUrl ?? "");
    setEndpointInput(current.endpoint);
    setDefaultModelInput(current.defaultModel);
    setApiKeyInput("");
    setHeadersTextInput("");
    setShowAdvancedHeaders(false);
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

  const openModalWithPreset = (preset?: LocalRouterPresetOption) => {
    setModalDetected(null);
    setModalPreset(preset ?? null);
    setAddModalOpen(true);
  };

  const openModalWithDetected = (detected: DetectedLocalRouter) => {
    setModalPreset(null);
    setModalDetected(detected);
    setAddModalOpen(true);
  };

  const handleScanLocalRouters = async () => {
    setScanningRouters(true);
    setFeedback(null);
    try {
      const data = await scanLocalRoutersOnServer(settings.proxyBaseUrl);
      setScannedRouters(data.routers);
      const activeCount = data.routers.filter((r) => r.reachable).length;
      if (activeCount === 0) {
        setFeedback({
          type: "error",
          text: "Tidak ditemukan router lokal aktif di port standar (20128, 8800, 8080, 8317, 3625, 4000, 1234, 8000). Pastikan 9Router/xRouter sudah berjalan atau tambahkan endpoint secara manual.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal memindai router lokal.",
      });
    } finally {
      setScanningRouters(false);
    }
  };

  const handleQuickConnectDetected = async (router: DetectedLocalRouter) => {
    if (router.alreadyAddedId) {
      await handleQuickActivate(router.alreadyAddedId);
      return;
    }
    if (router.requiresAuth) {
      openModalWithDetected(router);
      return;
    }
    setQuickConnectingId(router.presetId);
    setFeedback(null);
    try {
      const created = await handleCreateLocalRouter(
        {
          label: router.label,
          routerKind: router.routerKind,
          description: router.description,
          endpoint: router.endpoint,
          dashboardUrl: router.dashboardUrl,
          defaultModel: router.suggestedModel || "auto",
          setActive: true,
        },
        router.models
      );
      setScannedRouters((prev) =>
        prev
          ? prev.map((item) =>
              item.presetId === router.presetId
                ? { ...item, alreadyAddedId: created.id as `router:${string}` }
                : item
            )
          : prev
      );
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyambungkan router lokal.",
      });
    } finally {
      setQuickConnectingId(null);
    }
  };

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

  const handleCreateLocalRouter = async (
    payload: CreateLocalRouterPayload,
    discoveredModels?: string[]
  ) => {
    const data = await createLocalRouterOnServer(payload, settings.proxyBaseUrl);
    onSyncServerProviders(data.activeProvider, data.providers);
    setSelectedId(data.provider.id);
    if (discoveredModels && discoveredModels.length > 0) {
      onSetDiscoveredModels(data.provider.id, discoveredModels);
    }
    if (payload.setActive) {
      onUpdateSettings({
        activeProvider: data.provider.id,
        model: data.provider.defaultModel,
      });
    }
    setFeedback({
      type: "ok",
      text: `Router lokal "${data.provider.label}" berhasil disambungkan${payload.setActive ? " dan diaktifkan" : ""}.`,
    });
    return data.provider;
  };

  const handleDeleteLocalRouter = async () => {
    if (!selected.isLocalRouter) return;
    setSaving(true);
    setFeedback(null);
    try {
      const data = await deleteLocalRouterOnServer(selected.id, settings.proxyBaseUrl);
      onSyncServerProviders(data.activeProvider, data.providers);
      setSelectedId(data.activeProvider);
      setFeedback({ type: "ok", text: `Router lokal "${selected.label}" berhasil dihapus.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus router lokal.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (activate: boolean) => {
    setSaving(true);
    setFeedback(null);
    try {
      const parsedHeaders = parseHeadersText(headersTextInput);
      const data = await saveProviderOnServer(
        selected.id,
        {
          ...(selected.isLocalRouter && labelInput.trim() ? { label: labelInput.trim() } : {}),
          ...(selected.isLocalRouter ? { dashboardUrl: dashboardUrlInput.trim() } : {}),
          endpoint: endpointInput.trim(),
          defaultModel: defaultModelInput.trim(),
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          ...(Object.keys(parsedHeaders).length > 0 ? { customHeaders: parsedHeaders } : {}),
          setActive: activate,
          enabled: true,
        },
        settings.proxyBaseUrl
      );
      onSyncServerProviders(data.activeProvider, data.providers);
      if (activate) {
        onUpdateSettings({
          activeProvider: selected.id,
          model: defaultModelInput.trim() || data.provider.defaultModel,
        });
      }
      setApiKeyInput("");
      setHeadersTextInput("");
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
      const data = await deleteProviderKeyOnServer(selected.id, settings.proxyBaseUrl);
      onSyncServerProviders(data.activeProvider, data.providers);
      setTestResult(null);
      setFeedback({
        type: "ok",
        text: `API key tersimpan untuk ${selected.label} telah dihapus dari server.`,
      });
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
      const parsedHeaders = parseHeadersText(headersTextInput);
      const res = await testProviderOnServer(
        selected.id,
        {
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          ...(endpointInput.trim() ? { endpoint: endpointInput.trim() } : {}),
          ...(Object.keys(parsedHeaders).length > 0 ? { customHeaders: parsedHeaders } : {}),
        },
        settings.proxyBaseUrl
      );
      setTestResult(res);
      if (res.ok && res.models && res.models.length > 0) {
        onSetDiscoveredModels(selected.id, res.models);
      }
    } catch (err) {
      setTestResult({
        ok: false,
        provider: selected.id,
        latencyMs: 0,
        message: err instanceof Error ? err.message : "Gagal mengetes koneksi provider.",
      });
    } finally {
      setTesting(false);
    }
  };

  const providerList = Object.values(settings.providers);
  const localRouters = providerList.filter((p) => p.isLocalRouter);
  const standardProviders = providerList.filter((p) => !p.isLocalRouter);
  const discoveredForSelected = settings.discoveredModels?.[selected.id] ?? [];
  const reachableScanned = scannedRouters?.filter((r) => r.reachable) ?? [];

  const renderProviderCard = (p: ProviderConfig) => {
    const isActive = settings.activeProvider === p.id;
    const isEditing = selected.id === p.id;
    const isReady = p.isLocalRouter || p.hasApiKey || !p.requiresKey;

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
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-medium text-white">{p.label}</p>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] ${
                  p.isLocalRouter
                    ? "border-emerald-300/25 bg-emerald-500/15 text-emerald-200"
                    : "border-violet-300/20 bg-violet-500/15 text-violet-200"
                }`}
              >
                {getRouterBadge(p)}
              </span>
              {isReady && (
                <span
                  title={getProviderStatusLine(p)}
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                />
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-white/50">{p.description}</p>
            <p className="mt-2 truncate font-mono text-[10.5px] text-white/45">
              {getProviderStatusLine(p)}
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
  };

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
              Konfigurasi router lokal & API key dikelola aman di server lokal (<code className="text-violet-300">server/.nexus-providers.json</code>).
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
            Aktif sekarang:{" "}
            <strong className="text-violet-200">
              {settings.providers[settings.activeProvider]?.label ?? settings.activeProvider}
            </strong>
          </span>
        </div>

        {proxyError && (
          <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {proxyError} — jalankan <code className="text-white">npm.cmd run dev:server</code> agar koneksi ke router lokal & provider berjalan.
          </p>
        )}
      </div>

      {/* Bagian 1: Router AI Lokal (9Router, xRouter, CLIProxyAPI, LiteLLM, LM Studio, dll.) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-white/85">
              Router AI Lokal (9Router, xRouter, CLIProxyAPI, LiteLLM, dll.)
            </p>
            <p className="text-[11px] text-white/45">
              Sambungkan Nexus langsung ke AI router lokal OpenAI-compatible yang berjalan di perangkat atau LAN kamu.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={scanningRouters || proxyStatus === "offline"}
              onClick={() => void handleScanLocalRouters()}
              className="rounded-full border border-violet-300/30 bg-violet-500/15 px-3.5 py-1.5 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25 disabled:opacity-40"
            >
              {scanningRouters ? "Memindai..." : "Scan Router Lokal"}
            </button>
            <button
              type="button"
              disabled={proxyStatus === "offline"}
              onClick={() => openModalWithPreset()}
              className="rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(167,139,250,0.8)] transition hover:brightness-110 disabled:opacity-40"
            >
              + Tambah Router Lokal
            </button>
          </div>
        </div>

        {/* Panel hasil Auto-Scan jika ada router lokal aktif */}
        {reachableScanned.length > 0 && (
          <div className="nx-card space-y-2.5 rounded-2xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-emerald-200">
                Terdeteksi {reachableScanned.length} Router Lokal Aktif
              </p>
              <button
                type="button"
                onClick={() => setScannedRouters(null)}
                className="text-[11px] text-white/50 hover:text-white"
              >
                Tutup
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {reachableScanned.map((r) => (
                <div
                  key={r.presetId}
                  className="nx-panel flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">{r.label}</p>
                    <p className="truncate font-mono text-[10px] text-white/55">{r.endpoint}</p>
                    <p className="mt-0.5 text-[10px] text-emerald-300/90">
                      {r.requiresAuth
                        ? "Aktif · butuh API key"
                        : `${r.models.length} model · ${r.latencyMs} ms`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={quickConnectingId === r.presetId}
                    onClick={() => void handleQuickConnectDetected(r)}
                    className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    {quickConnectingId === r.presetId
                      ? "..."
                      : r.alreadyAddedId
                        ? "Aktifkan"
                        : r.requiresAuth
                          ? "Atur Key"
                          : "Sambungkan"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {localRouters.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {localRouters.map(renderProviderCard)}
          </div>
        ) : (
          <div className="nx-card rounded-2xl border border-dashed p-4">
            <p className="text-xs text-white/70">
              Belum ada router lokal yang terhubung. Pilih preset cepat untuk menyambungkan:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {LOCAL_ROUTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={proxyStatus === "offline"}
                  onClick={() => openModalWithPreset(preset)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-100 transition hover:border-violet-300/50 hover:bg-violet-500/25 disabled:opacity-40"
                >
                  <span>+ {preset.title}</span>
                  <span className="text-[10px] text-violet-300/70">{preset.badge}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bagian 2: Provider Cloud & Standar */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-white/75">Provider Cloud & Standar</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {standardProviders.map(renderProviderCard)}
        </div>
      </div>

      {/* Form Konfigurasi Provider Terpilih */}
      <div className="space-y-4 rounded-2xl border border-violet-200/[0.1] bg-[#181326]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium text-white">Konfigurasi {selected.label}</h3>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] ${
                  selected.isLocalRouter
                    ? "border-emerald-300/25 bg-emerald-500/15 text-emerald-200"
                    : "border-violet-300/25 bg-violet-500/15 text-violet-200"
                }`}
              >
                {getRouterBadge(selected)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/45">
              Default model: <code className="text-violet-300">{selected.defaultModel}</code>
              {!selected.isLocalRouter && (
                <>
                  {" "}
                  · Env fallback: <code className="text-violet-300">{selected.envVar}</code>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selected.isLocalRouter && selected.dashboardUrl && (
              <a
                href={selected.dashboardUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-violet-300/30 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-100 transition hover:bg-violet-500/25"
              >
                Buka Dashboard ↗
              </a>
            )}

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

            {selected.isLocalRouter && (
              <button
                type="button"
                onClick={() => void handleDeleteLocalRouter()}
                disabled={saving}
                className="rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1 text-[11px] text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-40"
              >
                Hapus Router
              </button>
            )}
          </div>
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

        {/* Nama & URL Dashboard untuk router lokal */}
        {selected.isLocalRouter && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs text-white/70">Nama Router Lokal</span>
              <input
                type="text"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white focus:border-violet-400/60 focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-white/70">URL Dashboard Lokal (Opsional)</span>
              <input
                type="url"
                value={dashboardUrlInput}
                onChange={(e) => setDashboardUrlInput(e.target.value)}
                placeholder="http://127.0.0.1:20128/dashboard"
                className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
              />
            </label>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs text-white/70">Endpoint Base URL</span>
            <input
              type="text"
              value={endpointInput}
              onChange={(e) => setEndpointInput(e.target.value)}
              className="w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 px-3.5 py-2 font-mono text-xs text-white focus:border-violet-400/60 focus:outline-none"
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

        {/* Pilihan cepat model yang pernah terdeteksi untuk router lokal */}
        {selected.isLocalRouter && discoveredForSelected.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] text-white/55">
              Model terdeteksi di {selected.label} (klik untuk jadikan Model Default):
            </p>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
              {discoveredForSelected.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setDefaultModelInput(m);
                    onUpdateSettings({ model: m });
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                    defaultModelInput === m
                      ? "border-violet-300/55 bg-violet-500/30 text-white"
                      : "border-white/10 bg-white/[0.04] text-white/75 hover:border-violet-300/35 hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input API Key — wajib untuk provider cloud, opsional untuk router lokal */}
        {(selected.requiresKey || selected.isLocalRouter) && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-white/70">
                {selected.isLocalRouter
                  ? `API Key / Bearer Token ${selected.label} (Opsional)`
                  : `API Key ${selected.label}`}
              </span>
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
                    ? "Masukkan key baru untuk mengganti..."
                    : selected.isLocalRouter
                      ? "Opsional: tempel API key jika router lokal memakai autentikasi..."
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

        {/* Custom Headers opsional untuk router lokal */}
        {selected.isLocalRouter && (
          <div>
            <button
              type="button"
              onClick={() => setShowAdvancedHeaders((v) => !v)}
              className="text-[11px] text-violet-300/80 hover:text-violet-200 hover:underline"
            >
              {showAdvancedHeaders
                ? "− Sembunyikan Custom Headers"
                : `+ Custom Headers Tambahan${
                    selected.hasCustomHeaders && selected.customHeaderNames?.length
                      ? ` (Aktif: ${selected.customHeaderNames.join(", ")})`
                      : ""
                  }`}
            </button>
            {showAdvancedHeaders && (
              <textarea
                rows={2}
                value={headersTextInput}
                onChange={(e) => setHeadersTextInput(e.target.value)}
                placeholder={"X-Router-Provider: openai\nX-Custom-Client: nexus"}
                className="mt-2 w-full rounded-xl border border-violet-200/[0.1] bg-[#100d1a]/90 p-2.5 font-mono text-[11px] text-white placeholder:text-white/30 focus:border-violet-400/60 focus:outline-none"
              />
            )}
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
            {testing
              ? "Mengetes..."
              : selected.isLocalRouter
                ? "Test & Deteksi Model"
                : "Test Koneksi"}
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
            <p className="text-[11px] opacity-90">{testResult.message}</p>

            {testResult.ok && testResult.models && testResult.models.length > 0 && (
              <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                <p className="text-[11px] text-white/70">
                  Model yang terdeteksi (klik untuk pakai sekarang):
                </p>
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                  {testResult.models.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setDefaultModelInput(m);
                        onAddCustomModel(m);
                        onUpdateSettings({ model: m, activeProvider: selected.id });
                      }}
                      className="rounded-full border border-violet-300/30 bg-violet-500/15 px-2.5 py-1 text-[11px] text-violet-100 transition hover:bg-violet-500/30"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <AddLocalRouterModal
        open={addModalOpen}
        theme={settings.accentTheme}
        reduceMotion={settings.reduceMotion}
        proxyBaseUrl={settings.proxyBaseUrl}
        initialPreset={modalPreset}
        initialDetected={modalDetected}
        onClose={() => setAddModalOpen(false)}
        onSubmit={async (payload, models) => {
          await handleCreateLocalRouter(payload, models);
        }}
      />
    </div>
  );
}
