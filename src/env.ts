import type { ZodError } from "zod";
import { config } from "dotenv";
import { expand } from "dotenv-expand";
import { z } from "zod";

expand(config());

const EnvSchema = z.object({
  NODE_ENV: z.string().default("production"),
  PORT: z.coerce.number().default(5000),
  DATABASE_URL: z.string(),
  FRONTEND_URL: z
    .string()
    .default("https://gohighlevel-service-production.up.railway.app"),

  GOHIGHLEVEL_CLIENT_ID: z.string().min(1, "GoHighLevel Client ID is required"),
  GOHIGHLEVEL_CLIENT_SECRET: z
    .string()
    .min(1, "GoHighLevel Client Secret is required"),
  GHL_BASE_URL: z.string().default("https://services.leadconnectorhq.com"),
  GHL_CODE: z.string().optional(),
  GHL_COMPANY_ID: z.string().min(1, "Company ID is required"),
  GHL_PIT: z.string().min(1, "Pit is required"),

  PAYSTACK_SECRET_KEY: z.string().min(1, "Paystack secret key is required"),
  PAYSTACK_PUBLIC_KEY: z.string().min(1, "Paystack public key is required"),
  PAYSTACK_WEBHOOK_SECRET: z
    .string()
    .min(1, "Paystack webhook secret is required"),

  JWT_SECRET: z.string().min(32, "JWT secret must be at least 32 characters"),
  ENCRYPTION_KEY: z
    .string()
    .min(32, "Encryption key must be at least 32 characters"),

  ALLOWED_IPS: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(",").map((ip) => ip.trim()) : [])),
});

export type env = z.infer<typeof EnvSchema>;

let env: env;

try {
  env = EnvSchema.parse(process.env);
} catch (e) {
  const error = e as ZodError;
  console.error("Invalid env: ");
  console.error(error.flatten().fieldErrors);
  process.exit(1);
}

export default env;
