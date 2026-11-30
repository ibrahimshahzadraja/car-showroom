# SmartShowroom — Car Showroom Management System

A web-based management system for a car showroom. It manages sales, customers, vehicles, inventory, workshop services, finance, approvals, reports, and administration.

## Tech Stack
- **Frontend:** React, Vite
- **Backend:** Node.js, Express
- **Database:** Microsoft SQL Server
- **Authentication:** JWT

## Project Structure
```text
SmartShowroom/
├── backend/       # Express API and route modules
├── frontend/      # React application
└── sql/          # SQL schema, seed data, views, triggers, indexes
```

The backend and frontend are separate npm projects.

## Roles
- **Administrator:** System users, roles, permissions, audit logs, and full access.
- **Sales Consultant:** Customers, inquiries, test drives, bookings, and sales.
- **Workshop Manager:** Service jobs, workshop bays, and service parts.
- **Inventory Manager:** Vehicles, parts, stock, receipts, and transfers.
- **Finance Officer:** Payments, invoices, expenses, budgets, and approvals.

## Main Modules
Dashboard · Vehicles · Customers · Sales · Inventory · Workshop · Finance · Administration · Reports · Database Explorer

The Database Explorer provides access to SQL metadata such as tables, views, indexes, and triggers. Workflow APIs also use database transactions where needed.

## Requirements
- Node.js and npm
- SQL Server / SQL Server Management Studio

## Setup
1. Create the database in SQL Server and run the project's SQL scripts in the required order.
2. Configure the backend environment variables in `backend/.env` (use `.env.example` as a reference if available).
3. Install and start the backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. In another terminal, install and start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
5. Open the local URL shown by Vite in your browser.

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