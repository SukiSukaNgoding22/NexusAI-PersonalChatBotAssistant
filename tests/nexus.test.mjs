import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildHeuristicTitle, detectCategory } from "../server/dist/providers/title.js";
import { isBlockedHost } from "../server/dist/routes/tools.js";
import { isProviderId, maskApiKey } from "../server/dist/providers/store.js";
import { extractPublicUrls, parseAssistantDirectives } from "../src/services/tools/index.ts";
import { detectMemoryCandidate } from "../src/services/memory/index.ts";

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

  it("memvalidasi provider ID yang didukung", () => {
    assert.equal(isProviderId("gemini"), true);
    assert.equal(isProviderId("openai"), true);
    assert.equal(isProviderId("unknown-provider"), false);
    assert.equal(isProviderId(null), false);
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
