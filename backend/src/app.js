import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import compression from "compression";
import mongoSanitize from "express-mongo-sanitize";
import { env } from "./config/env.js";
import routes from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { globalLimiter } from "./middleware/rateLimit.js";
import health from "./routes/health.routes.js";

const app = express();
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: env.ORIGINS, credentials: true }));
if (!env.isProd)
  app.use(
    morgan("dev", { skip: (req) => req.originalUrl.includes("/health") }),
  );
app.use(compression());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use(mongoSanitize());
// Health + root are mounted BEFORE the rate limiter so uptime pings never get throttled
app.get("/", (_req, res) =>
  res.json({
    success: true,
    name: "Hirely API",
    health: "/health",
    api: "/api/v1",
  }),
);
app.use("/health", health);
app.use("/api/v1/health", health);

app.use("/api", globalLimiter);

app.use("/api/v1", routes);
app.use(notFound);
app.use(errorHandler);

export default app;
