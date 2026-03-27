# LEGAL & AGPL Compliance Document

## Architecture for AGPL Compliance
BucketUI interacts with MinIO (licensed under AGPLv3) over a network interface (HTTP/S) via the S3 API and the MinIO Admin API.

Under the GNU AGPLv3, the copyleft requirements are triggered when a modified version of the program is run and interacted with by users over a network.

BucketUI is designed as a **Separate Work**:
- It is a standalone web application (NestJS backend, Next.js frontend).
- It communicates with MinIO solely through its official network-based APIs.
- No source code from MinIO is included, linked, or modified within the BucketUI codebase.

Therefore, according to the AGPLv3, BucketUI is not a derivative work of MinIO and does not fall under the copyleft obligations of the AGPL license for its own source code.

## Redistribution
Any modified versions of the MinIO software (e.g., using `pgsty/minio` fork) must have their source code made available to users who interact with it over a network, in accordance with the AGPLv3 Section 13.
