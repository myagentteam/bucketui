# Spike Report: MinIO Admin API TypeScript Client

**Date:** 2026-03-28
**Branch:** feat/minio-admin-client
**Issue:** #1

## Goal

Prove that a TypeScript client can manage MinIO via the undocumented Admin API,
specifically: user/key CRUD, policy management, and bucket quotas — without
the Go `madmin` SDK.

## Results

| Endpoint | Method | Path | Encrypted | Status | Latency |
|----------|--------|------|-----------|--------|---------|
| Health check | GET | /minio/health/cluster | No | PASS | 11ms |
| Liveness | GET | /minio/health/live | No | PASS | 1ms |
| Server info | GET | /minio/admin/v3/info | No | PASS | 12ms |
| Create policy | PUT | /minio/admin/v3/add-canned-policy | No | PASS | 5ms |
| Get policy | GET | /minio/admin/v3/info-canned-policy | No | PASS | 2ms |
| List policies | GET | /minio/admin/v3/list-canned-policies | No | PASS | 2ms |
| Delete policy | DELETE | /minio/admin/v3/remove-canned-policy | No | PASS | 46ms |
| Add user | PUT | /minio/admin/v3/add-user | **YES** | PASS | 35ms |
| Attach policy | POST | /minio/admin/v3/idp/builtin/policy/attach | **YES** | PASS | 42ms |
| Remove user | DELETE | /minio/admin/v3/remove-user | No | PASS | 2ms |
| Create service acct | PUT | /minio/admin/v3/add-service-account | **YES** | PASS | 40ms |
| Delete service acct | DELETE | /minio/admin/v3/delete-service-account | No | PASS | 1ms |
| Set bucket quota | PUT | /minio/admin/v3/set-bucket-quota | No | PASS | 2ms |
| Get bucket quota | GET | /minio/admin/v3/get-bucket-quota | No | PASS | <1ms |

**14/14 endpoints working. All 3 encrypted endpoints working.**

## API Version

The MinIO server (minio/minio:latest, version 2025-09-07) returned HTTP 426 for
`/minio/admin/v4/` requests. The client auto-negotiated down to **v3** and all
subsequent requests succeeded. The `v4` API appears to not be supported by current
MinIO releases despite madmin-go defaulting to it.

## Encryption Findings

### What We Learned

The madmin-go library uses `secure-io/sio-go` (not `minio/sio` DARE format) for
encrypting request/response bodies. Key differences from our initial assumptions:

| Parameter | Initial Assumption | Actual (sio-go) |
|-----------|-------------------|-----------------|
| Package size | 65536 bytes | **16384 bytes** |
| Nonce layout | 8-byte seq → 12-byte GCM nonce | Same concept, different construction |
| Sequence numbering | Starts at 0 for data | **seqNum 0 = AD tag, seqNum 1+ = data** |
| AAD construction | 1 byte (0x00/0x80) | More complex, involves initial AEAD seal |

### KDF Parameters (Confirmed)

- Algorithm: Argon2id
- Time cost: 1
- Memory: 65536 (64 KB)
- Parallelism: 4
- Output: 32 bytes (256-bit key)

### Performance Impact

Encrypted operations add ~30-40ms of latency (primarily Argon2id KDF). This is
acceptable for admin operations which are infrequent.

## Critical Bugs Found and Fixed

### 1. SigV4 Signing Library Incompatible

**Problem:** `@aws-sdk/signature-v4` library produced signatures that MinIO rejected
with 403 Forbidden. The library was including `content-length` in signed headers,
which MinIO's admin API does not expect.

**Fix:** Replaced with manual SigV4 implementation using Node.js `crypto` module.
The manual implementation gives us full control over which headers are signed and
the canonical request format.

**Impact:** `@aws-sdk/signature-v4`, `@smithy/hash-node`, `@smithy/protocol-http`,
and `@smithy/util-utf8` dependencies can be removed. The manual implementation uses
only Node.js built-in `crypto`.

### 2. Encryption Wire Format Mismatch

**Problem:** Initial implementation assumed DARE v2 format with 64KB packages.
Actual sio-go format uses 16KB packages and a different sequence numbering scheme.

**Fix:** Rewrote encryption to match sio-go's actual behavior:
- BufSize = 16384
- seqNum 0 produces an empty-plaintext AEAD seal as the associated data tag
- seqNum 1+ encrypt actual data chunks
- Final chunk uses `associatedData[0] = 0x80`

## Dependencies

| Package | Purpose | Can Remove? |
|---------|---------|-------------|
| `argon2` | Argon2id KDF for payload encryption | No — required |
| `@aws-sdk/signature-v4` | SigV4 signing | **Yes** — replaced with manual impl |
| `@smithy/hash-node` | SHA-256 for SigV4 | **Yes** — using Node.js crypto |
| `@smithy/protocol-http` | HTTP request model | **Yes** — using raw http |
| `@smithy/util-utf8` | UTF-8 encoding | **Yes** — using Buffer |

The only external dependency needed is `argon2` (native C binding). Everything
else uses Node.js built-in modules.

## Recommendation

**Proceed with the TypeScript client approach.**

The spike proves full feasibility:
- All 14 admin endpoints work correctly
- Encrypted payloads are compatible with MinIO's server-side decryption
- Performance is acceptable (~35ms overhead for encrypted operations)
- Only 1 native dependency (`argon2`)

### Next Steps

1. **Clean up dependencies** — remove unused @aws-sdk/@smithy packages
2. **Add error handling** — retry logic for transient failures, connection pooling
3. **Build NestJS service layer** — wrap client methods with tenant/system context
4. **Integration test in CI** — use docker-compose.test.yml in GitHub Actions
5. **Test with pgsty/minio fork** — verify API compatibility (expected to be identical)

### Risks to Monitor

- **Admin API stability** — MinIO provides no stability guarantees. Pin to a specific
  MinIO version and test on upgrade.
- **argon2 native dependency** — may need build tools in Docker. Consider `hash-wasm`
  as a pure-JS fallback if portability becomes an issue.
- **API version** — currently using v3. If MinIO drops v3 support in a future release,
  we'll need to update the encryption/signing to match v4 requirements.
