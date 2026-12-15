import type { Request } from 'express';
import prisma from './prisma';

/**
 * Record an important administrative action.
 * Failures are logged but never break the main request.
 */
export async function audit(
  req: Request,
  action: string,
  entity: string,
  entityId?: string | null,
  metadata?: Record<string, unknown> | null,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: req.user?.id ?? null,
        action,
        entity,
        entityId: entityId ?? null,
        metadata: (metadata ?? undefined) as never,
        ip: clientIp(req),
        userAgent: (req.headers['user-agent'] as string | undefined)?.slice(0, 300) ?? null,
      },
    });
  } catch {
    /* auditing must never block the business operation */
  }
}

export function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) return forwarded.split(',')[0]!.trim();
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}
