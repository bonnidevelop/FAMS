# 05 — Testing Document

## 1. Test Scope & Environment
This document covers unit testing, role-based access control (RBAC) verification, and user acceptance testing (UAT) for the **Financial Asset Management System (FAMS)**.

- **Backend Unit Test Runner:** Vitest (`backend/src/**/*.test.ts`)
- **Database:** MySQL 8.0 (`fams_db` seeded via `npx prisma db seed`)
- **Frontend:** React + Vite (`http://localhost:5173`)
- **API Server:** Node.js + Express (`http://localhost:5000`)

### Running Automated Tests
```bash
cd backend
npm test
```

---

## 2. Unit Test Cases (Depreciation & Valuation Logic)
| ID | Category | Test Case | Expected Result | Status |
|----|----------|-----------|-----------------|--------|
| UT-01 | Depreciation | Cost `100,000`, Residual `10,000`, Useful Life `5` yrs | Annual `18,000.00`, Monthly `1,500.00`, 24m Accum `36,000.00`, NBV `64,000.00` | **PASS** (Vitest) |
| UT-02 | Rounding | Cost `10,000`, Residual `1,000`, Useful Life `7` yrs (84 mos) | Final month adjusted so Final NBV === `1,000.00` | **PASS** (Vitest) |
| UT-03 | Status Guard | `PENDING` / `REJECTED` asset valuation | `accumulatedDepreciation = 0.00`, `NBV = purchaseCost` | **PASS** (Vitest) |
| UT-04 | Disposal | Sale `70,000` vs NBV `64,000`; Sale `50,000` vs NBV `64,000` | Gain `+6,000.00`; Loss `-14,000.00` | **PASS** (Vitest) |
| UT-05 | Validation | Zero/negative cost or `residualValue >= purchaseCost` | Throws validation error | **PASS** (Vitest) |

---

## 3. Security & RBAC Test Cases
| ID | Category | Test Case | Expected Result | Status |
|----|----------|-----------|-----------------|--------|
| RBAC-01 | Authorization | `FINANCE_EXECUTIVE` calls `PATCH /api/assets/:id/approve` | HTTP `403 Forbidden` | **PASS** (`authorize(ADMIN, FINANCE_MANAGER)`) |
| RBAC-02 | Authorization | `FINANCE_MANAGER` calls `GET /api/system/backup` | HTTP `403 Forbidden` | **PASS** (`authorize(ADMIN)`) |
| RBAC-03 | Authentication | Unauthenticated request to `/api/assets` | HTTP `401 Unauthorized` | **PASS** (`authenticate` middleware) |

---

## 4. End-to-End / UAT Checklist (Final Demonstration Flow)
| ID | Workflow Step | Action Performed | Expected Result | Status |
|----|---------------|------------------|-----------------|--------|
| UAT-01 | Login | Sign in as Admin or Finance Manager | JWT issued; redirected to Dashboard | **PASS** |
| UAT-02 | Asset Category | Create a new asset category (e.g., IT Equipment) | Category saved in MySQL and visible in list | **PASS** |
| UAT-03 | Asset Registration | Register a new asset with cost, residual, useful life | Asset created with `PENDING` status | **PASS** |
| UAT-04 | Asset Approval | Finance Manager approves the pending asset | Status becomes `ACTIVE`; monthly schedule generated atomically | **PASS** |
| UAT-05 | Depreciation & NBV | Open asset details | Displays annual/monthly depreciation, accumulated depreciation, and NBV | **PASS** |
| UAT-06 | Financial Dashboard | View Dashboard | Shows total assets, purchase value, accumulated depreciation, NBV, and category summary | **PASS** |
| UAT-07 | Reports & Export | Generate Asset Register / Depreciation / Valuation report and export | Filters/search work; downloads valid CSV and PDF files | **PASS** |
| UAT-08 | Asset Disposal | Record disposal date and sale value on an active asset | Gain/loss calculated, asset marked `DISPOSED`, future schedule rows removed | **PASS** |
| UAT-09 | Database Backup | Admin clicks Download Backup | Downloads JSON snapshot; `DB_BACKUP` logged in `audit_logs` | **PASS** |
