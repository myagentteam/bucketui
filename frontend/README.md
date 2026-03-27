# BucketUI Frontend

Next.js 15 frontend for the BucketUI multi-tenant object storage admin console.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui
- **State Management:** TanStack Query (React Query)
- **Forms:** react-hook-form + zod
- **Authentication:** httpOnly cookies with Next.js middleware

## Getting Started

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/
│   ├── (admin)/           # Admin routes with sidebar layout
│   │   ├── dashboard/
│   │   ├── systems/
│   │   ├── tenants/
│   │   ├── buckets/
│   │   ├── keys/
│   │   ├── browser/
│   │   ├── audit/
│   │   └── settings/
│   ├── (tenant)/          # Tenant routes with simpler layout
│   │   ├── files/
│   │   ├── keys/
│   │   └── usage/
│   ├── (auth)/            # Auth routes without sidebar
│   │   └── login/
│   └── api/               # API routes
│       └── auth/
├── components/
│   ├── ui/                # shadcn/ui components
│   ├── layout/            # Layout components (Sidebar, etc.)
│   ├── data-table.tsx     # Reusable data table
│   ├── providers.tsx      # Context providers
│   └── theme-toggle.tsx   # Dark mode toggle
├── lib/
│   ├── utils.ts           # Utility functions
│   ├── hooks/             # Custom React hooks
│   └── types/             # TypeScript types
└── middleware.ts          # Auth middleware
```

## Features

### Implemented

- ✅ Next.js 15 with App Router
- ✅ TypeScript
- ✅ Tailwind CSS + shadcn/ui components
- ✅ Route groups: (admin), (tenant), (auth)
- ✅ Dark mode with next-themes
- ✅ Sidebar with collapsible navigation
- ✅ Reusable DataTable with sorting/filtering
- ✅ httpOnly cookie auth pattern
- ✅ Login page with form validation
- ✅ Middleware for route protection

### Pending (Week 2+)

- API integration with NestJS backend
- File upload with drag-and-drop
- Virtualized object browser
- Bulk operations UI
- Charts and analytics
- Real-time updates

## Demo Credentials

- **Admin:** admin@bucketui.local / password
- **Tenant:** tenant@example.com / password

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
