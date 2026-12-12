import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { probeLocalRouterOnServer, scanLocalRoutersOnServer } from "@/services/ai/client";
import type {
  AccentTheme,
  CreateLocalRouterPayload,
  DetectedLocalRouter,
  LocalRouterProbeResult,
} from "@/types/settings";

export interface LocalRouterPresetOption {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  label: string;
  routerKind: string;
  description: string;
  endpoint: string;
  dashboardUrl?: string;
  defaultModel: string;
  guide: string;
}

export const LOCAL_ROUTER_PRESETS: LocalRouterPresetOption[] = [
  {
    id: "9router",
    badge: "Port 20128",
    title: "9Router",
    subtitle: "Multi-provider local router + fallback & combo alias",
    label: "9Router",
    routerKind: "9router",
    description: "Router AI lokal 9Router di port 20128 dengan multi-provider & fallback.",
    endpoint: "http://127.0.0.1:20128/v1",
    dashboardUrl: "http://127.0.0.1:20128/dashboard",
    defaultModel: "auto",
    guide:
      "Jalankan 9Router (`npx 9router` atau Docker port 20128). Salin API Key dari dashboard 9Router jika autentikasi diaktifkan, lalu klik Cek & Ambil Model.",
  },
  {
    id: "xrouter",
    badge: "Port 8800",
    title: "xRouter",
    subtitle: "Local LLM router OpenAI-compatible (port 8800 / 8080)",
    label: "xRouter",
    routerKind: "xrouter",
    description: "Router AI lokal xRouter OpenAI-compatible.",
    endpoint: "http://127.0.0.1:8800/v1",
    dashboardUrl: "http://127.0.0.1:8800",
    defaultModel: "router-tool-rl",
    guide:
      "Pastikan xRouter aktif di port 8800 (atau sesuaikan port jika kamu menjalankannya di 8080 / 30000), lalu klik Cek & Ambil Model.",
  },
  {
    id: "cliproxyapi",
    badge: "Port 8317",
    title: "CLIProxyAPI",
    subtitle: "Local OpenAI-compatible CLI proxy di port 8317",
    label: "CLIProxyAPI",
    routerKind: "cliproxyapi",
    description: "Proxy lokal CLIProxyAPI OpenAI-compatible di port 8317.",
    endpoint: "http://127.0.0.1:8317/v1",
    dashboardUrl: "http://127.0.0.1:8317",
    defaultModel: "claude-sonnet-4",
    guide:
      "Jalankan CLIProxyAPI di port 8317. Masukkan API key jika disetel di config.yaml, lalu klik Cek & Ambil Model.",
  },
  {
    id: "litellm",
    badge: "Port 4000",
    title: "LiteLLM Proxy",
    subtitle: "Gateway lokal LiteLLM untuk 100+ model AI",
    label: "LiteLLM Proxy",
    routerKind: "litellm",
    description: "Gateway lokal LiteLLM OpenAI-compatible di port 4000.",
    endpoint: "http://127.0.0.1:4000/v1",
    dashboardUrl: "http://127.0.0.1:4000/ui",
    defaultModel: "gpt-4o-mini",
    guide:
      "Jalankan `litellm --port 4000`. Jika menggunakan master/virtual key, masukkan di kolom API Key (Opsional).",
  },
  {
    id: "localrouter",
    badge: "Port 3625",
    title: "LocalRouter",
    subtitle: "Local AI gateway & proxy di port 3625",
    label: "LocalRouter",
    routerKind: "localrouter",
    description: "Local AI gateway & proxy di port 3625.",
    endpoint: "http://127.0.0.1:3625/v1",
    dashboardUrl: "http://127.0.0.1:3625",
    defaultModel: "auto",
    guide:
      "Jalankan LocalRouter di port 3625, lalu klik Cek & Ambil Model untuk mengambil daftar model.",
  },
  {
    id: "lmstudio",
    badge: "Port 1234",
    title: "LM Studio / Router Lain",
    subtitle: "LM Studio (1234), vLLM (8000), atau port lokal kustom",
    label: "LM Studio",
    routerKind: "lmstudio",
    description: "Server LLM / router lokal OpenAI-compatible.",
    endpoint: "http://127.0.0.1:1234/v1",
    defaultModel: "local-model",
    guide:
      "Masukkan alamat `http://127.0.0.1:<port>/v1` (atau IP LAN `http://192.168.x.x:<port>/v1`) dari router lokal kamu.",
  },
];

export function parseHeadersText(raw: string): Record<string, string> {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" && k.trim() && v.trim()) {
          out[k.trim()] = v.trim();
        }
      }
      return out;
    } catch {
      return {};
    }
  }
  const out: Record<string, string> = {};
  for (const line of trimmed.split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

interface AddLocalRouterModalProps {
  open: boolean;
  theme: AccentTheme;
  reduceMotion?: boolean;
  proxyBaseUrl: string;
  initialPreset?: LocalRouterPresetOption | null;
  initialDetected?: DetectedLocalRouter | null;
  onClose: () => void;
  onSubmit: (payload: CreateLocalRouterPayload, discoveredModels?: string[]) => Promise<void>;
}

export function AddLocalRouterModal({
  open,
  theme,
  reduceMotion = false,
  proxyBaseUrl,
  initialPreset,
  initialDetected,
  onClose,
  onSubmit,
}: AddLocalRouterModalProps) {
  const [label, setLabel] = useState("");
  const [routerKind, setRouterKind] = useState("custom");
  const [description, setDescription] = useState("");
  const [endpoint, setEndpoint] = useState("http://127.0.0.1:20128/v1");
  const [dashboardUrl, setDashboardUrl] = useState("");
  const [defaultModel, setDefaultModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [headersText, setHeadersText] = useState("");
  const [setActive, setSetActive] = useState(true);

  const [activeGuide, setActiveGuide] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<DetectedLocalRouter[] | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<LocalRouterProbeResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);

  // Jaga animasi buka & tutup tetap smooth sebelum elemen di-unmount
  useEffect(() => {
    if (open) {
      setRendered(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }
    setVisible(false);
    const timer = window.setTimeout(() => setRendered(false), reduceMotion ? 0 : 280);
    return () => window.clearTimeout(timer);
  }, [open, reduceMotion]);

  // Isi otomatis form jika modal dibuka dari preset atau hasil scan
  useEffect(() => {
    if (!open) return;
    setError(null);
    setProbeResult(null);
    setShowKey(false);
    setShowAdvanced(false);
    setHeadersText("");
    setApiKey("");
    setSetActive(true);

    if (initialDetected) {
      setLabel(initialDetected.label);
      setRouterKind(initialDetected.routerKind);
      setDescription(initialDetected.description);
      setEndpoint(initialDetected.endpoint);
      setDashboardUrl(initialDetected.dashboardUrl ?? "");
      setDefaultModel(initialDetected.suggestedModel || "auto");
      setActiveGuide(
        initialDetected.requiresAuth
          ? `${initialDetected.label} terdeteksi aktif di ${initialDetected.endpoint}, namun membutuhkan API Key dari dashboard router.`
          : `${initialDetected.label} terdeteksi aktif (${initialDetected.models.length} model ditemukan).`
      );
      if (initialDetected.models.length > 0) {
        setProbeResult({
          ok: true,
          reachable: true,
          requiresAuth: false,
          latencyMs: initialDetected.latencyMs,
          resolvedEndpoint: initialDetected.endpoint,
          models: initialDetected.models,
          message: `Terdeteksi ${initialDetected.models.length} model dari ${initialDetected.label}.`,
        });
      }
      return;
    }

    if (initialPreset) {
      setLabel(initialPreset.label);
      setRouterKind(initialPreset.routerKind);
      setDescription(initialPreset.description);
      setEndpoint(initialPreset.endpoint);
      setDashboardUrl(initialPreset.dashboardUrl ?? "");
      setDefaultModel(initialPreset.defaultModel);
      setActiveGuide(initialPreset.guide);
      return;
    }

    setLabel("");
    setRouterKind("custom");
    setDescription("");
    setEndpoint("http://127.0.0.1:20128/v1");
    setDashboardUrl("");
    setDefaultModel("");
    setActiveGuide(null);
  }, [open, initialPreset, initialDetected]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!rendered) return null;

  const applyPreset = (preset: LocalRouterPresetOption) => {
    setError(null);
    setProbeResult(null);
    setLabel(preset.label);
    setRouterKind(preset.routerKind);
    setDescription(preset.description);
    setEndpoint(preset.endpoint);
    setDashboardUrl(preset.dashboardUrl ?? "");
    setDefaultModel(preset.defaultModel);
    setActiveGuide(preset.guide);
  };

  const applyDetected = (router: DetectedLocalRouter) => {
    setError(null);
    setLabel(router.label);
    setRouterKind(router.routerKind);
    setDescription(router.description);
    setEndpoint(router.endpoint);
    setDashboardUrl(router.dashboardUrl ?? "");
    setDefaultModel(router.suggestedModel || "auto");
    setActiveGuide(
      router.requiresAuth
        ? `${router.label} aktif di ${router.endpoint}, tapi membutuhkan API key. Tempel API key lalu klik Cek & Ambil Model.`
        : `${router.label} aktif di ${router.endpoint} (${router.models.length} model siap dipakai).`
    );
    if (router.models.length > 0) {
      setProbeResult({
        ok: true,
        reachable: true,
        requiresAuth: false,
        latencyMs: router.latencyMs,
        resolvedEndpoint: router.endpoint,
        models: router.models,
        message: `Terdeteksi ${router.models.length} model aktif.`,
      });
    } else {
      setProbeResult(null);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    setError(null);
    try {
      const data = await scanLocalRoutersOnServer(proxyBaseUrl);
      setScanResults(data.routers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memindai port router lokal.");
    } finally {
      setScanning(false);
    }
  };

  const handleProbe = async () => {
    if (!endpoint.trim()) {
      setError("Masukkan URL endpoint router lokal terlebih dahulu.");
      return;
    }
    setProbing(true);
    setError(null);
    setProbeResult(null);
    try {
      const customHeaders = parseHeadersText(headersText);
      const res = await probeLocalRouterOnServer(
        {
          endpoint: endpoint.trim(),
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          ...(Object.keys(customHeaders).length > 0 ? { customHeaders } : {}),
        },
        proxyBaseUrl
      );
      setProbeResult(res);
      if (res.resolvedEndpoint && res.resolvedEndpoint !== endpoint.trim()) {
        setEndpoint(res.resolvedEndpoint);
      }
      if (res.ok && res.models.length > 0 && (!defaultModel.trim() || defaultModel === "auto" || defaultModel === "default")) {
        setDefaultModel(res.models[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memeriksa endpoint router lokal.");
    } finally {
      setProbing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!label.trim()) {
      setError("Nama router lokal wajib diisi (mis. 9Router atau xRouter).");
      return;
    }
    if (!endpoint.trim() || !/^https?:\/\//i.test(endpoint.trim())) {
      setError("Endpoint API harus diawali http:// atau https://.");
      return;
    }

    setSubmitting(true);
    try {
      const customHeaders = parseHeadersText(headersText);
      await onSubmit(
        {
          label: label.trim(),
          routerKind,
          description: description.trim() || undefined,
          endpoint: endpoint.trim(),
          dashboardUrl: dashboardUrl.trim() || undefined,
          defaultModel: defaultModel.trim() || probeResult?.models?.[0] || "auto",
          apiKey: apiKey.trim() || undefined,
          customHeaders: Object.keys(customHeaders).length > 0 ? customHeaders : undefined,
          setActive,
        },
        probeResult?.models && probeResult.models.length > 0 ? probeResult.models : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan router lokal.");
    } finally {
      setSubmitting(false);
    }
  };

  const reachableScanned = scanResults?.filter((r) => r.reachable) ?? [];

  // Portal ke document.body agar backdrop menutupi seluruh layar (tidak terjebak di dalam panel Settings)
  return createPortal(
    <div
      data-theme={theme}
      data-reduce-motion={reduceMotion ? "true" : "false"}
      role="dialog"
      aria-modal="true"
      aria-label="Sambungkan Router AI Lokal"
      onClick={onClose}
      className={`nx-workspace nx-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 font-sans text-white antialiased ${
        visible ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`nx-panel nx-modal-box flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border shadow-2xl ${
          visible ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-[0.96] opacity-0"
        }`}
      >
        {/* Header pop-up */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">
              Sambungkan Router AI Lokal
            </h2>
            <p className="mt-0.5 text-xs text-white/55">
              Hubungkan Nexus ke router AI yang berjalan di lokal/LAN (9Router, xRouter, CLIProxyAPI, LiteLLM, LM Studio, dll.).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu router lokal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Isi pop-up scrollable */}
        <div className="nx-scroll flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Auto-Scan Port Router Lokal */}
          <div className="nx-card rounded-2xl border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <p className="text-xs font-medium text-white">Deteksi Otomatis di Mesin Lokal</p>
                <p className="mt-0.5 text-[11px] text-white/55">
                  Pindai port umum (20128, 8800, 8080, 8317, 3625, 4000, 1234, 8000) di{" "}
                  <code className="text-violet-200">127.0.0.1</code>.
                </p>
              </div>
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleScan()}
                className="shrink-0 rounded-full border border-violet-300/35 bg-violet-500/20 px-3.5 py-1.5 text-[11px] font-medium text-violet-100 transition hover:bg-violet-500/25 disabled:opacity-40"
              >
                {scanning ? "Memindai..." : "Scan Port Lokal"}
              </button>
            </div>

            {scanResults !== null && (
              <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                {reachableScanned.length === 0 ? (
                  <p className="text-[11px] text-white/55">
                    Belum ada router aktif terdeteksi di port standar. Kamu tetap bisa memilih preset di bawah atau mengisi port kustom secara manual.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {reachableScanned.map((r) => (
                      <button
                        key={r.presetId}
                        type="button"
                        onClick={() => applyDetected(r)}
                        className="nx-card rounded-xl border p-2.5 text-left transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-medium text-white">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            {r.label}
                          </span>
                          <span className="text-[10px] font-medium text-emerald-200">
                            {r.requiresAuth
                              ? "Butuh Key"
                              : `${r.models.length} model · ${r.latencyMs}ms`}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-white/55">
                          {r.endpoint}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Preset Cepat */}
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-white/65">Pilih Preset Router Lokal:</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {LOCAL_ROUTER_PRESETS.map((preset) => {
                const isPicked =
                  routerKind === preset.routerKind && endpoint.trim() === preset.endpoint;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`rounded-2xl border p-2.5 text-left transition ${
                      isPicked ? "nx-card-active" : "nx-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-medium text-white">
                        {preset.title}
                      </span>
                      <span className="shrink-0 rounded-full border border-violet-300/25 bg-violet-500/15 px-1.5 py-0.5 text-[9px] text-violet-200">
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/55">
                      {preset.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {activeGuide && (
            <div className="rounded-2xl border border-violet-300/25 bg-violet-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-violet-100">
              {activeGuide}
            </div>
          )}

          {/* Form Konfigurasi */}
          <form
            id="add-local-router-form"
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-white/75">Nama Router Lokal *</span>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Mis. 9Router, xRouter, LiteLLM"
                  className="nx-input-box w-full rounded-xl border px-3 py-2 text-xs placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-white/75">URL Dashboard Lokal (Opsional)</span>
                <input
                  type="url"
                  value={dashboardUrl}
                  onChange={(e) => setDashboardUrl(e.target.value)}
                  placeholder="http://127.0.0.1:20128/dashboard"
                  className="nx-input-box w-full rounded-xl border px-3 py-2 text-xs placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                />
              </label>
            </div>

            {/* Endpoint + tombol Cek & Ambil Model */}
            <div className="space-y-1">
              <span className="text-xs text-white/75">Endpoint API (OpenAI-Compatible) *</span>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  placeholder="http://127.0.0.1:20128/v1"
                  className="nx-input-box flex-1 rounded-xl border px-3 py-2 font-mono text-xs placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={probing || !endpoint.trim()}
                  onClick={() => void handleProbe()}
                  className="shrink-0 rounded-xl border border-violet-300/35 bg-violet-500/20 px-3.5 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25 disabled:opacity-40"
                >
                  {probing ? "Mengecek..." : "Cek & Ambil Model"}
                </button>
              </div>
            </div>

            {/* API Key Opsional */}
            <div className="space-y-1">
              <span className="text-xs text-white/75">
                API Key / Bearer Token{" "}
                <span className="text-white/45">(Opsional — kosongkan jika router tidak pakai key)</span>
              </span>
              <div className="flex gap-2">
                <input
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Tempel API key dari dashboard 9Router / xRouter / LiteLLM (opsional)..."
                  className="nx-input-box flex-1 rounded-xl border px-3 py-2 text-xs placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  {showKey ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Hasil Probe + Pilih Model */}
            {probeResult && (
              <div
                className={`space-y-2.5 rounded-2xl border p-3.5 text-xs ${
                  probeResult.ok
                    ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                    : "border-rose-400/35 bg-rose-500/10 text-rose-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {probeResult.ok ? "✓ Router Lokal Terhubung" : "✕ Gagal Terhubung"}
                  </span>
                  {probeResult.latencyMs > 0 && (
                    <span className="text-[11px] opacity-75">{probeResult.latencyMs} ms</span>
                  )}
                </div>
                <p className="text-[11px] opacity-90">{probeResult.message}</p>

                {probeResult.models.length > 0 && (
                  <div className="space-y-1.5 border-t border-white/10 pt-2">
                    <p className="text-[11px] text-white/75">
                      Pilih Model Default ({probeResult.models.length} model tersedia):
                    </p>
                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                      {probeResult.models.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDefaultModel(m)}
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                            defaultModel === m
                              ? "border-violet-300/50 bg-violet-500/25 font-medium text-white"
                              : "border-white/15 bg-black/25 text-white/80 hover:border-violet-300/40"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-white/75">Model Default</span>
                <input
                  type="text"
                  value={defaultModel}
                  onChange={(e) => setDefaultModel(e.target.value)}
                  placeholder="Mis. auto, kr/claude-sonnet-4, gpt-4o"
                  className="nx-input-box w-full rounded-xl border px-3 py-2 text-xs placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-white/75">Catatan / Deskripsi (Opsional)</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mis. Router lokal utama untuk coding..."
                  className="nx-input-box w-full rounded-xl border px-3 py-2 text-xs placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                />
              </label>
            </div>

            {/* Opsi Lanjutan: Custom Headers */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="text-[11px] text-violet-300 hover:underline"
              >
                {showAdvanced ? "− Sembunyikan Custom Headers" : "+ Opsi Lanjutan (Custom Headers)"}
              </button>
              {showAdvanced && (
                <div className="mt-2 space-y-1">
                  <span className="text-[11px] text-white/60">
                    Custom Headers (1 per baris `Nama: Nilai` atau JSON)
                  </span>
                  <textarea
                    rows={2}
                    value={headersText}
                    onChange={(e) => setHeadersText(e.target.value)}
                    placeholder={"X-Router-Tier: fast\nX-Custom-Client: nexus"}
                    className="nx-input-box w-full rounded-xl border p-2.5 font-mono text-[11px] placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {error && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}
          </form>
        </div>

        {/* Footer aksi pop-up */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
            <input
              type="checkbox"
              checked={setActive}
              onChange={(e) => setSetActive(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-violet-500"
            />
            <span>Langsung jadikan provider aktif</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-white/15 px-4 py-2 text-xs text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              Batal
            </button>
            <button
              type="submit"
              form="add-local-router-form"
              disabled={submitting}
              className="nx-keep-white nx-btn-primary rounded-full px-5 py-2 text-xs font-medium text-white transition hover:brightness-110 disabled:opacity-40"
            >
              {submitting ? "Menyimpan..." : "Simpan Router Lokal"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
