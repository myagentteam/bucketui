import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';
import { UserRole } from '../../database/database.enums';
import { AuditInterceptor } from './audit.interceptor';
import { CreateAuditLogInput } from './interfaces/create-audit-log.input';
import { AuditService } from './audit.service';

describe('AuditInterceptor', () => {
  const createRequest = (
    requestOverrides: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    method: 'POST',
    baseUrl: '/api',
    route: { path: '/systems' },
    originalUrl: '/api/systems',
    body: {
      systemId: 'system-1',
      password: 'super-secret',
    },
    params: {},
    query: {},
    user: {
      sub: 'user-1',
      email: 'admin@example.com',
      role: UserRole.SUPERADMIN,
    },
    ...requestOverrides,
  });

  const createExecutionContext = (
    requestOverrides: Record<string, unknown> = {},
    responseOverrides: Record<string, unknown> = {},
  ): ExecutionContext =>
    ({
      getType: () => 'http',
      getHandler: () => function handler() {},
      getClass: () => class TestController {},
      getArgs: () => [],
      getArgByIndex: () => undefined,
      switchToRpc: () => {
        throw new Error('Not implemented');
      },
      switchToWs: () => {
        throw new Error('Not implemented');
      },
      switchToHttp: () => ({
        getRequest: () => createRequest(requestOverrides),
        getResponse: () => ({
          statusCode: 201,
          ...responseOverrides,
        }),
      }),
    }) as unknown as ExecutionContext;

  it('records successful mutating requests asynchronously', async () => {
    const recordAsync = jest.fn<void, [CreateAuditLogInput]>();
    const auditService = {
      recordAsync,
    } as unknown as AuditService;
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const interceptor = new AuditInterceptor(auditService, reflector);
    const context = createExecutionContext();
    const next: CallHandler = {
      handle: () => of({ ok: true }),
    };

    await lastValueFrom(interceptor.intercept(context, next));

    expect(recordAsync).toHaveBeenCalledTimes(1);

    const [entry] = recordAsync.mock.calls[0];

    expect(entry.actorType).toBe('admin');
    expect(entry.actorId).toBe('user-1');
    expect(entry.action).toBe('POST /api/systems');
    expect(entry.resource).toBe('/api/systems');
    const metadata = entry.metadata;
    expect(metadata.systemId).toBe('system-1');

    const bodySummary = metadata.bodySummary as Record<string, unknown>;
    expect(bodySummary.password).toBe('[redacted]');
  });

  it('skips audit when @SkipAudit metadata is present', async () => {
    const recordAsync = jest.fn<void, [CreateAuditLogInput]>();
    const auditService = {
      recordAsync,
    } as unknown as AuditService;
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const interceptor = new AuditInterceptor(auditService, reflector);
    const context = createExecutionContext();
    const next: CallHandler = {
      handle: () => of({ ok: true }),
    };

    await lastValueFrom(interceptor.intercept(context, next));

    expect(recordAsync).not.toHaveBeenCalled();
  });

  it('skips non-mutating requests', async () => {
    const recordAsync = jest.fn<void, [CreateAuditLogInput]>();
    const auditService = {
      recordAsync,
    } as unknown as AuditService;
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const interceptor = new AuditInterceptor(auditService, reflector);
    const context = createExecutionContext({ method: 'GET' });
    const next: CallHandler = {
      handle: () => of({ ok: true }),
    };

    await lastValueFrom(interceptor.intercept(context, next));

    expect(recordAsync).not.toHaveBeenCalled();
  });
});
