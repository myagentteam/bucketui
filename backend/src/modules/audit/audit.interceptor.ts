import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { UserRole } from '../../database/database.enums';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { SKIP_AUDIT_KEY } from './decorators/skip-audit.decorator';
import { AuditService } from './audit.service';
import { CreateAuditLogInput } from './interfaces/create-audit-log.input';

type RequestLike = {
  method: string;
  baseUrl?: string;
  route?: {
    path?: string;
  };
  path?: string;
  originalUrl?: string;
  body?: Record<string, unknown>;
  params?: Record<string, string>;
  query?: Record<string, string>;
  user?: JwtPayload;
};

type ResponseLike = {
  statusCode?: number;
};

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly auditService: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const shouldSkip = this.reflector.getAllAndOverride<boolean>(
      SKIP_AUDIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (shouldSkip) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<RequestLike>();
    const response = context.switchToHttp().getResponse<ResponseLike>();
    const method = request.method.toUpperCase();

    if (!MUTATING_METHODS.has(method)) {
      return next.handle();
    }

    const routePath = `${request.baseUrl ?? ''}${request.route?.path ?? request.path ?? ''}`;
    const resource = (request.originalUrl ?? routePath).split('?')[0];

    return next.handle().pipe(
      tap({
        next: () => {
          const entry = this.buildAuditEntry(
            request,
            response.statusCode ?? 200,
            `${method} ${routePath || resource}`,
            resource,
          );

          this.auditService.recordAsync(entry);
        },
      }),
    );
  }

  private buildAuditEntry(
    request: RequestLike,
    statusCode: number,
    action: string,
    resource: string,
  ): CreateAuditLogInput {
    const actorType = this.resolveActorType(request.user?.role);
    const actorId = request.user?.sub ?? SYSTEM_ACTOR_ID;
    const systemId = this.extractIdentifier(
      request.body,
      request.params,
      request.query,
      'systemId',
    );
    const tenantId = this.extractIdentifier(
      request.body,
      request.params,
      request.query,
      'tenantId',
    );

    return {
      actorType,
      actorId,
      action,
      resource,
      metadata: {
        method: request.method.toUpperCase(),
        route: action.replace(`${request.method.toUpperCase()} `, ''),
        statusCode,
        systemId,
        tenantId,
        params: request.params ?? {},
        query: request.query ?? {},
        bodySummary: this.summarizeValue(request.body ?? {}),
      },
    };
  }

  private resolveActorType(role?: UserRole): string {
    if (!role) {
      return 'system';
    }

    if (role === UserRole.TENANT_ADMIN || role === UserRole.READONLY) {
      return 'tenant';
    }

    return 'admin';
  }

  private extractIdentifier(
    body: Record<string, unknown> | undefined,
    params: Record<string, string> | undefined,
    query: Record<string, string> | undefined,
    key: 'systemId' | 'tenantId',
  ): string | null {
    const value = body?.[key] ?? params?.[key] ?? query?.[key];
    return typeof value === 'string' && value.length > 0 ? value : null;
  }

  private summarizeValue(value: unknown, depth = 0): unknown {
    if (
      value === null ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint'
    ) {
      return value;
    }

    if (typeof value === 'undefined') {
      return null;
    }

    if (typeof value === 'string') {
      return value.length > 160 ? `${value.slice(0, 157)}...` : value;
    }

    if (typeof value === 'symbol') {
      return value.toString();
    }

    if (typeof value === 'function') {
      return '[function]';
    }

    if (Array.isArray(value)) {
      return {
        type: 'array',
        length: value.length,
        preview: value
          .slice(0, 5)
          .map((item) => this.summarizeValue(item, depth + 1)),
      };
    }

    if (typeof value === 'object') {
      if (depth >= 2) {
        return '[object]';
      }

      return Object.fromEntries(
        Object.entries(value)
          .slice(0, 10)
          .map(([key, entryValue]) => [
            key,
            this.isSensitiveField(key)
              ? '[redacted]'
              : this.summarizeValue(entryValue, depth + 1),
          ]),
      );
    }

    return '[unserializable]';
  }

  private isSensitiveField(key: string): boolean {
    return ['password', 'secret', 'secretKey', 'token'].includes(key);
  }
}
