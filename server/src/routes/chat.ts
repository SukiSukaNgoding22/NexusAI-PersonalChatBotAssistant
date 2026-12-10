import { Router } from "express";
import {
  completeWithProvider,
  generateConversationTitle,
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
