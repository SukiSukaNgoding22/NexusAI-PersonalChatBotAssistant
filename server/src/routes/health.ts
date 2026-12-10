import { Router } from "express";
import { getActiveProviderId } from "../providers/store.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.json({
    status: "ok",
    provider: getActiveProviderId(),
    timestamp: new Date().toISOString(),
  });
});
