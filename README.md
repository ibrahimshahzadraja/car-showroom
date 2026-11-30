# SmartShowroom — Smart Car Showroom Management System

SmartShowroom is a web-based Management Information System (MIS) for managing the operations of a car showroom. It brings sales, customers, vehicle inventory, workshop services, finance, approvals, reporting, and administration into one application backed by Microsoft SQL Server.

The project is split into two independent Node.js projects: an Express backend and a React/Vite frontend.

---

## Contents

- [System Overview](#system-overview)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Roles and Access Control](#roles-and-access-control)
- [Application Modules](#application-modules)
- [Database Features](#database-features)
- [Prerequisites](#prerequisites)
- [Database Setup](#database-setup)
- [Backend Setup](#backend-setup)
- [Frontend Setup](#frontend-setup)
- [Running the Application](#running-the-application)
- [API Overview](#api-overview)
- [Authentication and Authorization](#authentication-and-authorization)
- [Configuration Reference](#configuration-reference)
- [Troubleshooting](#troubleshooting)
- [Security Notes](#security-notes)

---

## System Overview

The system supports showroom operations through individual pages and APIs rather than a single summary screen. Staff can work with records for their area, while administrative users have access to system management and database-related features.

Main workflows include:

1. **Customer and Sales:** customer records, inquiries, inquiry status history, test drives, bookings, consultants, invoices, and payments.
2. **Vehicle Operations:** vehicle records, vehicle models, new/used vehicle subtype details, availability, and vehicle status.
3. **Inventory:** catalogue items, parts, accessories, branch stock, receipts, adjustments, transfers, and transfer requests.
4. **Workshop:** workshops, managers, service bays, service jobs, and parts issued to jobs.
5. **Finance:** invoices, payments, transaction ledger, budgets, lease/installment records, expenses, procurement, refunds, and financial requests.
6. **Approvals:** approval workflows for discount, transfer, and financial requests, with approval history.
7. **Administration:** users, roles, permissions, role-permission assignments, and audit records.
8. **Reporting and Database Tools:** MIS reports, SQL view data, index metadata, trigger metadata, and database catalog information.

---

## Technology Stack

### Frontend
- React 18
- Vite 6
- React Router DOM 6
- Lucide React icons
- CSS

### Backend
- Node.js
- Express 4
- `mssql` with `msnodesqlv8` for SQL Server connectivity
- `jsonwebtoken` for JWT authentication
- `bcryptjs` for password hashing
- `cors` and `dotenv`

### Database
- Microsoft SQL Server
- SQL Server Management Studio (SSMS) recommended for database creation, running SQL scripts, and inspecting objects
- Windows Integrated Authentication is used by the default backend connection configuration
- ODBC Driver 18 for SQL Server is expected by the default connection string

---
## Project Structure

```text
SmartShowroom/
├── README.md
│
├── backend/
│   ├── server.js                 # Express setup and route registration
│   ├── package.json               # Backend dependencies and scripts
│   ├── package-lock.json
│   ├── .env                       # Local environment configuration (do not commit)
│   └── src/
│       ├── routes/
│       │   ├── auth.js             # Login and current-user endpoint
│       │   ├── dashboard.js        # Dashboard data
│       │   ├── metadata.js          # Branches, models, roles, permissions
│       │   ├── vehicles.js          # Vehicles and vehicle subtypes
│       │   ├── customers.js          # Customer APIs
│       │   ├── sales.js              # Inquiries, test drives, bookings, consultants
│       │   ├── inventory.js          # Items, stock, receipts, transfers
│       │   ├── workshop.js            # Workshops, bays, service jobs, job parts
│       │   ├── finance.js             # Finance records and approval-related APIs
│       │   ├── admin.js               # User/role/permission administration and audit
│       │   ├── database.js             # SQL views, indexes, triggers, catalog/health
│       │   ├── reports.js              # MIS reports
│       │   └── transactions.js           # Transaction and trigger demonstrations
│       │
│       │   └── utils/
│       │       └── shared.js            # SQL connection, query helper, auth, RBAC, audit helpers
│       │
│       └── (routes use shared utilities from src/utils/shared.js)
│
└── frontend/
    ├── index.html
    ├── package.json                 # Frontend dependencies and scripts
    ├── package-lock.json
    ├── vite.config.js
    └── src/
        ├── App.jsx                 # Router, login/session handling, page routes
        ├── main.jsx                # React entry point
        ├── styles.css               # Application styles
        ├── components/
        │   └── Shell.jsx             # Sidebar, navigation, header, user profile
        ├── lib/
        │   └── api.js                # API client
        └── pages/
            ├── Dashboard.jsx
            ├── ResourcePage.jsx       # Reusable resource management page
            ├── DatabasePage.jsx
            ├── InsightsPage.jsx
            ├── RBACPage.jsx
            └── Login.jsx
```

> **SQL scripts:** The ZIP used to prepare this README contains the `backend/` and `frontend/` folders but does not include a `sql/` directory. Use the SQL scripts supplied separately with the project to create and seed the database. Run them against the database name configured in the backend (`SmartShowroomDB` by default).


---
## Roles and Access Control

The application is designed around five roles:

| Role | Main responsibility | Typical access areas |
|---|---|---|
| **Administrator** | System configuration and oversight | User management, roles, permissions, audit logs, database tools, reports, and system modules |
| **Sales Consultant** | Leads and customer sales process | Customers, inquiries, test drives, bookings, vehicles, consultants, and sales-related reports |
| **Workshop Manager** | Service and repair operations | Workshops, service bays, service jobs, parts issues, relevant vehicle/customer/stock information |
| **Inventory Manager** | Inventory and branch stock control | Items, parts, accessories, branch stock, receipts, stock adjustments, and transfers |
| **Finance Officer** | Financial processing and monitoring | Invoices, payments, finance ledger, budgets, finance requests, approvals, and finance records |

Role access is enforced by the backend using JWT-authenticated requests and capability/permission checks. The frontend also uses the current user's capabilities to determine which navigation links are shown. Hiding a page in the frontend is not the security boundary—the API authorization checks are the enforcement layer.

Role permissions are managed through the application’s role-permission administration area and database role/permission tables. Access may vary depending on the permission assignments in the database.

---
## Application Modules

### Dashboard
Shows operational summary information such as vehicle totals, active inquiries, bookings, and stock alerts, along with additional dashboard data available to the current role.

### Customer and Sales
- Customers
- Inquiries
- Inquiry status updates and history
- Test drives
- Bookings and booking status
- Sales consultants
- Invoices and payments

### Vehicles
- Vehicle listing and management
- Vehicle model catalogue
- New vehicle details
- Used vehicle details
- Vehicle availability
- Vehicle status updates

### Inventory
- Item catalogue
- Parts and accessories
- Branch stock
- Stock adjustments
- Stock receipts
- Transfers and transfer requests

### Workshop
- Workshop locations
- Workshop managers
- Service bays
- Service jobs and job status
- Parts issued to service jobs

### Finance and Approvals
- Invoices and payments
- Payment summary
- Financial transactions/ledger
- Budgets
- Lease payments and installments
- Sale, expense, procurement, and refund subtype records
- Discount requests
- Financial requests
- Approval queue and approval history

### Administration
- User accounts and status
- Roles
- Role permissions
- Permission catalogue
- Audit trail

### Reporting and Database Explorer
- MIS reports
- High-priority leads
- Consultant workload
- Available inventory
- SQL views and view data
- Index metadata
- Trigger metadata
- Database catalog
- Connection health/ping endpoints

---
## Database Features
The application provides backend endpoints and user-facing pages for selected database features:

- **Views:** list database views and request data from supported view keys.
- **Indexes:** inspect SQL Server index metadata, including index information surfaced by the API.
- **Triggers:** inspect trigger metadata and use trigger demonstration workflows.
- **Transactions:** transaction demonstrations include rollback behavior, booking reservation trigger checks, audit trigger checks, negative-stock protection checks, and a payment/invoice workflow.
- **Audit logging:** application actions may write records to the `Audit_Log` table through the shared audit helper.
- **RBAC tables:** role and permission assignments are read from database tables and used to derive application capabilities.

Database objects are ultimately defined and controlled by the SQL scripts. The application’s metadata pages display what is present in the connected database; they do not replace the schema installation scripts.

---
## Prerequisites
Install the following before starting:

1. **Node.js and npm** (a current supported Node.js LTS release is recommended).
2. **Microsoft SQL Server** (the project has been configured for SQL Server Express-style local setup).
3. **SQL Server Management Studio (SSMS)** for executing the project SQL scripts.
4. **ODBC Driver 18 for SQL Server** installed for the Node.js SQL Server connection.
5. **Windows Authentication** access to the SQL Server instance used by the project.

Check Node/npm versions:

```powershell
node --version
npm --version
```

Check the SQL Server instance and make sure TCP/IP is enabled and SQL Server is listening on the configured port (default `1433`) if using the default connection string.

---
## Database Setup

1. Start SQL Server and open SSMS.
2. Connect to the SQL Server instance configured for your local environment.
3. Create or select the project database. The default backend database name is `SmartShowroomDB`.
4. Execute the supplied SQL scripts in the order specified by the SQL project's instructions or script dependencies. The scripts should create the schema, seed data, views, triggers, and indexes as applicable.
5. Verify that the tables, views, stored objects, role/permission data, and sample login accounts exist in the database.
6. Ensure that the Windows account running the backend has permission to access the database.

**Important:** This repository archive does not contain the SQL scripts, so their filenames and exact execution order cannot be documented from this ZIP alone. Refer to the separate SQL files provided with the project.

---
## Backend Setup

Open a terminal in the `backend` directory:


```powershell
cd backend
npm install
```

Create or edit `backend/.env` with the local settings below. The backend package includes `dotenv` and reads these values at startup.

Example `.env`:

```env
PORT=3000
JWT_SECRET=replace_with_a_long_random_secret

DB_SERVER=localhost
DB_PORT=1433
DB_NAME=SmartShowroomDB
```

The backend's default SQL connection uses Windows Integrated Authentication and ODBC Driver 18. If your server name or port differs, update `DB_SERVER` and `DB_PORT`. You can optionally provide a full ODBC connection string using `DB_CONNECTION_STRING` if you need to customize the connection.

Start the backend in development mode:

```powershell
npm run dev
```

Or start it normally:

```powershell
npm start
```

Expected startup messages include an API listening message and, once connected, a SQL connection-pool-ready message. The API server defaults to `http://localhost:3000`.

---
## Frontend Setup

Open a **separate terminal** in the `frontend` directory:

```powershell
cd frontend
npm install
npm run dev
```

Vite will print the local development URL (typically `http://localhost:5173`). Open that address in a browser.

The frontend API client is located at `frontend/src/lib/api.js`. In development, it calls the backend on `http://localhost:3000` unless configured in that file or through the Vite environment setup.

---
## Running the Application

Run the database, backend, and frontend in this order:

1. Start SQL Server.
2. Confirm the `SmartShowroomDB` database is created and populated using the supplied SQL scripts.
3. Start the backend from `backend/` using `npm run dev`.
4. Start the frontend from `frontend/` using `npm run dev`.
5. Open the Vite URL in your browser and sign in with an account created/seeded in the database.

Two terminals are required during development—one for backend and one for frontend.

### Backend-only access

You can check the backend health endpoints in a browser or API client:

- `http://localhost:3000/api/health`
- `http://localhost:3000/api/ping`

---
## API Overview

All routes are registered by `backend/server.js` from feature modules in `backend/src/routes/`. The API currently includes the following endpoint groups.

### Authentication
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Authenticate a user and receive a JWT |
| GET | `/api/auth/me` | Get the authenticated user's session/profile and capabilities |

### Dashboard and metadata
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/dashboard` | Dashboard data |
| GET | `/api/metadata` | Metadata for application forms/filters |
| GET | `/api/branches` | Branch list |
| GET | `/api/models` | Vehicle models |
| GET | `/api/roles` | Role list |
| GET | `/api/permissions` | Permission list |
| POST | `/api/models` | Create a model |

### Vehicles
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/available-vehicles` | Available vehicle data |
| GET | `/api/vehicles` | List vehicles |
| POST | `/api/vehicles` | Create vehicle record |
| PATCH | `/api/vehicles/:id` | Update vehicle |
| PATCH | `/api/vehicles/:id/status` | Update vehicle status |
| GET | `/api/new-vehicles` | New-vehicle subtype data |
| GET | `/api/used-vehicles` | Used-vehicle subtype data |

### Customers and sales
| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/customers` | List/create customers |
| PATCH | `/api/customers/:id` | Update customer |
| GET/POST | `/api/inquiries` | List/create inquiries |
| PATCH | `/api/inquiries/:id` | Update inquiry |
| GET/POST | `/api/testdrives` | List/create test drives |
| PATCH | `/api/testdrives/:id` | Update test drive |
| GET | `/api/bookings` | List bookings |
| POST | `/api/bookings` | Create booking |
| PATCH | `/api/bookings/:id/status` | Change booking status |
| GET | `/api/consultants` | List consultants |
| PATCH | `/api/consultants/:id` | Update consultant |
| GET | `/api/inquiry-history` | Inquiry status history |

### Inventory and transfers
| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/items` | List/create catalogue items |
| PATCH | `/api/items/:id` | Update catalogue item |
| GET | `/api/stock` | List branch stock |
| PATCH | `/api/stock` | Update stock quantities |
| POST | `/api/stock/receipts` | Receive stock |
| GET/POST | `/api/transfers` | List/create transfers |
| PATCH | `/api/transfers/:id` | Update transfer |
| GET | `/api/transfer-requests` | List transfer requests |
| GET | `/api/parts` | List parts |
| GET | `/api/accessories` | List accessories |

### Workshop
| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/workshops` | List/create workshops |
| GET/POST | `/api/bays` | List/create service bays |
| PATCH | `/api/bays/:workshop/:bay` | Update bay |
| GET/POST | `/api/service-jobs` | List/create service jobs |
| PATCH | `/api/service-jobs/:id` | Update service job |
| GET/POST | `/api/job-parts` | List/create parts issued to jobs |
| GET | `/api/workshop-managers` | List workshop managers |

### Finance and approvals
| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/invoices` | List/create invoices |
| GET/POST | `/api/payments` | List/create payments |
| GET | `/api/payment-summary` | Payment summary |
| GET/POST | `/api/finance` | List/create financial transaction records |
| GET/POST | `/api/budgets` | List/create budgets |
| GET | `/api/lease-payments` | Lease payment records |
| GET | `/api/installments` | Installment records |
| GET | `/api/sale-subtypes` | Sale subtype records |
| GET | `/api/expense-subtypes` | Expense subtype records |
| GET | `/api/procurement-subtypes` | Procurement subtype records |
| GET | `/api/refund-subtypes` | Refund subtype records |
| GET | `/api/discount-requests` | Discount requests |
| POST | `/api/discount-requests` | Create discount request |
| GET | `/api/financial-requests` | Financial requests |
| POST | `/api/financial-requests` | Create financial request |
| GET/POST | `/api/approvals` | List/create approval records |
| PATCH | `/api/approvals/:id` | Update approval status/action |
| GET | `/api/approval-history` | Approval history |

### Administration
| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/users` | List/create user accounts |
| PATCH | `/api/users/:id` | Update user account |
| PATCH | `/api/users/:id/status` | Change account status |
| GET | `/api/role-permissions` | Read role-permission assignments |
| PUT | `/api/role-permissions/:roleId` | Update permissions assigned to a role |
| GET | `/api/audit` | Read audit logs |
| GET | `/api/roles/detail` | Role catalogue detail |
| GET | `/api/permissions/detail` | Permission catalogue detail |

### Reports and database tools
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/reports` | Report collection/data |
| GET | `/api/reports/high-priority-leads` | High-priority lead report |
| GET | `/api/reports/consultant-workload` | Consultant workload report |
| GET | `/api/reports/available-inventory` | Available inventory report |
| GET | `/api/views` | SQL view metadata |
| GET | `/api/views/data/:viewKey` | Query data from a supported view key |
| GET | `/api/indexes` | Index metadata |
| GET | `/api/triggers` | Trigger metadata |
| GET | `/api/database/catalog` | Database catalog information |
| GET | `/api/branches/detail` | Branch detail data |
| GET | `/api/ping` | Database connectivity ping |
| GET | `/api/health` | API/database health information |

### Transactions and trigger demonstrations
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/transactions` | Transaction-related information |
| POST | `/api/transactions/rollback-demo` | Demonstrate rollback behavior |
| POST | `/api/transactions/trigger-demo/reservation` | Demonstrate reservation trigger behavior |
| POST | `/api/transactions/trigger-demo/audit` | Demonstrate audit trigger behavior |
| POST | `/api/transactions/trigger-demo/negative-stock` | Demonstrate negative-stock protection |
| POST | `/api/transactions/payment-invoice` | Payment/invoice transaction workflow |

> Authorization requirements and expected request bodies are defined in the corresponding route file. Use an API client such as Postman or Thunder Client to test the endpoints with the required JWT and payloads.

---
## Authentication and Authorization

1. Submit a login request to `POST /api/auth/login` with the login credentials expected by the backend.
2. On successful login, the API returns a JWT token and user/session information.
3. The frontend stores the token for the active session and sends it with protected requests using the `Authorization: Bearer <token>` header.
4. Protected backend routes use authentication middleware to validate the token.
5. Permission middleware checks the capabilities included in the authenticated user's token.
6. Role and permission assignments are stored in SQL Server and are used to derive the user's capabilities.

### Typical response codes
| Status | Meaning |
|---|---|
| `200 OK` | Request successful |
| `201 Created` | Resource created, where used by an endpoint |
| `400 Bad Request` | Invalid data or operation rejected by a route |
| `401 Unauthorized` | Missing, invalid, or expired JWT / unauthenticated request |
| `403 Forbidden` | Authenticated user lacks required capability |
| `404 Not Found` | Requested record or endpoint resource not found |
| `500 Internal Server Error` | Unexpected server-side failure (actual response depends on handler) |

---
## Configuration Reference

| Variable | Description | Default |
|---|---|---|
| `PORT` | Backend HTTP port | `3000` |
| `JWT_SECRET` | Secret used to sign/verify JWTs | No secure production default—set it yourself |
| `DB_SERVER` | SQL Server host/instance or server name | `localhost` |
| `DB_PORT` | SQL Server TCP port | `1433` |
| `DB_NAME` | Database name | `SmartShowroomDB` |
| `DB_CONNECTION_STRING` | Optional full ODBC connection string override | Not set |

The default SQL connection string is constructed for Windows Integrated Authentication, using the configured SQL Server and database values. It uses `TrustServerCertificate=yes` for local development. If you are using a named SQL Server instance, confirm that the server and TCP port are configured and reachable.

---
## Troubleshooting

### Backend cannot connect to SQL Server
- Confirm SQL Server is running.
- Confirm TCP/IP is enabled in SQL Server Configuration Manager if connecting over TCP.
- Confirm SQL Server is listening on the port configured in `DB_PORT`.
- Confirm the Windows account launching Node has database access.
- Confirm ODBC Driver 18 for SQL Server is installed.
- Test connectivity with SSMS or `sqlcmd` using Windows Authentication.

### `Invalid object name ...`
This normally means the connected database does not contain the referenced table/view, the database name is incorrect, or the object is in a different schema. Check the active database in SSMS and inspect `INFORMATION_SCHEMA.TABLES`/`sys.objects` before rerunning schema scripts.

### Login works in SSMS but fails in the app
- Confirm the backend is running as the Windows account that has database access.
- Confirm `.env` points to the same server, port, and database used in SSMS.
- Confirm the backend's ODBC connection string is valid and the driver name matches the installed driver.
- Check the backend terminal for the exact error message.

### Frontend cannot reach backend
- Make sure both development servers are running.
- Check the API base URL in `frontend/src/lib/api.js`.
- Check the backend port and browser console/network errors.
- Confirm CORS is not blocked by the browser.

### Permission denied / navigation missing
- Confirm the logged-in user's role and permission assignments in the database.
- Confirm the relevant permission is assigned to the role.
- Sign out and sign back in after role/permission changes to refresh the session capabilities.

### Port is already in use
Change `PORT` in backend `.env` or stop the process already listening on that port. If the backend port changes, update the frontend API base URL accordingly.

---
## Security Notes

- Replace the development JWT secret with a long, randomly generated secret before use.
- Never commit `.env` files or real passwords, API keys, or tokens.
- Use test accounts and sample data during development.
- Avoid exposing database metadata or administration endpoints to unauthorized roles.
- Use least-privilege role assignments.
- Do not use the local-development certificate trust configuration as a production security recommendation without reviewing your SQL Server TLS setup.
- This project is intended for a university project/demo environment; review security, validation, logging, and deployment configuration before using it in a real business.

---
## License / Academic Use

This project is developed as an academic database and web programming project. Add the applicable course, instructor, group member, and licensing details here if required by your submission guidelines.
