import { createHash, timingSafeEqual } from "node:crypto";
import z from "zod";

// `NAME=` in a .env file means "not set", not an empty value.
const optional = <T extends z.ZodType>(type: T) => z.preprocess((v) => (v === "" ? undefined : v), type.optional());

export const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  UPLOAD_PATH: z.string().min(1).default("uploads"),
  PUBLIC_URL: optional(z.url()),
  UPLOAD_KEY: optional(z.string()),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
  UPLOADS_PER_HOUR: z.coerce.number().int().nonnegative().default(30),
  TRUST_PROXY: optional(z.string()),
  PROJECT_URL: optional(z.url()),
});

export type ServerConfig = z.infer<typeof schema>;

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const result = schema.safeParse(env);
  if (!result.success) throw new Error("Invalid configuration:\n" + z.prettifyError(result.error));
  return result.data;
}

// Express's "trust proxy": a hop count, true/false, or addresses/subnets such as "loopback".
export function trustProxySetting(value: string | undefined): boolean | number | string {
  if (!value || value === "false") return false;
  if (value === "true") return true;
  return /^\d+$/.test(value) ? Number(value) : value;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest();

/** Constant-time comparison; hashing first makes both sides the same length. */
export const secretEquals = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));
export const hashToken = (token: string) => sha256(token).toString("hex");
