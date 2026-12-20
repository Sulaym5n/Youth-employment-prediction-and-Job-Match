/**
 * Typed application configuration. Every value comes from environment
 * variables; required secrets fail fast at boot instead of falling back to
 * insecure defaults.
 */
export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  /** Number of reverse proxies in front of the API (nginx = 1; Vercel + Render = 2). */
  trustProxy: number;
  apiPrefix: string;
  appUrl: string;
  corsOrigins: string[];
  databaseUrl: string;
  redisUrl: string;
  /** BullMQ key prefix. Defaults to one per database so environments sharing a Redis never consume each other's jobs. */
  queuePrefix: string;
  jwt: {
    accessSecret: string;
    accessTtl: string;
    refreshSecret: string;
    refreshTtlDays: number;
  };
  ml: { url: string; apiKey: string; timeoutMs: number };
  storage: { dir: string; maxUploadBytes: number };
  mail: {
    host: string;
    port: number;
    secure: boolean;
    user?: string;
    password?: string;
    from: string;
  };
}

const REQUIRED = ['DATABASE_URL', 'REDIS_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'ML_SERVICE_URL'];

export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const missing = REQUIRED.filter((k) => !env[k] || String(env[k]).trim() === '');
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    const value = String(env[key]);
    if (value.length < 32 || value.startsWith('replace-with')) {
      throw new Error(`${key} must be a random secret of at least 32 characters`);
    }
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ');
  }
  return env;
}

export default (): AppConfig => {
  const e = process.env;
  const nodeEnv = e.NODE_ENV ?? 'development';
  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: parseInt(e.PORT ?? '4000', 10),
    trustProxy: parseInt(e.TRUST_PROXY ?? '1', 10),
    apiPrefix: e.API_PREFIX ?? 'api/v1',
    appUrl: e.APP_URL ?? 'http://localhost:5180',
    corsOrigins: (e.CORS_ORIGINS ?? 'http://localhost:5180')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    databaseUrl: e.DATABASE_URL as string,
    redisUrl: e.REDIS_URL as string,
    queuePrefix: e.QUEUE_PREFIX ?? `bull-${databaseName(e.DATABASE_URL as string)}`,
    jwt: {
      accessSecret: e.JWT_ACCESS_SECRET as string,
      accessTtl: e.JWT_ACCESS_TTL ?? '15m',
      refreshSecret: e.JWT_REFRESH_SECRET as string,
      refreshTtlDays: parseInt(e.JWT_REFRESH_TTL_DAYS ?? '14', 10),
    },
    ml: {
      url: (e.ML_SERVICE_URL as string).replace(/\/$/, ''),
      apiKey: e.ML_SERVICE_API_KEY ?? '',
      timeoutMs: parseInt(e.ML_TIMEOUT_MS ?? '10000', 10),
    },
    storage: {
      dir: e.STORAGE_DIR ?? './storage',
      maxUploadBytes: parseInt(e.MAX_UPLOAD_MB ?? '5', 10) * 1024 * 1024,
    },
    mail: {
      host: e.SMTP_HOST ?? 'localhost',
      port: parseInt(e.SMTP_PORT ?? '1025', 10),
      secure: e.SMTP_SECURE === 'true',
      user: e.SMTP_USER || undefined,
      password: e.SMTP_PASSWORD || undefined,
      from: e.MAIL_FROM ?? 'Gambia Jobs <no-reply@gambiajobs.local>',
    },
  };
};

function databaseName(url: string): string {
  try {
    return new URL(url).pathname.replace(/^\//, '') || 'default';
  } catch {
    return 'default';
  }
}
