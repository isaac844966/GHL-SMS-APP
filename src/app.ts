import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { apiReference } from "@scalar/express-api-reference";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";

import { html } from "./lib/constants.js";
import {
  generateOpenAPIDocument,
  registerOpenAPIRoutes,
} from "./lib/openapi-registry.js";


import userRoutes, { userOpenAPI } from "./routes/user/user.routes.js";

const app: Express = express();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests from this IP, please try again later.",
});

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: [
          "'self'",
          "https://cdn.jsdelivr.net",
          "https://unpkg.com",
          "https://cdn.scalar.sh",
        ],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://cdn.jsdelivr.net",
          "https://unpkg.com",
          "https://cdn.scalar.sh",
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://cdn.jsdelivr.net",
          "https://unpkg.com",
          "https://cdn.scalar.sh",
        ],
        fontSrc: ["'self'", "https://cdn.jsdelivr.net", "data:"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
      },
    },
  })
);
app.use(cors());
app.use(limiter);
app.use(morgan("combined"));

app.use((req, res, next) => {
  if (
    req.originalUrl === "/api/payment/paystack-webhook" ||
    req.originalUrl === "/api/payment/flutterwave-webhook"
  ) {
    return express.raw({ type: "application/json" })(req, res, next);
  }
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


registerOpenAPIRoutes(userOpenAPI);

const openApiDocument = generateOpenAPIDocument();

app.get("/docs/openapi.json", (req, res) => {
  res.json(openApiDocument);
});

app.get("/", (req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

app.use(
  "/docs",
  apiReference({
    theme: "kepler",
    layout: "modern",
    defaultHttpClient: {
      targetKey: "js",
      clientKey: "fetch",
    },
    url: "/docs/openapi.json",
  })
);

app.use("/api/user", userRoutes);

app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    timestamp: new Date().toISOString(),
    service: "GoHighLevel Platform API",
  });
});

app.use(notFoundHandler);
app.use(errorHandler);
export default app;
