# BucketUI

Multi-tenant Object Storage Admin Console for MinIO.

## Getting Started

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local development)

### Setup
1. Clone the repository
2. Copy `.env.example` to `.env` and adjust values
3. Start the infrastructure:
   ```bash
   docker compose up -d
   ```
4. Access the services:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:4000
   - MinIO Console: http://localhost:9001

## Security
Refer to [docs/SECURITY.md](docs/SECURITY.md) for detailed security configurations and checklists.

## License & Compliance
This project is AGPL-safe. See [docs/LEGAL.md](docs/LEGAL.md) for details.
