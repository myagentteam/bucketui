export type CreateAuditLogInput = {
  actorType: string;
  actorId: string;
  action: string;
  resource: string;
  metadata: Record<string, unknown>;
};
