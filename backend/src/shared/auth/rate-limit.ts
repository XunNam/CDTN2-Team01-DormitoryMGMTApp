import type { Response } from 'express';
import { AppError } from '../http/errors.js';

export interface RateLimitRule {
  windowMs: number;
  max: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSec: number;
}

export interface Argon2LimitOptions {
  maxConcurrent: number;
  maxQueue: number;
}

export interface AuthRateLimitConfig {
  loginPerIp: RateLimitRule;
  loginFailedPerAccount: RateLimitRule;
  csrfNewSessionPerIp: RateLimitRule;
  changePasswordPerAccount: RateLimitRule;
  argon2: Argon2LimitOptions;
}

const DEFAULT_MAX_KEYS = 10_000;

export class RateLimiter {
  private readonly entries = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly rule: RateLimitRule,
    private readonly maxKeys = DEFAULT_MAX_KEYS,
  ) {}

  check(key: string, now = Date.now()): RateLimitDecision {
    const entry = this.entries.get(key);
    if (!entry) return { allowed: true, retryAfterSec: 0 };
    if (entry.resetAt <= now) {
      this.entries.delete(key);
      return { allowed: true, retryAfterSec: 0 };
    }
    if (entry.count >= this.rule.max) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  consume(key: string, now = Date.now()): RateLimitDecision {
    const existing = this.entries.get(key);
    if (!existing || existing.resetAt <= now) {
      if (this.entries.size >= this.maxKeys) this.prune(now);
      if (this.entries.size >= this.maxKeys) {
        const oldest = this.entries.keys().next().value;
        if (oldest !== undefined) this.entries.delete(oldest);
      }
      this.entries.set(key, { count: 1, resetAt: now + this.rule.windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    if (existing.count >= this.rule.max) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  prune(now = Date.now()): void {
    for (const [key, entry] of this.entries) {
      if (entry.resetAt <= now) this.entries.delete(key);
    }
  }
}

export class Argon2Limiter {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly maxConcurrent = 4,
    private readonly maxQueue = 64,
  ) {}

  get activeCount(): number {
    return this.active;
  }

  get queuedCount(): number {
    return this.queue.length;
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      if (this.queue.length >= this.maxQueue) {
        throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Dịch vụ tạm thời quá tải. Vui lòng thử lại sau.');
      }
      await new Promise<void>(resolve => { this.queue.push(resolve); });
    }
    this.active += 1;
    try {
      return await task();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

export const defaultArgon2Limiter = new Argon2Limiter(4, 64);

export interface AuthRateLimiters {
  loginPerIp: RateLimiter;
  loginFailedPerAccount: RateLimiter;
  csrfNewSessionPerIp: RateLimiter;
  changePasswordPerAccount: RateLimiter;
  argon2: Argon2Limiter;
  close(): void;
}

const DEFAULT_CONFIG: AuthRateLimitConfig = {
  loginPerIp: { windowMs: 15 * 60_000, max: 120 },
  loginFailedPerAccount: { windowMs: 15 * 60_000, max: 10 },
  csrfNewSessionPerIp: { windowMs: 15 * 60_000, max: 120 },
  changePasswordPerAccount: { windowMs: 15 * 60_000, max: 10 },
  argon2: { maxConcurrent: 4, maxQueue: 64 },
};

export function createAuthRateLimiters(overrides?: Partial<AuthRateLimitConfig>): AuthRateLimiters {
  const loginPerIp = new RateLimiter(overrides?.loginPerIp ?? DEFAULT_CONFIG.loginPerIp);
  const loginFailedPerAccount = new RateLimiter(overrides?.loginFailedPerAccount ?? DEFAULT_CONFIG.loginFailedPerAccount);
  const csrfNewSessionPerIp = new RateLimiter(overrides?.csrfNewSessionPerIp ?? DEFAULT_CONFIG.csrfNewSessionPerIp);
  const changePasswordPerAccount = new RateLimiter(overrides?.changePasswordPerAccount ?? DEFAULT_CONFIG.changePasswordPerAccount);
  const argon2 = overrides?.argon2
    ? new Argon2Limiter(
        overrides.argon2.maxConcurrent ?? DEFAULT_CONFIG.argon2.maxConcurrent,
        overrides.argon2.maxQueue ?? DEFAULT_CONFIG.argon2.maxQueue,
      )
    : defaultArgon2Limiter;

  const timer = setInterval(() => {
    const now = Date.now();
    loginPerIp.prune(now);
    loginFailedPerAccount.prune(now);
    csrfNewSessionPerIp.prune(now);
    changePasswordPerAccount.prune(now);
  }, 5 * 60_000);
  timer.unref();

  return {
    loginPerIp,
    loginFailedPerAccount,
    csrfNewSessionPerIp,
    changePasswordPerAccount,
    argon2,
    close: () => { clearInterval(timer); },
  };
}

export function tooManyRequests(res: Response, retryAfterSec: number): never {
  res.set('Retry-After', String(Math.max(1, retryAfterSec)));
  throw new AppError(429, 'TOO_MANY_REQUESTS', 'Quá nhiều yêu cầu. Vui lòng thử lại sau.');
}
