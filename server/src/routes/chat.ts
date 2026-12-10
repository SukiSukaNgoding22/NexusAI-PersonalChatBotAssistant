import { Router } from "express";
import {
  completeWithProvider,
  generateConversationTitle,
  streamWithProvider,
} from "../providers/index.js";
import type { ChatCompletionInput } from "../providers/types.js";

export const chatRouter = Router();

chatRouter.post("/", async (req, res, next) => {
  try {
    const body = req.body as Partial<ChatCompletionInput>;
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: "Field 'messages' wajib berupa array tidak kosong." });
      return;
    }

    const result = await completeWithProvider({
      provider: body.provider,
      messages: body.messages,
      model: body.model,
      systemPrompt: body.systemPrompt,
      temperature: body.temperature,
      maxTokens: body.maxTokens,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

chatRouter.post("/stream", async (req, res) => {
  const body = req.body as Partial<ChatCompletionInput>;
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    res.status(400).json({ error: "Field 'messages' wajib berupa array tidak kosong." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const controller = new AbortController();
  // Gunakan res.on("close") bukan req.on("close"): di Node 18+/24+, req.on("close")
  // langsung terpicu setelah express.json() selesai membaca body POST!
  res.on("close", () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  const sendEvent = (event: string, data: unknown) => {
    if (res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await streamWithProvider(
      {
        provider: body.provider,
        messages: body.messages,
        model: body.model,
        systemPrompt: body.systemPrompt,
        temperature: body.temperature,
        maxTokens: body.maxTokens,
      },
      {
        signal: controller.signal,
        onChunk: (delta) => sendEvent("chunk", { delta }),
      }
    );

    if (!result.reply.trim() && !controller.signal.aborted) {
      sendEvent("error", {
        error: "Provider tidak mengembalikan teks jawaban.",
      });
      return;
    }

    sendEvent("done", {
      model: result.model,
      provider: result.provider,
      usage: result.usage,
    });
  } catch (err) {
    if (!controller.signal.aborted) {
      sendEvent("error", {
        error: err instanceof Error ? err.message : "Streaming error",
      });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

chatRouter.post("/title", async (req, res, next) => {
  try {
    const body = req.body as Partial<ChatCompletionInput>;
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: "Field 'messages' wajib berupa array tidak kosong." });
      return;
    }

    const result = await generateConversationTitle({
      provider: body.provider,
      model: body.model,
      messages: body.messages,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});
