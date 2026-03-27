# BucketUI — Multi-tenant Object Storage Admin Console

**Date:** 2026-03-28
**Status:** Proposal — pending team review
**Repo:** https://github.com/myagentteam/bucketui

## Summary

BucketUI is a web-based admin console that wraps MinIO (pgsty fork) with multi-system and multi-tenant management. It provides an Admin Panel for Dev/Ops teams and a Tenant Portal for end customers, replacing the admin console that MinIO removed from its community edition in May 2025.

## Problem

- MinIO community edition (post-May 2025) has no admin UI — only an object browser
- Full console requires AIStor license ($96,000/year)
- Multiple internal systems (ERP, CRM, websites) need shared object storage with isolated access
- Some systems are multi-tenant — each tenant needs separate buckets and access keys
- Managing this via CLI (`mc`) is error-prone and not accessible to non-technical users

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Docker Compose Stack                       │
│                                                               │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐ │
│  │  Next.js UI   │   │  NestJS API   │   │  MinIO Server    │ │
│  │  (port 3000)  │──▶│  (port 4000)  │──▶│  (pgsty fork)    │ │
│  │               │   │               │   │  S3: 9000        │ │
│  │  - Admin Panel│   │  - Auth (JWT) │   │                  │ │
│  │  - Tenant UI  │   │  - Tenant mgmt│   └──────────────────┘ │
│  │  - Dashboard  │   │  - Key mgmt   │            ▲           │
│  │               │   │  - Policy mgmt│            │           │
│  └──────────────┘   │  - Audit log  │     S3 API (direct)    │
│                      │  - S3 proxy   │            │           │
│                      └──────┬───────┘   ┌────────┴─────────┐ │
│                             │           │  Client Systems   │ │
│                      ┌──────▼───────┐   │  (ERP, CRM, etc) │ │
│                      │  PostgreSQL   │   │  boto3/aws-sdk    │ │
│                      └──────────────┘   └──────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

**Key principles:**
- MinIO runs unmodified (pgsty fork image) — managed via Admin API only
- NestJS is the management brain — handles tenant/system mapping, creates MinIO keys + policies, stores metadata in PostgreSQL
- Client systems connect to MinIO S3 API directly (not through NestJS) for performance
- Next.js UI calls NestJS API only — never talks to MinIO directly
- AGPL safe: UI is a separate app communicating over HTTP

## Data Model

### Core Entities

```sql
-- Systems that connect to storage
systems
├── id              UUID PK
├── name            VARCHAR         -- "ERP", "CRM", "Website"
├── slug            VARCHAR UNIQUE  -- "erp", "crm", "website"
├── description     TEXT
├── is_multi_tenant BOOLEAN         -- true = has multiple tenants
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

-- Tenants within multi-tenant systems
tenants
├── id              UUID PK
├── system_id       UUID FK → systems
├── name            VARCHAR         -- "Customer A"
├── slug            VARCHAR         -- "customer-a"
├── status          ENUM(active, suspended, archived)
├── quota_bytes     BIGINT NULL     -- storage limit per tenant
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP
    UNIQUE(system_id, slug)

-- Bucket mapping (1 tenant = 1+ buckets)
buckets
├── id              UUID PK
├── system_id       UUID FK → systems
├── tenant_id       UUID FK → tenants (NULL if system-level)
├── bucket_name     VARCHAR UNIQUE  -- actual MinIO bucket name
├── purpose         VARCHAR         -- "documents", "uploads", "assets"
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

-- Access key registry (maps to MinIO access keys)
access_keys
├── id              UUID PK
├── system_id       UUID FK → systems
├── tenant_id       UUID FK → tenants (NULL if system-level admin key)
├── access_key      VARCHAR         -- MinIO access key
├── description     VARCHAR         -- "ERP backend service"
├── permission      ENUM(admin, read_write, read_only)
├── is_active       BOOLEAN
├── last_used       TIMESTAMP NULL
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

-- Audit log
audit_logs
├── id              UUID PK
├── actor_type      ENUM(admin, system, tenant)
├── actor_id        UUID
├── action          VARCHAR         -- "create_key", "delete_bucket"
├── resource        VARCHAR         -- "bucket:erp-customer-a"
├── metadata        JSONB
└── created_at      TIMESTAMP
```

### Bucket Naming Convention

```
{system_slug}-{tenant_slug}[-{purpose}]

Examples:
  erp-customer-a
  erp-customer-a-documents
  crm-customer-b
  website-assets              (no tenant)
```

### MinIO IAM Mapping

| BucketUI concept | MinIO equivalent |
|---|---|
| System admin key | MinIO User + Policy scoped to `{slug}-*` |
| Tenant key | MinIO Service Account + Policy scoped to specific bucket(s) |
| Permission: read_write | `s3:GetObject, s3:PutObject, s3:DeleteObject, s3:ListBucket` |
| Permission: read_only | `s3:GetObject, s3:ListBucket` |
| Quota | MinIO Bucket Quota API |

## UI Pages

### Admin Panel (Dev/Ops team)

| Page | Features |
|------|----------|
| Dashboard | System count, tenant count, storage used, requests/day, top buckets |
| Systems | CRUD systems, view tenants, toggle multi-tenant |
| Tenants | CRUD tenants, view buckets + keys, set quota, suspend/archive |
| Buckets | All buckets, storage usage, object count |
| Access Keys | Create/revoke keys, last used, permission level |
| Object Browser | Browse files, upload/download, preview, presigned URL sharing |
| Audit Log | All activity, filter by system/tenant/action, export |
| Settings | MinIO connection config, default policies |

### Tenant Portal (customers/tenants)

| Page | Features |
|------|----------|
| My Files | Object browser scoped to own bucket(s), upload/download/delete |
| My Keys | View own access keys, create new (if admin allows) |
| Usage | Storage used vs quota, file count |

## Auth Design

```
Admin:   Email/password login → JWT → NestJS API → MinIO Admin API
Tenant:  Email/password or invite link → JWT (scoped to tenant) → NestJS API
Systems: Access Key/Secret Key → MinIO S3 API direct (no UI needed)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15 (App Router), shadcn/ui, Tailwind CSS, TanStack Query |
| Backend | NestJS, TypeORM, @aws-sdk/client-s3 |
| MinIO Admin | HTTP client for `/minio/admin/v3/` endpoints |
| Auth | passport-jwt, bcrypt |
| Database | PostgreSQL 16, TypeORM migrations |
| Storage | MinIO (pgsty fork), S3-compatible API |
| Deploy | Docker Compose |

## Project Structure

```
bucketui/
├── docker-compose.yml
├── frontend/                   # Next.js 15
│   ├── app/
│   │   ├── (admin)/
│   │   │   ├── dashboard/
│   │   │   ├── systems/
│   │   │   ├── tenants/
│   │   │   ├── buckets/
│   │   │   ├── keys/
│   │   │   ├── browser/
│   │   │   ├── audit/
│   │   │   └── settings/
│   │   ├── (tenant)/
│   │   │   ├── files/
│   │   │   ├── keys/
│   │   │   └── usage/
│   │   └── (auth)/login/
│   └── components/
├── backend/                    # NestJS
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── systems/
│   │   │   ├── tenants/
│   │   │   ├── buckets/
│   │   │   ├── keys/
│   │   │   ├── browser/
│   │   │   ├── audit/
│   │   │   └── minio/
│   │   └── common/
│   └── Dockerfile
└── docs/
```

## Key Flows

### Create Tenant

1. Admin clicks "Add Tenant" in UI
2. NestJS creates record in PostgreSQL (tenants, buckets)
3. NestJS calls MinIO Admin API:
   - PUT bucket `{system}-{tenant}`
   - Create IAM policy (scoped to bucket)
   - Create access key + attach policy
4. NestJS stores access_key in PostgreSQL
5. UI shows access key/secret for one-time copy

### Tenant File Upload

1. Tenant logs in → JWT with tenant scope
2. Browse files in Tenant Portal
3. Upload goes through NestJS (which proxies to MinIO using tenant's S3 credentials)
4. NestJS logs the action to audit_logs

## Discussion Points for Team Review

1. **MinIO Admin API**: Undocumented — need to reverse-engineer from `madmin-go` Go library. Should we allocate research time upfront or discover as we build?
2. **Secret key storage**: Store encrypted in DB (allows key rotation UI) or show once and discard (more secure)?
3. **File upload proxy vs direct**: NestJS proxy is simpler but adds latency. Alternative: generate presigned URLs for direct upload to MinIO.
4. **Monitoring**: Should we integrate Prometheus/Grafana for MinIO metrics, or build a simple dashboard from MinIO's health API?
5. **Quota enforcement**: MinIO has bucket quota API — sufficient or do we need application-level enforcement?
