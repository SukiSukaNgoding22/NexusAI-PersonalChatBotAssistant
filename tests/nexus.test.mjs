import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildHeuristicTitle, detectCategory } from "../server/dist/providers/title.js";
import { isBlockedHost } from "../server/dist/routes/tools.js";
import {
  createLocalRouter,
  deleteLocalRouter,
  deleteSavedProviderKey,
  getPublicProviderInfo,
  isLocalRouterIdFormat,
  isProviderId,
  maskApiKey,
  sanitizeCustomHeaders,
  slugifyLocalRouterId,
} from "../server/dist/providers/store.js";
import {
  LOCAL_ROUTER_PRESETS,
  normalizeLocalRouterEndpoint,
  parseModelsListResponse,
  validateLocalRouterUrl,
} from "../server/dist/providers/localRouters.js";
import { extractPublicUrls, parseAssistantDirectives } from "../src/services/tools/index.ts";
import { detectMemoryCandidate } from "../src/services/memory/index.ts";
import {
  buildArtifactSrcDoc,
  detectArtifactKind,
  getArtifactFileExt,
} from "../src/services/artifacts/index.ts";
import {
  buildFallbackSummary,
  calculateThreadContextStats,
  estimateTokens,
  formatTokenCount,
  getModelContextLimit,
} from "../src/services/ai/context.ts";
import {
  formatKnowledgeContext,
  retrieveRelevantKnowledge,
} from "../src/services/knowledge/index.ts";

describe("Backend Title & Category Summarizer", () => {
  it("mengubah prompt imperatif cerita fiksi menjadi topik ringkas", () => {
    const result = buildHeuristicTitle([
      { role: "user", content: "buatkan aku cerita fiksi dengan length kata 300" },
    ]);
    assert.match(result.title, /cerita fiksi/i);
    assert.ok(
      !/^buatkan\b/i.test(result.title),
      `Judul tidak boleh diawali 'Buatkan': ${result.title}`
    );
    assert.equal(result.category, "creative");
  });

  it("mendeteksi kategori analytics dan creative dengan benar", () => {
    assert.equal(detectCategory("Bantu debug error TypeScript di React"), "analytics");
    assert.equal(detectCategory("Buatkan cerita fiksi fantasi pendek"), "creative");
  });
});

describe("Backend Security & SSRF Protection", () => {
  it("memblokir localhost, IP privat, dan metadata endpoint", () => {
    assert.equal(isBlockedHost("localhost"), true);
    assert.equal(isBlockedHost("127.0.0.1"), true);
    assert.equal(isBlockedHost("10.0.0.5"), true);
    assert.equal(isBlockedHost("192.168.1.1"), true);
    assert.equal(isBlockedHost("172.16.0.1"), true);
    assert.equal(isBlockedHost("169.254.169.254"), true);
    assert.equal(isBlockedHost("[::1]"), true);
    assert.equal(isBlockedHost("fc00::1"), true);
    assert.equal(isBlockedHost("fe80::1"), true);
  });

  it("mengizinkan domain publik yang valid", () => {
    assert.equal(isBlockedHost("example.com"), false);
    assert.equal(isBlockedHost("docs.github.com"), false);
  });
});

describe("Provider Store Utilities", () => {
  it("menyamarkan API key panjang dan pendek dengan aman", () => {
    assert.equal(maskApiKey(""), "");
    assert.equal(maskApiKey("sk-12345"), "••••45");
    assert.equal(maskApiKey("AIzaSyDummyKey123456789"), "AIza••••6789");
  });

  it("memvalidasi provider ID dan router lokal ID yang didukung", () => {
    assert.equal(isProviderId("gemini"), true);
    assert.equal(isProviderId("openai"), true);
    assert.equal(isProviderId("openrouter"), true);
    assert.equal(isProviderId("unknown-provider"), false);
    assert.equal(isProviderId(null), false);
    assert.equal(isLocalRouterIdFormat("router:9router"), true);
    assert.equal(isLocalRouterIdFormat("router:xrouter-local"), true);
    assert.equal(isLocalRouterIdFormat("router:INVALID!"), false);
    assert.equal(slugifyLocalRouterId("9Router Local"), "router:9router-local");
  });

  it("menyaring header hop-by-hop berbahaya dan menyimpan custom header yang valid", () => {
    const clean = sanitizeCustomHeaders({
      Host: "evil.example",
      "Content-Length": "999",
      "X-Router-Tier": "fast",
      "X-Client": "nexus",
      "Bad Header": "ignored",
    });
    assert.deepEqual(clean, {
      "X-Router-Tier": "fast",
      "X-Client": "nexus",
    });
  });

  it("mendukung siklus buat, hapus API key, dan hapus router lokal dinamis", () => {
    const created = createLocalRouter({
      id: "router:test-9router-temp",
      label: "9Router Test",
      routerKind: "9router",
      endpoint: "http://127.0.0.1:20128/v1/chat/completions",
      dashboardUrl: "http://127.0.0.1:20128/dashboard",
      defaultModel: "kr/claude-sonnet-4",
      apiKey: "sk-9router-secret-1234",
      customHeaders: { "X-Router-Tier": "pro" },
    });

    try {
      assert.equal(created.id, "router:test-9router-temp");
      assert.equal(created.isLocalRouter, true);
      assert.equal(created.routerKind, "9router");
      assert.equal(created.endpoint, "http://127.0.0.1:20128/v1");
      assert.equal(created.requiresKey, false);
      assert.equal(created.hasApiKey, true);
      assert.equal(created.maskedKey, "sk-9••••1234");
      assert.deepEqual(created.customHeaderNames, ["X-Router-Tier"]);
      assert.equal(isProviderId("router:test-9router-temp"), true);

      const cleared = deleteSavedProviderKey("router:test-9router-temp");
      assert.equal(cleared.hasApiKey, false);
      assert.equal(cleared.hasCustomHeaders, false);

      const fetched = getPublicProviderInfo("router:test-9router-temp");
      assert.equal(fetched.label, "9Router Test");
      assert.equal(fetched.dashboardUrl, "http://127.0.0.1:20128/dashboard");
    } finally {
      const removed = deleteLocalRouter("router:test-9router-temp");
      assert.equal(removed, true);
      assert.equal(isProviderId("router:test-9router-temp"), false);
    }
  });
});

describe("Local Router Presets & Endpoint Utilities", () => {
  it("menyediakan preset bawaan untuk 9Router, xRouter, CLIProxyAPI, dan LiteLLM", () => {
    const ids = LOCAL_ROUTER_PRESETS.map((p) => p.id);
    assert.ok(ids.includes("9router"));
    assert.ok(ids.includes("xrouter"));
    assert.ok(ids.includes("cliproxyapi"));
    assert.ok(ids.includes("litellm"));
  });

  it("menormalisasi dan memvalidasi endpoint router lokal dengan benar", () => {
    assert.equal(
      normalizeLocalRouterEndpoint("http://localhost:20128/v1/chat/completions"),
      "http://localhost:20128/v1"
    );
    assert.equal(
      normalizeLocalRouterEndpoint("http://127.0.0.1:8800/v1/models/"),
      "http://127.0.0.1:8800/v1"
    );
    assert.equal(
      validateLocalRouterUrl("http://192.168.1.20:4000/v1/"),
      "http://192.168.1.20:4000/v1"
    );
    assert.throws(() => validateLocalRouterUrl("ftp://127.0.0.1:20128/v1"));
  });

  it("mem-parse daftar model dari format OpenAI data[], models[], maupun array langsung", () => {
    assert.deepEqual(
      parseModelsListResponse({ data: [{ id: "auto" }, { id: "kr/claude-sonnet-4" }, { id: "auto" }] }),
      ["auto", "kr/claude-sonnet-4"]
    );
    assert.deepEqual(
      parseModelsListResponse({ models: [{ name: "router-tool-rl" }] }),
      ["router-tool-rl"]
    );
    assert.deepEqual(
      parseModelsListResponse([{ id: "local-llama" }]),
      ["local-llama"]
    );
  });
});

describe("Frontend Assistant Tools & Directives", () => {
  it("mengekstrak tag SAVE_NOTE, ADD_TASK, dan SUGGEST_MEMORY serta membersihkan balasan", () => {
    const raw = [
      "Siap, aku sudah mencatat dan menambahkan tugasmu!",
      "[[SAVE_NOTE: Ide Fitur | Tambahkan mode fokus saat menulis]]",
      "[[ADD_TASK: Review PR v2.0.1 malam ini]]",
      "[[SUGGEST_MEMORY: User menyukai tema ungu gelap]]",
    ].join("\n");

    const parsed = parseAssistantDirectives(raw);
    assert.equal(parsed.cleanReply, "Siap, aku sudah mencatat dan menambahkan tugasmu!");
    assert.deepEqual(parsed.notes, [
      { title: "Ide Fitur", content: "Tambahkan mode fokus saat menulis" },
    ]);
    assert.deepEqual(parsed.tasks, ["Review PR v2.0.1 malam ini"]);
    assert.deepEqual(parsed.memories, ["User menyukai tema ungu gelap"]);
  });

  it("mengekstrak maksimal 2 URL unik dari teks pengguna", () => {
    const urls = extractPublicUrls(
      "Cek https://example.com/a, https://example.com/a, https://openai.com/docs dan https://github.com/test."
    );
    assert.deepEqual(urls, ["https://example.com/a", "https://openai.com/docs"]);
  });
});

describe("Frontend Auto-Memory Detector", () => {
  it("mendeteksi fakta personal baru dan mengabaikan duplikat", () => {
    const fact = detectMemoryCandidate("Aku bekerja sebagai frontend developer React di Bandung.", []);
    assert.ok(fact && /frontend developer/i.test(fact));

    const dup = detectMemoryCandidate("Aku bekerja sebagai frontend developer React di Bandung.", [
      { id: "1", text: fact, createdAt: Date.now() },
    ]);
    assert.equal(dup, null);
  });
});

describe("Frontend Artifact Preview Utilities (v2.1)", () => {
  it("mendeteksi jenis artifact html, svg, dan mermaid secara akurat", () => {
    assert.equal(detectArtifactKind("html", "<h1>Halo</h1>"), "html");
    assert.equal(detectArtifactKind("svg", "<svg viewBox='0 0 10 10'></svg>"), "svg");
    assert.equal(detectArtifactKind("xml", "<svg><circle r='5'/></svg>"), "svg");
    assert.equal(detectArtifactKind("mermaid", "flowchart TD\nA-->B"), "mermaid");
    assert.equal(detectArtifactKind("ts", "const x = 1;"), null);
  });

  it("menghasilkan dokumen sandbox aman dan ekstensi file yang sesuai", () => {
    assert.equal(getArtifactFileExt("html"), ".html");
    assert.equal(getArtifactFileExt("svg"), ".svg");
    assert.equal(getArtifactFileExt("mermaid"), ".mmd");

    const htmlDoc = buildArtifactSrcDoc("html", "<p>Hello</p>", "dark");
    assert.match(htmlDoc, /<!doctype html>/i);
    assert.match(htmlDoc, /<p>Hello<\/p>/);

    const mermaidDoc = buildArtifactSrcDoc("mermaid", "graph LR\nA-->B", "light");
    assert.match(mermaidDoc, /mermaid\.render/);
    assert.match(mermaidDoc, /securityLevel:\s*"strict"/);
  });
});

describe("Frontend Context Window Meter & Summary (v2.1)", () => {
  it("mengenali batas context window model dan memformat jumlah token", () => {
    assert.equal(getModelContextLimit("gemini-2.5-flash"), 1_000_000);
    assert.equal(getModelContextLimit("claude-sonnet-4-20250514"), 200_000);
    assert.equal(getModelContextLimit("gpt-4o-mini"), 128_000);
    assert.equal(formatTokenCount(850), "850");
    assert.equal(formatTokenCount(4200), "4.2k");
    assert.equal(formatTokenCount(1_000_000), "1M");
  });

  it("menghitung estimasi token thread dan mengaktifkan canSummarize mulai 6 pesan", () => {
    assert.ok(estimateTokens("Halo Nexus AI") > 0);
    const sixMessages = Array.from({ length: 6 }, (_, i) => ({
      id: `m-${i}`,
      role: i % 2 === 0 ? "user" : "assistant",
      content: "Ini pesan simulasi percakapan untuk menghitung estimasi token.",
      createdAt: Date.now() + i,
    }));

    const stats = calculateThreadContextStats({
      messages: sixMessages,
      systemPrompt: "You are Nexus.",
      model: "gpt-4o-mini",
    });

    assert.equal(stats.limitTokens, 128_000);
    assert.equal(stats.canSummarize, true);
    assert.ok(stats.estimatedTokens > 50);

    const fallback = buildFallbackSummary(sixMessages.slice(0, 4));
    assert.match(fallback, /User:/);
    assert.match(fallback, /Nexus:/);
  });
});

describe("Frontend Knowledge Base Retrieval (RAG Lokal)", () => {
  it("menemukan dokumen aktif yang paling relevan dan mengabaikan dokumen nonaktif", () => {
    const docs = [
      {
        id: "d1",
        title: "Panduan Deploy Docker Nexus",
        content: "Gunakan docker compose up -d untuk menjalankan proxy Express di port 3001.",
        tags: ["docker", "devops"],
        mimeType: "text/markdown",
        size: 80,
        enabled: true,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "d2",
        title: "Resep Kopi Susu",
        content: "Campurkan espresso dengan susu segar dan gula aren.",
        tags: ["kopi"],
        mimeType: "text/plain",
        size: 55,
        enabled: true,
        createdAt: 2,
        updatedAt: 2,
      },
      {
        id: "d3",
        title: "Docker Draft Lama",
        content: "Dokumen docker lama yang sudah dinonaktifkan.",
        tags: ["docker"],
        mimeType: "text/plain",
        size: 45,
        enabled: false,
        createdAt: 3,
        updatedAt: 3,
      },
    ];

    const matches = retrieveRelevantKnowledge("Bagaimana cara deploy docker port 3001?", docs);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].doc.id, "d1");

    const ctx = formatKnowledgeContext(matches);
    assert.match(ctx, /Panduan Deploy Docker Nexus/);
    assert.match(ctx, /docker compose up/);
  });
});
