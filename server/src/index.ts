import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { proxyAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { getActiveProviderId } from "./providers/store.js";
import { chatRouter } from "./routes/chat.js";
import { healthRouter } from "./routes/health.js";
import { providersRouter } from "./routes/providers.js";
import { toolsRouter } from "./routes/tools.js";

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: "15mb" }));

app.use("/api/health", healthRouter);
app.use("/api/providers", proxyAuth, providersRouter);
app.use("/api/chat", proxyAuth, rateLimit, chatRouter);
app.use("/api/tools", proxyAuth, rateLimit, toolsRouter);

app.use(errorHandler);

app.listen(env.port, env.host, () => {
  console.log(
    `Nexus proxy server running on http://${env.host}:${env.port} (active provider: ${getActiveProviderId()})`
  );
});
