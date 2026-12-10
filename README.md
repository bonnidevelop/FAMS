# Financial Asset Management System (FAMS)

Full-stack Financial Asset Management System built in a TypeScript monorepo (`backend/`, `frontend/`, `database/`, `docs/`).

## Prerequisites
- Node.js 20+ (tested on Node v24.4.1)
- MySQL 8.0

## Quick Start

### 1. Database Setup
Create a MySQL 8.0 database named `fams_db`, then configure `backend/.env`:
```bash
cp backend/.env.example backend/.env
# Edit DATABASE_URL, JWT_SECRET, etc.
```

### 2. Backend Setup
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npx prisma db seed
npm run dev
```
Backend runs on `http://localhost:5000`.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Demo Credentials
All demo accounts use password: `Password@123`
- **Admin:** `admin@abc.com` (`ADMIN`)
- **Finance Manager:** `manager@abc.com` (`FINANCE_MANAGER`)
- **Finance Executive:** `exec@abc.com` (`FINANCE_EXECUTIVE`)

## Running Tests
```bash
cd backend
npm test
```

## 10-Step Live Demo Walkthrough
1. Open `http://localhost:5173/login` and click **Finance Exec** (One-Click Demo Role Fill) -> **Sign In**.
2. Inspect the **Executive Dashboard** KPIs and Category Valuation chart.
3. Navigate to **Assets** and open `AST-IT-001` (₹1,00,000 cost, ₹10,000 residual, 5 yrs -> ₹36,000.00 accumulated, ₹64,000.00 NBV).
4. Click **Register Asset**, select **IT Equipment** (auto-fills 5 yrs), enter cost/residual, and submit for approval.
5. Sign out, sign in as **Finance Mgr** (`manager@abc.com`), open the `PENDING` asset, and click **Approve Asset**.
6. Verify the 60-month **Depreciation Schedule** is generated atomically.
7. Navigate to **Reports**, switch between **Asset Register**, **Depreciation Report**, and **Asset Valuation Report**, and click **Export CSV** / **Export PDF**.
8. Open an `APPROVED` asset and click **Dispose Asset** to preview live Gain/Loss and record disposal.
9. Sign in as **Admin** (`admin@abc.com`), navigate to **Categories**, and add/edit a category.
10. Navigate to **Audit & Backup** to inspect the immutable audit trail and click **Download DB Backup**.
