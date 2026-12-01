# Daleel HR Agent — دليل

Policy-led HR portal for Daleel employees in Oman: policy handbook, Oman Labour Law summaries,
HR requests with management approval, and payroll/leave calculators.

بوابة موارد بشرية لموظفي دليل: دليل السياسات، ملخصات قانون العمل العُماني، الطلبات مع موافقة الإدارة، وحاسبات الرواتب والإجازات.

## Requirements
- Node.js **22.13+** (uses the built-in `node:sqlite`). No `npm install` needed — zero dependencies.

## Run
```bash
npm start            # http://localhost:3000
```
On the first run with an empty database, three accounts are created
(`ahmed@example.com` employee, `hr@example.com`, `admin@example.com`). Their passwords come from
`PEOPLEFLOW_EMPLOYEE_PASSWORD`, `PEOPLEFLOW_HR_PASSWORD`, `PEOPLEFLOW_ADMIN_PASSWORD`; if unset,
random passwords are generated and printed once in the console.

Change a password at any time:
```bash
npm run reset-password -- admin@example.com            # generates and prints a new password
npm run reset-password -- admin@example.com "MyStr0ngPass!"
```

## Configuration
| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 3000) |
| `PEOPLEFLOW_TOKEN_SECRET` | HMAC secret for login tokens — **required in production** |
| `PEOPLEFLOW_DB_FILE` | SQLite file (default `data/peopleflow.sqlite`) |
| `PEOPLEFLOW_UPLOAD_DIR` | Uploaded policy files (default `data/uploads`) |
| `NODE_ENV=production` | Refuses to start without `PEOPLEFLOW_TOKEN_SECRET` |

## Test
```bash
npm test
```
Tests use an in-memory database and a temporary upload folder; they never touch `data/`.

## Import the labour-law PDF (as a draft policy)
```bash
node scripts/import-omani-law.js "C:\path\to\Omani-Labor-Law.pdf"
```

See `CLAUDE.md` for architecture, conventions and current status.
