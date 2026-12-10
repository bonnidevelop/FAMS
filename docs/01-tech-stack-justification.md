# 01 — Tech Stack Justification

## 1. Backend: Node.js + Express + TypeScript (`strict: true`)
- **Type Safety:** Strict TypeScript catches financial type mismatches at compile time.
- **Layered Vertical-Slice Architecture:** `routes -> controller -> service -> prisma` keeps business logic decoupled from HTTP transport.
- **Validation:** `zod` validates all incoming request payloads and environment variables at startup.

## 2. Database & ORM: MySQL 8.0 + Prisma ORM
- **Financial Precision:** All monetary columns use `@db.Decimal(15, 2)` in MySQL and `decimal.js` (`Prisma.Decimal`) in TypeScript—never IEEE-754 floating-point numbers.
- **ACID Transactions:** Asset approval (status update + bulk schedule insert + audit log) and asset disposal (disposal record + status update + future schedule cleanup + audit log) execute inside `prisma.$transaction`.

## 3. Frontend: React (Vite + TypeScript) + Tailwind CSS
- **Fast Builds & HMR:** Vite provides instant dev server startup and optimized production bundles.
- **Corporate Finance UI:** Tailwind CSS with `tabular-nums` ensures aligned financial figures in INR (`₹`, `en-IN` locale).
- **Data Visualization:** Recharts renders category-wise Purchase Value vs. Current NBV comparisons.

## 4. Reporting & Security
- **PDF & CSV:** `pdfkit` generates formatted landscape PDF reports; `json2csv` exports clean CSVs.
- **Auth & RBAC:** `bcryptjs` + `jsonwebtoken` (JWT) paired with `rbac.middleware.ts` enforces `ADMIN`, `FINANCE_MANAGER`, and `FINANCE_EXECUTIVE` permissions.
