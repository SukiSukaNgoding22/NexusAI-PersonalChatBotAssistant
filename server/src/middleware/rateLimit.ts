import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

const buckets = new Map<string, number[]>();
const WINDOW_MS = 60_000;

export function rateLimit(req: Request, res: Response, next: NextFunction): void {
  const limit = Number.isFinite(env.rateLimitRpm) && env.rateLimitRpm > 0 ? env.rateLimitRpm : 60;
  const ip = req.ip || req.socket.remoteAddress || "local";
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  const recent = (buckets.get(ip) ?? []).filter((ts) => ts > windowStart);
  if (recent.length >= limit) {
    res.status(429).json({
      error: `Terlalu banyak permintaan (batas ${limit}/menit). Tunggu sebentar lalu coba lagi.`,
    });
    return;
  }

  recent.push(now);
  buckets.set(ip, recent);
  next();
}
