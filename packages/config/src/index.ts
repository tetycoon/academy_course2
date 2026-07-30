export const config = {
  name: "Antony Online Course Platform",
  version: "1.0.0",
  apiUrl: process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || "http://localhost:4000/api",
  port: parseInt(process.env.PORT || "3000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  isDevelopment: process.env.NODE_ENV === "development" || !process.env.NODE_ENV,
  jwtSecret: process.env.JWT_SECRET || "default-secret-change-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  databaseUrl: process.env.DATABASE_URL || "",
  redisUrl: process.env.REDIS_URL || "",
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000").split(","),
  logLevel: process.env.LOG_LEVEL || "debug",
} as const;

export type Config = typeof config;
