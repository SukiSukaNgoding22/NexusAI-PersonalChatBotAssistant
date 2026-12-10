import { Router } from "express";
import { testProviderConnection } from "../providers/index.js";
import {
  deleteSavedProviderKey,
  isProviderId,
  listPublicProviders,
  saveProviderConfig,
  setActiveProviderId,
} from "../providers/store.js";

export const providersRouter = Router();

// Ambil daftar semua provider + status API key (masked, tidak pernah kirim key asli ke browser)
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

// Simpan konfigurasi & API key provider
providersRouter.put("/:id", (req, res) => {
  const { id } = req.params;
  if (!isProviderId(id)) {
    res.status(400).json({ error: "Provider ID tidak valid." });
    return;
  }

  const body = req.body as {
    endpoint?: string;
    apiKey?: string;
    enabled?: boolean;
    defaultModel?: string;
    setActive?: boolean;
  };

  const provider = saveProviderConfig(id, body);
  res.json({ provider, ...listPublicProviders() });
});

// Hapus API key tersimpan dari provider tertentu
providersRouter.delete("/:id/key", (req, res) => {
  const { id } = req.params;
  if (!isProviderId(id)) {
    res.status(400).json({ error: "Provider ID tidak valid." });
    return;
  }

  const provider = deleteSavedProviderKey(id);
  res.json({ provider, ...listPublicProviders() });
});

// Test koneksi nyata ke upstream provider (bisa pakai key tersimpan atau key yang sedang diketik)
providersRouter.post("/:id/test", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isProviderId(id)) {
      res.status(400).json({ error: "Provider ID tidak valid." });
      return;
    }

    const body = req.body as { apiKey?: string; endpoint?: string };
    const result = await testProviderConnection(id, {
      apiKey: body.apiKey,
      endpoint: body.endpoint,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});
