import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { proxyAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { getActiveProviderId } from "./providers/store.js";
import { chatRouter } from "./routes/chat.js";
import { healthRouter } from "./routes/health.js";
import { providersRouter } from "./routes/providers.js";

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: "2mb" }));

app.use("/api/health", healthRouter);
app.use("/api/providers", proxyAuth, providersRouter);
app.use("/api/chat", proxyAuth, chatRouter);

app.use(errorHandler);

app.listen(env.port, () => {
  console.log(
    `Nexus proxy server running on http://localhost:${env.port} (active provider: ${getActiveProviderId()})`
  );
});
