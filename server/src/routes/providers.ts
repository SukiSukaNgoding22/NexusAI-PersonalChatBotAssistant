import { Router } from "express";
import { testProviderConnection } from "../providers/index.js";
import {
  LOCAL_ROUTER_PRESETS,
  probeLocalRouterEndpoint,
  scanLocalRouters,
} from "../providers/localRouters.js";
import {
  createLocalRouter,
  deleteLocalRouter,
  deleteSavedProviderKey,
  isLocalRouterIdFormat,
  isProviderId,
  listLocalRouterEndpoints,
  listPublicProviders,
  saveProviderConfig,
  setActiveProviderId,
} from "../providers/store.js";
import type { CreateLocalRouterInput, SaveProviderPatchInput } from "../providers/types.js";

export const providersRouter = Router();

// Ambil daftar semua provider (router lokal + built-in) tanpa pernah kirim API key asli ke browser
providersRouter.get("/", (_req, res) => {
  res.json(listPublicProviders());
});

// Ubah provider aktif
providersRouter.post("/active", (req, res) => {
  const { provider } = req.body as { provider?: unknown };
  if (!isProviderId(provider)) {
    res.status(400).json({ error: "Provider ID tidak valid." });
    return;
  }
  setActiveProviderId(provider);
  res.json(listPublicProviders());
});

// Daftar preset router lokal bawaan
providersRouter.get("/local-routers/presets", (_req, res) => {
  res.json({ presets: LOCAL_ROUTER_PRESETS });
});

// Auto-scan port router lokal yang sedang berjalan di 127.0.0.1 (9Router, xRouter, CLIProxyAPI, LiteLLM, LM Studio, dll.)
providersRouter.get("/local-routers/scan", async (_req, res, next) => {
  try {
    const routers = await scanLocalRouters(listLocalRouterEndpoints());
    res.json({ routers });
  } catch (err) {
    next(err);
  }
});

// Probe endpoint router lokal sebelum disimpan (cek koneksi + deteksi daftar model)
providersRouter.post("/local-routers/probe", async (req, res) => {
  try {
    const body = req.body as {
      endpoint?: unknown;
      apiKey?: string;
      customHeaders?: Record<string, string>;
    };
    if (typeof body.endpoint !== "string" || !body.endpoint.trim()) {
      res.status(400).json({ error: "URL endpoint router lokal wajib diisi." });
      return;
    }
    const result = await probeLocalRouterEndpoint(body.endpoint, {
      apiKey: body.apiKey,
      customHeaders: body.customHeaders,
      timeoutMs: 6_000,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Gagal memeriksa endpoint router lokal.",
    });
  }
});

// Tambah router lokal baru (dinamis, ID berawalan router:)
providersRouter.post("/local-routers", (req, res) => {
  try {
    const body = req.body as Partial<CreateLocalRouterInput>;
    const provider = createLocalRouter({
      id: body.id,
      label: body.label ?? "",
      routerKind: body.routerKind,
      description: body.description,
      endpoint: body.endpoint ?? "",
      dashboardUrl: body.dashboardUrl,
      defaultModel: body.defaultModel,
      apiKey: body.apiKey,
      customHeaders: body.customHeaders,
      setActive: body.setActive,
    });
    res.status(201).json({ provider, ...listPublicProviders() });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Gagal menambahkan router lokal.",
    });
  }
});

// Simpan konfigurasi & API key provider
providersRouter.put("/:id", (req, res) => {
  const { id } = req.params;
  if (!isProviderId(id)) {
    res.status(400).json({ error: "Provider ID tidak valid." });
    return;
  }

  const body = req.body as SaveProviderPatchInput;
  const provider = saveProviderConfig(id, body);
  res.json({ provider, ...listPublicProviders() });
});

// Hapus router lokal dinamis (hanya ID berawalan router:)
providersRouter.delete("/:id", (req, res) => {
  const { id } = req.params;
  if (!isLocalRouterIdFormat(id)) {
    res.status(400).json({ error: "Hanya router lokal kustom (router:*) yang dapat dihapus." });
    return;
  }
  const removed = deleteLocalRouter(id);
  if (!removed) {
    res.status(404).json({ error: "Router lokal tidak ditemukan." });
    return;
  }
  res.json({ deleted: id, ...listPublicProviders() });
});

// Hapus API key / custom headers tersimpan untuk suatu provider
providersRouter.delete("/:id/key", (req, res) => {
  const { id } = req.params;
  if (!isProviderId(id)) {
    res.status(400).json({ error: "Provider ID tidak valid." });
    return;
  }

  const provider = deleteSavedProviderKey(id);
  res.json({ provider, ...listPublicProviders() });
});

// Test koneksi nyata ke upstream provider / router lokal
providersRouter.post("/:id/test", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isProviderId(id)) {
      res.status(400).json({ error: "Provider ID tidak valid." });
      return;
    }

    const body = req.body as {
      apiKey?: string;
      endpoint?: string;
      customHeaders?: Record<string, string>;
    };
    const result = await testProviderConnection(id, {
      apiKey: body.apiKey,
      endpoint: body.endpoint,
      customHeaders: body.customHeaders,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});
