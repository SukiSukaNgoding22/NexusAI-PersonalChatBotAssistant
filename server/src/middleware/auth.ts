import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

export function proxyAuth(req: Request, res: Response, next: NextFunction): void {
  const expected = env.proxyToken.trim();
  if (!expected) {
    next();
    return;
  }

  const provided = req.header("x-nexus-token")?.trim() ?? "";
  if (provided !== expected) {
    res.status(401).json({
      error: "Unauthorized: Proxy auth token (X-Nexus-Token) tidak cocok.",
    });
    return;
  }

  next();
}
