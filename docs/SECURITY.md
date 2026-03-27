# Security Design & Checklist

## Rate Limiting Recommendations
To protect the system and MinIO APIs, the following rate limits should be implemented in the NestJS backend:

| Endpoint Type | Recommended Limit | Window |
|---------------|-------------------|--------|
| Auth (Login/Register) | 5 attempts | 15 minutes |
| Admin API (Tenant/System Mgmt) | 100 requests | 1 minute |
| File Operations (Browser/Proxy) | 500 requests | 1 minute |
| Presigned URL Generation | 200 requests | 1 minute |

## Security Checklist
- [ ] **CORS Policy:** Restricted to authorized frontend origins (e.g., `localhost:3000`).
- [ ] **JWT Security:** Use `httpOnly` and `secure` (in production) cookies for token storage.
- [ ] **Tenant Isolation:** All MinIO requests must be scoped to the tenant's prefix `{system}-{tenant}/*`.
- [ ] **Slug Validation:** Use regex `^[a-z0-9-]+$` for system and tenant slugs to prevent injection.
- [ ] **Presigned URL TTL:** Default to 15 minutes, maximum 1 hour for security.
- [ ] **Secret Management:** Never log or store raw MinIO secret keys in the database (Option B).
- [ ] **Database Encryption:** Encrypt sensitive metadata in PostgreSQL at rest.
