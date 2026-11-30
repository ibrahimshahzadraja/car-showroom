import React, { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { Plus, Search, RefreshCw, Download, Pencil, Check, X, ChevronDown, ArrowRightLeft, ShieldCheck, Activity, FilePlus2 } from "lucide-react";

const common = {
    branch: { name: "branch_id", label: "Branch", type: "select", from: "branches", value: "branch_id", labelKey: "branch_name" },
    customer: { name: "customer_id", label: "Customer", type: "select", from: "customers", value: "customer_id", labelKey: "full_name" },
    model: { name: "model_id", label: "Model", type: "select", from: "models", value: "model_id", labelKey: "make + model_name" },
    consultant: { name: "consultant_id", label: "Sales Consultant", type: "select", from: "consultants", value: "user_id", labelKey: "full_name" },
    vehicle: {
        name: "vehicle_id",
        label: "Vehicle",
        type: "select",
        from: "vehicles",
        value: "vehicle_id",
        labelKey: "make + model_name + chassis_no",
    },
    availableVehicle: {
        name: "vehicle_id",
        label: "Available vehicle",
        type: "select",
        from: "availableVehicles",
        value: "vehicle_id",
        labelKey: "make + model_name + chassis_no",
    },
    inquiry: { name: "inquiry_id", label: "Inquiry", type: "select", from: "inquiries", value: "inquiry_id", labelKey: "inquiry_id + customer" },
    booking: { name: "booking_id", label: "Booking", type: "select", from: "bookings", value: "booking_id", labelKey: "booking_id + customer" },
    item: { name: "item_id", label: "Inventory item", type: "select", from: "items", value: "item_id", labelKey: "item_name + sku" },
    workshop: { name: "workshop_id", label: "Workshop", type: "select", from: "workshops", value: "workshop_id", labelKey: "workshop_name" },
    role: { name: "role_id", label: "Role", type: "select", from: "roles", value: "role_id", labelKey: "role_name" },
    payment: {
        name: "payment_id",
        label: "Payment",
        type: "select",
        from: "payments",
        value: "payment_id",
        labelKey: "payment_id + customer",
        showIf: "subtype=Sale",
        required: true,
    },
    financialTransaction: {
        name: "transaction_id",
        label: "Financial transaction",
        type: "select",
        from: "finance",
        value: "transaction_id",
        labelKey: "transaction_id + category + amount",
    },
};
const configs = {
    vehicles: {
        title: "Vehicle inventory",
        subtitle: "Track showroom vehicles, new and used subtypes, chassis identifiers, pricing and availability.",
        endpoint: "/vehicles",
        key: "vehicle_id",
        canCreate: "vehicles.write",
        columns: [
            "vehicle_id",
            "branch_name",
            "make",
            "model_name",
            "chassis_no",
            "variant",
            "colour",
            "vehicle_condition",
            "status",
            "selling_price",
            "purchase_cost",
            "warranty_months",
            "odometer_km",
        ],
        fields: [
            common.model,
            common.branch,
            { name: "chassis_no", label: "Chassis / VIN", required: true },
            { name: "variant", label: "Variant" },
            { name: "colour", label: "Colour" },
            { name: "vehicle_condition", label: "Condition", type: "select", options: ["New", "Used"] },
            { name: "purchase_cost", label: "Purchase cost", type: "number" },
            { name: "selling_price", label: "Selling price", type: "number", required: true },
            { name: "warranty_months", label: "Warranty months (new)", type: "number" },
            { name: "odometer_km", label: "Odometer (used)", type: "number" },
            { name: "trade_in_value", label: "Trade-in value", type: "number" },
            { name: "trade_in_date", label: "Trade-in date", type: "date" },
        ],
        status: {
            endpoint: (id) => `/vehicles/${id}/status`,
            options: ["Available", "Reserved", "Sold", "Delivered", "In Service"],
            cap: "vehicles.write",
        },
        canEdit: "vehicles.write",
        editEndpoint: (id) => `/vehicles/${id}`,
        editFields: [
            common.branch,
            { name: "variant", label: "Variant" },
            { name: "colour", label: "Colour" },
            { name: "selling_price", label: "Selling price", type: "number", required: true },
        ],
    },
    models: {
        title: "Vehicle models",
        subtitle: "Manage makes, model names and body-type master data.",
        endpoint: "/models",
        key: "model_id",
        canCreate: "models.write",
        columns: ["model_id", "make", "model_name", "body_type"],
        fields: [
            { name: "make", label: "Make", required: true },
            { name: "model_name", label: "Model", required: true },
            { name: "body_type", label: "Body type" },
        ],
    },
    customers: {
        title: "Customer records",
        subtitle: "Customer contact details, CNIC and branch relationships.",
        endpoint: "/customers",
        key: "customer_id",
        canCreate: "customers.write",
        columns: ["customer_id", "full_name", "phone", "email", "cnic", "branch_name"],
        fields: [
            { name: "full_name", label: "Full name", required: true },
            { name: "phone", label: "Phone", required: true },
            { name: "email", label: "Email", type: "email" },
            { name: "cnic", label: "CNIC" },
            common.branch,
        ],
        canEdit: "customers.write",
        editEndpoint: (id) => `/customers/${id}`,
        editFields: [
            { name: "full_name", label: "Full name", required: true },
            { name: "phone", label: "Phone", required: true },
            { name: "email", label: "Email", type: "email" },
            { name: "cnic", label: "CNIC" },
            common.branch,
        ],
    },
    inquiries: {
        title: "Customer inquiries",
        subtitle: "Lead pipeline, priorities, consultant assignment and status history.",
        endpoint: "/inquiries",
        key: "inquiry_id",
        canCreate: "inquiries.write",
        columns: [
            "inquiry_id",
            "customer",
            "branch_name",
            "make",
            "model_name",
            "consultant",
            "inquiry_type",
            "variant_interest",
            "priority",
            "status",
            "created_at",
        ],
        fields: [
            common.customer,
            common.branch,
            common.model,
            common.consultant,
            {
                name: "inquiry_type",
                label: "Inquiry type",
                type: "select",
                options: ["Purchase", "Test Drive", "Trade-in", "Service Appointment"],
                required: true,
            },
            { name: "variant_interest", label: "Variant interest" },
            { name: "priority", label: "Priority", type: "select", options: ["Normal", "High", "Hot"] },
        ],
        status: {
            endpoint: (id) => `/inquiries/${id}`,
            method: "PATCH",
            options: ["New", "Contacted", "Negotiation", "Test Drive", "Won", "Lost"],
            cap: "inquiries.write",
        },
    },
    testdrives: {
        title: "Test drive appointments",
        subtitle: "Schedule test-drive slots and track completion, cancellation and attendance.",
        endpoint: "/testdrives",
        key: "test_drive_id",
        canCreate: "testdrives.write",
        columns: ["test_drive_id", "customer", "make", "model_name", "chassis_no", "scheduled_at", "status"],
        fields: [common.inquiry, common.availableVehicle, { name: "scheduled_at", label: "Scheduled at", type: "datetime-local", required: true }],
        status: {
            endpoint: (id) => `/testdrives/${id}`,
            method: "PATCH",
            options: ["Scheduled", "Completed", "Cancelled", "No Show"],
            cap: "testdrives.write",
        },
    },
    bookings: {
        title: "Vehicle bookings",
        subtitle: "Reservations and booking workflow. A booking insert invokes the reserve-vehicle trigger.",
        endpoint: "/bookings",
        key: "booking_id",
        canCreate: "bookings.write",
        columns: ["booking_id", "customer", "make", "model_name", "chassis_no", "consultant", "booking_date", "status", "advance_amount"],
        fields: [
            common.customer,
            common.availableVehicle,
            common.consultant,
            common.inquiry,
            { name: "advance_amount", label: "Advance amount", type: "number" },
        ],
        status: {
            endpoint: (id) => `/bookings/${id}/status`,
            method: "PATCH",
            options: ["Pending", "Confirmed", "Cancelled", "Sold", "Delivered"],
            cap: "bookings.write",
        },
    },
    invoices: {
        title: "Invoices",
        subtitle: "Invoices linked to a booking with invoice numbers, dates and totals.",
        endpoint: "/invoices",
        key: "invoice_id",
        canCreate: "invoices.write",
        columns: ["invoice_id", "invoice_no", "invoice_date", "booking_id", "customer", "chassis_no", "total_amount"],
        fields: [
            common.booking,
            { name: "invoice_no", label: "Invoice number", required: true },
            { name: "invoice_date", label: "Invoice date", type: "date" },
            { name: "total_amount", label: "Invoice total", type: "number", required: true },
        ],
    },
    payments: {
        title: "Payment records",
        subtitle:
            "Payment entries and payment-method subtypes (bank lease or installment). Payments create a financial ledger record in the same transaction.",
        endpoint: "/payments",
        key: "payment_id",
        canCreate: "payments.write",
        columns: [
            "payment_id",
            "booking_id",
            "customer",
            "chassis_no",
            "payment_method",
            "amount",
            "payment_date",
            "bank_name",
            "lease_reference",
            "installment_no",
            "due_date",
        ],
        fields: [
            common.booking,
            {
                name: "payment_method",
                label: "Payment method",
                type: "select",
                options: ["Cash", "Bank Transfer", "Card", "Bank Lease", "Installment"],
                required: true,
            },
            { name: "amount", label: "Amount", type: "number", required: true },
            { name: "description", label: "Ledger description" },
            { name: "bank_name", label: "Bank name (lease)", required: true, showIf: "payment_method=Bank Lease" },
            { name: "lease_reference", label: "Lease reference", showIf: "payment_method=Bank Lease" },
            { name: "lease_term_months", label: "Lease term (months)", type: "number", showIf: "payment_method=Bank Lease" },
            { name: "installment_no", label: "Installment number", type: "number", required: true, showIf: "payment_method=Installment" },
            { name: "due_date", label: "Installment due date", type: "date", required: true, showIf: "payment_method=Installment" },
        ],
    },
    items: {
        title: "Parts & accessories catalogue",
        subtitle: "Master catalogue of parts and accessories. Each item is classified and linked to a subtype table.",
        endpoint: "/items",
        key: "item_id",
        canCreate: "items.write",
        columns: ["item_id", "sku", "item_name", "item_type", "part_category", "accessory_category", "unit_price"],
        fields: [
            { name: "sku", label: "SKU", required: true },
            { name: "item_name", label: "Item name", required: true },
            { name: "item_type", label: "Item type", type: "select", options: ["Part", "Accessory"], required: true },
            { name: "category", label: "Part/accessory category" },
            { name: "unit_price", label: "Unit price", type: "number", required: true },
        ],
        canEdit: "items.write",
        editEndpoint: (id) => `/items/${id}`,
        editFields: [
            { name: "item_name", label: "Item name", required: true },
            { name: "unit_price", label: "Unit price", type: "number", required: true },
        ],
    },
    stock: {
        title: "Branch stock",
        subtitle: "Multi-branch stock levels, reorder thresholds and stock alerts. Negative quantities are blocked by the SQL trigger.",
        endpoint: "/stock",
        key: "item_id",
        columns: ["branch_name", "sku", "item_name", "item_type", "quantity_on_hand", "reorder_level", "stock_status"],
        fields: [],
        stockActions: true,
    },
    workshops: {
        title: "Workshop facilities",
        subtitle: "Workshop locations, branch, capacity and active-job workload.",
        endpoint: "/workshops",
        key: "workshop_id",
        canCreate: "workshops.write",
        columns: ["workshop_id", "workshop_name", "branch_name", "capacity", "active_jobs"],
        fields: [
            common.branch,
            { name: "workshop_name", label: "Workshop name", required: true },
            { name: "capacity", label: "Capacity", type: "number", required: true },
        ],
    },
    bays: {
        title: "Service bays",
        subtitle: "Workshop bay availability and allocation statuses.",
        endpoint: "/bays",
        key: "bay_no",
        canCreate: "bays.write",
        columns: ["workshop_name", "branch_name", "bay_no", "bay_code", "status"],
        fields: [
            common.workshop,
            { name: "bay_no", label: "Bay number", type: "number", required: true },
            { name: "bay_code", label: "Bay code", required: true },
        ],
        status: {
            endpoint: (row) => `/bays/${row.workshop_id}/${row.bay_no}`,
            method: "PATCH",
            options: ["Available", "Occupied", "Maintenance"],
            cap: "bays.write",
        },
    },
    servicejobs: {
        title: "Workshop service jobs",
        subtitle: "Service queue, priority, warranty status, bay allocation, due date and labor cost.",
        endpoint: "/service-jobs",
        key: "job_id",
        canCreate: "service.write",
        columns: [
            "job_id",
            "customer",
            "chassis_no",
            "workshop_name",
            "bay_code",
            "job_type",
            "priority",
            "status",
            "is_warranty",
            "opened_at",
            "due_date",
            "labor_cost",
        ],
        fields: [
            common.customer,
            common.vehicle,
            common.workshop,
            { name: "bay_no", label: "Bay number", type: "number" },
            { name: "job_type", label: "Job type", required: true },
            { name: "priority", label: "Priority", type: "select", options: ["Normal", "High", "Urgent"] },
            { name: "is_warranty", label: "Warranty job", type: "checkbox" },
            { name: "due_date", label: "Due date", type: "date" },
            { name: "labor_cost", label: "Labor cost", type: "number" },
        ],
        status: {
            endpoint: (id) => `/service-jobs/${id}`,
            method: "PATCH",
            options: ["Open", "In Progress", "Waiting Parts", "Completed", "Closed"],
            cap: "service.write",
        },
    },
    jobparts: {
        title: "Parts issued to jobs",
        subtitle: "Issue part quantities against workshop jobs. The SQL trigger deducts branch stock and throws if stock is insufficient.",
        endpoint: "/job-parts",
        key: "job_id",
        canCreate: "jobparts.write",
        columns: ["job_id", "job_type", "workshop_name", "item_name", "sku", "quantity_issued", "quantity_consumed", "unit_cost"],
        fields: [
            { name: "job_id", label: "Service job ID", type: "number", required: true },
            common.item,
            { name: "quantity_issued", label: "Quantity issued", type: "number", required: true },
            { name: "quantity_consumed", label: "Quantity consumed", type: "number" },
            { name: "unit_cost", label: "Unit cost", type: "number" },
        ],
    },
    transfers: {
        title: "Vehicle branch transfers",
        subtitle: "Request transfer, route it through approvals and complete it to update the vehicle's branch.",
        endpoint: "/transfers",
        key: "transfer_id",
        canCreate: "transfers.write",
        columns: ["transfer_id", "chassis_no", "make", "model_name", "from_branch_name", "to_branch_name", "status", "requested_at", "completed_at"],
        fields: [
            common.availableVehicle,
            {
                name: "from_branch_id",
                label: "From branch",
                type: "select",
                from: "branches",
                value: "branch_id",
                labelKey: "branch_name",
                required: true,
            },
            {
                name: "to_branch_id",
                label: "To branch",
                type: "select",
                from: "branches",
                value: "branch_id",
                labelKey: "branch_name",
                required: true,
            },
            { name: "remarks", label: "Remarks" },
        ],
        status: { endpoint: (id) => `/transfers/${id}`, method: "PATCH", options: ["Completed", "Cancelled"], cap: "transfers.write" },
    },
    approvals: {
        title: "Approval queue",
        subtitle: "Pending requests, approval history and decisions. Transfer decisions update the linked transfer request.",
        endpoint: "/approvals",
        key: "approval_id",
        canCreate: "approvals.write",
        columns: ["approval_id", "request_type", "requested_by", "status", "requested_at", "step_no", "decision", "remarks"],
        fields: [
            {
                name: "request_type",
                label: "Request type",
                type: "select",
                options: ["Discount", "Transfer", "Financial", "Procurement"],
                required: true,
            },
        ],
        status: { endpoint: (id) => `/approvals/${id}`, method: "PATCH", options: ["Approved", "Rejected"], cap: "approvals.write" },
    },
    finance: {
        title: "Financial transaction ledger",
        subtitle: "Branch-level financial ledger, transaction category and audit-trigger-generated records.",
        endpoint: "/finance",
        key: "transaction_id",
        canCreate: "finance.write",
        columns: [
            "transaction_id",
            "branch_name",
            "category",
            "amount",
            "transaction_date",
            "description",
            "expense_type",
            "supplier_name",
            "order_ref",
            "refund_reason",
            "payment_id",
            "sale_reference",
        ],
        fields: [
            common.branch,
            { name: "category", label: "Category", type: "select", options: ["Sale", "Payment", "Expense", "Procurement", "Refund"], required: true },
            { name: "amount", label: "Amount", type: "number", required: true },
            { name: "description", label: "Description" },
            { name: "subtype", label: "Subtype", type: "select", options: ["", "Sale", "Expense", "Procurement", "Refund"] },
            { name: "expense_type", label: "Expense type", showIf: "subtype=Expense" },
            { name: "supplier_name", label: "Supplier", showIf: "subtype=Procurement" },
            { name: "order_ref", label: "Purchase/order reference", showIf: "subtype=Procurement" },
            { ...common.booking, showIf: "subtype=Refund", required: true },
            { name: "refund_reason", label: "Refund reason", required: true, showIf: "subtype=Refund" },
            common.payment,
            { name: "sale_reference", label: "Sale reference", required: true, showIf: "subtype=Sale" },
        ],
    },
    budgets: {
        title: "Branch budgets",
        subtitle: "Budget allocations by branch and fiscal period.",
        endpoint: "/budgets",
        key: "branch_id",
        canCreate: "budgets.write",
        columns: ["branch_name", "fiscal_period", "budget_amount"],
        fields: [
            common.branch,
            { name: "fiscal_period", label: "Fiscal period (e.g. 2026-Q4)", required: true },
            { name: "budget_amount", label: "Budget amount", type: "number", required: true },
        ],
    },
    consultants: {
        title: "Sales consultants",
        subtitle: "Consultant specialization, availability and targets.",
        endpoint: "/consultants",
        key: "user_id",
        canEdit: "consultants.write",
        editEndpoint: (id) => `/consultants/${id}`,
        columns: ["full_name", "username", "branch_name", "specialization", "availability_status", "sales_target"],
        fields: [],
        editFields: [
            { name: "specialization", label: "Specialization" },
            { name: "sales_target", label: "Sales target", type: "number" },
        ],
        status: { endpoint: (id) => `/consultants/${id}`, method: "PATCH", cap: "consultants.write", options: [] },
        editConsultants: true,
    },
    paymentSummary: {
        title: "Booking payment summary",
        subtitle: "SQL view calculates invoice total, payments received and outstanding amount per booking.",
        endpoint: "/payment-summary",
        key: "booking_id",
        columns: ["booking_id", "customer", "chassis_no", "make", "model_name", "invoice_no", "total_amount", "total_paid", "outstanding", "status"],
        fields: [],
        viewOnly: true,
    },
    users: {
        title: "User management",
        subtitle: "Create employees and assign one of the five database roles. Passwords are hashed before storage.",
        endpoint: "/users",
        key: "user_id",
        canCreate: "users.write",
        canEdit: "users.write",
        editEndpoint: (id) => `/users/${id}`,
        columns: ["user_id", "full_name", "username", "role_name", "branch_name", "email", "phone", "is_active"],
        fields: [
            { name: "full_name", label: "Full name", required: true },
            { name: "username", label: "Username", required: true },
            { name: "password", label: "Temporary password", type: "password", required: true },
            { name: "email", label: "Email", type: "email" },
            { name: "phone", label: "Phone" },
            common.role,
            common.branch,
            common.workshop,
            { name: "specialization", label: "Consultant specialization" },
            { name: "sales_target", label: "Sales target", type: "number" },
        ],
        editFields: [
            { name: "full_name", label: "Full name", required: true },
            { name: "username", label: "Username", required: true },
            { name: "email", label: "Email", type: "email" },
            { name: "phone", label: "Phone" },
            common.role,
            common.branch,
            common.workshop,
            { name: "specialization", label: "Consultant specialization" },
            { name: "sales_target", label: "Sales target", type: "number" },
        ],
        status: { endpoint: (id) => `/users/${id}/status`, method: "PATCH", options: ["Active", "Inactive"], cap: "users.write" },
    },
    parts: {
        title: "Parts table",
        subtitle: "Dedicated Part subtype records linked to inventory catalogue items.",
        endpoint: "/parts",
        key: "item_id",
        columns: ["item_id", "sku", "item_name", "unit_price", "part_category"],
        fields: [],
        viewOnly: true,
    },
    accessories: {
        title: "Accessories table",
        subtitle: "Dedicated Accessory subtype records linked to inventory catalogue items.",
        endpoint: "/accessories",
        key: "item_id",
        columns: ["item_id", "sku", "item_name", "unit_price", "accessory_category"],
        fields: [],
        viewOnly: true,
    },
    approvalhistory: {
        title: "Approval decision history",
        subtitle: "Decision steps, decision-maker, remarks and timestamps from Approval_History.",
        endpoint: "/approval-history",
        key: "approval_id",
        columns: ["approval_id", "step_no", "request_type", "approval_status", "decision", "decision_by", "decided_at", "remarks", "requester"],
        fields: [],
        viewOnly: true,
    },
    rolecatalog: {
        title: "Role table",
        subtitle: "Role definitions stored in the Role master table.",
        endpoint: "/roles/detail",
        key: "role_id",
        columns: ["role_id", "role_name", "description"],
        fields: [],
        viewOnly: true,
    },
    permissioncatalog: {
        title: "Permission table",
        subtitle: "Permission definitions stored in the Permission master table.",
        endpoint: "/permissions/detail",
        key: "permission_id",
        columns: ["permission_id", "permission_name", "description"],
        fields: [],
        viewOnly: true,
    },
    branches: {
        title: "Showroom branches",
        subtitle: "Branch master records used for vehicles, customers, workshop locations, budgets and financial transactions.",
        endpoint: "/branches/detail",
        key: "branch_id",
        columns: ["branch_id", "branch_name", "city", "address", "phone"],
        fields: [],
        viewOnly: true,
    },
    newvehicles: {
        title: "New vehicle records",
        subtitle: "Subtype table for new vehicles, including warranty duration.",
        endpoint: "/new-vehicles",
        key: "vehicle_id",
        columns: ["vehicle_id", "chassis_no", "make", "model_name", "variant", "colour", "status", "warranty_months"],
        fields: [],
        viewOnly: true,
    },
    usedvehicles: {
        title: "Used vehicle records",
        subtitle: "Subtype table for used vehicles, including odometer, trade-in valuation and date.",
        endpoint: "/used-vehicles",
        key: "vehicle_id",
        columns: ["vehicle_id", "chassis_no", "make", "model_name", "variant", "colour", "status", "odometer_km", "trade_in_value", "trade_in_date"],
        fields: [],
        viewOnly: true,
    },
    inquiryhistory: {
        title: "Inquiry status history",
        subtitle: "History of status changes recorded in Inquiry_Status_History.",
        endpoint: "/inquiry-history",
        key: "inquiry_id",
        columns: ["inquiry_id", "status_seq", "customer", "make", "model_name", "old_status", "new_status", "changed_at"],
        fields: [],
        viewOnly: true,
    },
    leases: {
        title: "Bank / lease payment subtype",
        subtitle: "Bank information, lease references and terms linked to payment records.",
        endpoint: "/lease-payments",
        key: "payment_id",
        columns: [
            "payment_id",
            "booking_id",
            "customer",
            "payment_method",
            "amount",
            "payment_date",
            "bank_name",
            "lease_reference",
            "lease_term_months",
        ],
        fields: [],
        viewOnly: true,
    },
    installments: {
        title: "Installment payment subtype",
        subtitle: "Installment number and due date attached to payments.",
        endpoint: "/installments",
        key: "payment_id",
        columns: ["payment_id", "booking_id", "customer", "payment_method", "amount", "payment_date", "installment_no", "due_date"],
        fields: [],
        viewOnly: true,
    },
    saletypes: {
        title: "Sale transaction subtype",
        subtitle: "Sale transaction references linked to the financial ledger and payment record.",
        endpoint: "/sale-subtypes",
        key: "transaction_id",
        columns: ["transaction_id", "payment_id", "sale_reference", "branch_id", "category", "amount", "transaction_date", "payment_method"],
        fields: [],
        viewOnly: true,
    },
    expenses: {
        title: "Expense subtype records",
        subtitle: "Expense categories linked to Financial_Transaction.",
        endpoint: "/expense-subtypes",
        key: "transaction_id",
        columns: ["transaction_id", "expense_type", "branch_name", "amount", "transaction_date", "description"],
        fields: [],
        viewOnly: true,
    },
    procurement: {
        title: "Procurement subtype records",
        subtitle: "Supplier, order reference and procurement amounts linked to the financial ledger.",
        endpoint: "/procurement-subtypes",
        key: "transaction_id",
        columns: ["transaction_id", "supplier_name", "order_ref", "branch_name", "amount", "transaction_date", "description"],
        fields: [],
        viewOnly: true,
    },
    refunds: {
        title: "Refund subtype records",
        subtitle: "Refund reason and booking context linked to the financial transaction.",
        endpoint: "/refund-subtypes",
        key: "transaction_id",
        columns: ["transaction_id", "booking_id", "customer", "refund_reason", "branch_name", "amount", "transaction_date", "description"],
        fields: [],
        viewOnly: true,
    },
    discountrequests: {
        title: "Discount approval requests",
        subtitle: "Discount requests linked to bookings and their approval status.",
        endpoint: "/discount-requests",
        key: "approval_id",
        canCreate: "bookings.write",
        columns: ["approval_id", "booking_id", "customer", "requested_discount", "status", "requested_at", "requester"],
        fields: [
            common.booking,
            { name: "requested_discount", label: "Requested discount", type: "number", required: true },
            { name: "remarks", label: "Request remarks" },
        ],
    },
    transferrequests: {
        title: "Transfer approval requests",
        subtitle: "Transfer approval linkage, requester, destination and approval status.",
        endpoint: "/transfer-requests",
        key: "approval_id",
        columns: [
            "approval_id",
            "transfer_id",
            "remarks",
            "approval_status",
            "requester",
            "vehicle_id",
            "chassis_no",
            "from_branch_id",
            "to_branch_id",
            "transfer_status",
            "requested_at",
        ],
        fields: [],
        viewOnly: true,
    },
    financialrequests: {
        title: "Financial approval requests",
        subtitle: "Financial Request records joined with approval state and transaction details.",
        endpoint: "/financial-requests",
        key: "approval_id",
        canCreate: "finance.write",
        columns: [
            "approval_id",
            "transaction_id",
            "request_amount",
            "approval_status",
            "requester",
            "category",
            "amount",
            "transaction_date",
            "description",
        ],
        fields: [
            common.financialTransaction,
            { name: "request_amount", label: "Requested amount", type: "number", required: true },
            { name: "remarks", label: "Request remarks" },
        ],
    },
    workshopmanagers: {
        title: "Workshop manager assignments",
        subtitle: "Workshop_Manager user assignments and branch workshop details.",
        endpoint: "/workshop-managers",
        key: "user_id",
        columns: ["user_id", "full_name", "username", "workshop_id", "workshop_name", "branch_name"],
        fields: [],
        viewOnly: true,
    },
    audit: {
        title: "Audit trail",
        subtitle: "Recent sign-in, creation, updates and decisions recorded in Audit_Log.",
        endpoint: "/audit",
        key: "audit_id",
        columns: ["audit_id", "full_name", "action", "entity_name", "record_id", "old_value", "new_value", "logged_at"],
        fields: [],
        viewOnly: true,
    },
    transactions: {
        title: "Transactions & triggers",
        subtitle: "Live transaction patterns and a safe rollback demonstration against SQL Server.",
        endpoint: "/transactions",
        key: "name",
        columns: ["name", "description"],
        fields: [],
        viewOnly: true,
        transactionActions: true,
    },
};
const lookupEndpoints = ["branches", "models", "customers", "consultants", "vehicles", "inquiries", "bookings", "items", "workshops", "roles"];
function labelFor(field, option) {
    if (!option || typeof option !== "object") return option;
    if (field.labelKey.includes(" + "))
        return field.labelKey
            .split(" + ")
            .map((k) => option[k.trim()] ?? "")
            .filter(Boolean)
            .join(" · ");
    return option[field.labelKey] ?? option[field.value] ?? option.name ?? option.id ?? "";
}
function cellValue(col, value, row) {
    if (value === null || value === undefined || value === "") return "—";
    if (["is_active", "is_warranty", "is_disabled"].includes(col)) return value ? "Yes" : "No";
    if (
        [
            "amount",
            "total_amount",
            "total_paid",
            "outstanding",
            "selling_price",
            "purchase_cost",
            "unit_price",
            "budget_amount",
            "advance_amount",
            "labor_cost",
            "sales_target",
            "booked_revenue",
            "gross_margin",
            "trade_in_value",
            "requested_discount",
            "request_amount",
        ].includes(col)
    )
        return `Rs. ${Number(value).toLocaleString()}`;
    if (col.endsWith("_at") || col.endsWith("_date") || col === "booking_date" || col === "transaction_date") {
        const d = new Date(value);
        return isNaN(d.getTime()) ? String(value) : d.toLocaleString();
    }
    if (col === "status" || col === "stock_status" || col === "priority" || col === "availability_status")
        return <span className={`status-tag ${String(value).toLowerCase().replace(/\s/g, "-")}`}>{value}</span>;
    return String(value);
}
export default function ResourcePage({ page }) {
    const cfg = configs[page];
    const [rows, setRows] = useState([]);
    const [lookups, setLookups] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [modal, setModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState("");
    const caps = JSON.parse(localStorage.getItem("showroom_caps") || "[]");
    const canCreate = cfg.canCreate && (caps.includes("*") || caps.includes(cfg.canCreate));
    const canEdit = cfg.canEdit && (caps.includes("*") || caps.includes(cfg.canEdit));
    async function load() {
        setLoading(true);
        setError("");
        try {
            const data = await api(cfg.endpoint);
            setRows(page === "transactions" ? data?.examples || [] : Array.isArray(data) ? data : []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        load();
        if (cfg.fields?.some((f) => f.from)) {
            Promise.all(
                [...new Set(cfg.fields.filter((f) => f.from).map((f) => f.from))].map(async (key) => [
                    key,
                    await api(key === "availableVehicles" ? "/available-vehicles" : `/${key}`).catch(() => []),
                ]),
            ).then((entries) => setLookups(Object.fromEntries(entries)));
        }
    }, [page]);
    const filtered = useMemo(() => rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search.toLowerCase())), [rows, search]);
    async function submit(e) {
        e.preventDefault();
        setSaving(true);
        setToast("");
        try {
            let body = { ...form };
            if (page === "users" && body.role_id) body.role_id = Number(body.role_id);
            const result = await api(editing ? cfg.editEndpoint(editing[cfg.key]) : cfg.endpoint, {
                method: editing ? "PATCH" : "POST",
                body: JSON.stringify(body),
            });
            setModal(false);
            setEditing(null);
            setForm({});
            let feedback = editing ? "Record updated." : result?.id ? `Saved record #${result.id}.` : "Record saved.";
            if (page === "bookings" && result?.trigger)
                feedback = `Booking #${result.id} created. SQL trigger ${result.trigger} reserved the vehicle.`;
            if (page === "payments" && result?.financialTransactionId)
                feedback = `Payment #${result.id} saved. Financial ledger transaction #${result.financialTransactionId} was created atomically.`;
            if (page === "jobparts" && result?.stockDeducted) feedback = `Part issue recorded. Trigger ${result.trigger} deducted stock.`;
            if (page === "servicejobs" && form.bay_no) feedback = `Service job #${result.id} created and bay marked Occupied in a transaction.`;
            setToast(feedback);
            await load();
        } catch (e) {
            setToast(e.message);
        } finally {
            setSaving(false);
        }
    }
    async function changeStatus(row, value) {
        try {
            let body = { status: value };
            if (page === "inquiries") body = { status: value, priority: row.priority, consultant_id: row.consultant_id };
            else if (page === "users") body = { is_active: value === "Active" };
            else if (page === "consultants")
                body = { availability_status: value, specialization: row.specialization, sales_target: row.sales_target };
            else if (page === "bays") body = { status: value };
            else if (page === "servicejobs")
                body = { status: value, priority: row.priority, due_date: row.due_date, labor_cost: row.labor_cost, bay_no: row.bay_no };
            await api(typeof cfg.status.endpoint === "function" ? cfg.status.endpoint(page === "bays" ? row : row[cfg.key]) : cfg.status.endpoint, {
                method: cfg.status.method || "PATCH",
                body: JSON.stringify(body),
            });
            setToast("Status updated.");
            await load();
        } catch (e) {
            setToast(e.message);
        }
    }
    async function adjustStock(row) {
        const qty = window.prompt(`Set on-hand quantity for ${row.item_name}:`, String(row.quantity_on_hand));
        if (qty === null || !Number.isFinite(Number(qty)) || Number(qty) < 0) return;
        try {
            await api("/stock", {
                method: "PATCH",
                body: JSON.stringify({
                    branch_id: row.branch_id,
                    item_id: row.item_id,
                    quantity: Number(qty),
                    reorder_level: Number(row.reorder_level || 0),
                }),
            });
            setToast("Stock level updated.");
            load();
        } catch (e) {
            setToast(e.message);
        }
    }
    async function receipt(row) {
        const qty = window.prompt(`Receive stock for ${row.item_name}. Quantity to add:`);
        if (qty === null || !Number(qty) || Number(qty) <= 0) return;
        try {
            await api("/stock/receipts", {
                method: "POST",
                body: JSON.stringify({
                    branch_id: row.branch_id,
                    item_id: row.item_id,
                    quantity: Number(qty),
                    reorder_level: Number(row.reorder_level || 0),
                }),
            });
            setToast("Stock receipt recorded.");
            load();
        } catch (e) {
            setToast(e.message);
        }
    }
    function startEdit(row) {
        setEditing(row);
        setForm(Object.fromEntries((cfg.editFields || []).map((f) => [f.name, row[f.name] ?? (f.name === "branch_id" ? row.branch_id : "")])));
        setModal(true);
    }
    async function rollbackDemo() {
        const bookingId = window.prompt("Booking ID to use for rollback demo (default 1):", "1");
        if (bookingId === null) return;
        try {
            const result = await api("/transactions/rollback-demo", { method: "POST", body: JSON.stringify({ booking_id: Number(bookingId || 1) }) });
            setToast(`${result.message} In-transaction rows: ${result.insideTransaction}; after rollback: ${result.afterRollback}.`);
        } catch (e) {
            setToast(e.message);
        }
    }
    async function paymentInvoiceDemo() {
        const bookingId = window.prompt("Booking ID for the atomic Payment + Invoice transaction:", "1");
        if (!bookingId) return;
        const paymentAmount = window.prompt("Payment amount (Rs.):", "1000");
        if (!paymentAmount) return;
        const invoiceNo = window.prompt("Invoice number:", `INV-TX-${Date.now()}`);
        if (!invoiceNo) return;
        const invoiceTotal = window.prompt("Invoice total (Rs.):", "5000");
        if (!invoiceTotal) return;
        const paymentMethod =
            window.prompt("Payment method (Cash, Bank Transfer, Card, Bank Lease, Installment):", "Bank Transfer") || "Bank Transfer";
        let extra = {};
        if (paymentMethod === "Bank Lease") {
            extra.bank_name = window.prompt("Bank name:", "Bank");
            if (!extra.bank_name) return;
        }
        if (paymentMethod === "Installment") {
            extra.due_date = window.prompt("Installment due date (YYYY-MM-DD):", "2026-12-01");
            if (!extra.due_date) return;
        }
        try {
            const result = await api("/transactions/payment-invoice", {
                method: "POST",
                body: JSON.stringify({
                    booking_id: Number(bookingId),
                    payment_amount: Number(paymentAmount),
                    invoice_no: invoiceNo,
                    invoice_total: Number(invoiceTotal),
                    payment_method: paymentMethod,
                    ...extra,
                }),
            });
            setToast(
                `Atomic transaction committed. Payment #${result.paymentId}; ledger #${result.financialTransactionId}; invoice #${result.invoiceId}.`,
            );
            await load();
        } catch (e) {
            setToast(e.message);
        }
    }
    async function runTriggerDemo(kind) {
        try {
            const result = await api(`/transactions/trigger-demo/${kind}`, { method: "POST", body: JSON.stringify({}) });
            setToast(result.message);
        } catch (e) {
            setToast(e.message);
        }
    }
    const visibleColumns = cfg.columns;
    return (
        <div className="resource-page">
            <div className="page-heading">
                <div>
                    <div className="overline">OPERATIONS / RECORDS</div>
                    <h1>{cfg.title}</h1>
                    <p>{cfg.subtitle}</p>
                </div>
                <div className="page-actions">
                    <button className="btn-secondary" onClick={load}>
                        <RefreshCw size={16} /> Refresh
                    </button>
                    {canCreate && (
                        <button
                            className="btn-primary"
                            onClick={() => {
                                setForm({});
                                setEditing(null);
                                setModal(true);
                            }}
                        >
                            <Plus size={16} /> New record
                        </button>
                    )}
                </div>
            </div>
            {toast && (
                <div className="toast">
                    <Activity size={15} />
                    <span>{toast}</span>
                    <button onClick={() => setToast("")}>
                        <X size={14} />
                    </button>
                </div>
            )}
            {error && <div className="error-panel">{error}</div>}
            {cfg.transactionActions && (
                <div className="transaction-lab">
                    <div className="lab-icon">
                        <ShieldCheck size={23} />
                    </div>
                    <div>
                        <h3>Transaction safety lab</h3>
                        <p>
                            Run a safe test insert inside a transaction, then ROLLBACK. It should exist inside the transaction and be absent after
                            rollback.
                        </p>
                    </div>
                    <div className="transaction-demo-buttons">
                        <button className="btn-secondary" onClick={rollbackDemo}>
                            Rollback proof
                        </button>
                        <button className="btn-secondary" onClick={paymentInvoiceDemo}>
                            Payment + invoice transaction
                        </button>
                        <button className="btn-secondary" onClick={() => runTriggerDemo("reservation")}>
                            Booking trigger test
                        </button>
                        <button className="btn-secondary" onClick={() => runTriggerDemo("audit")}>
                            Financial audit trigger test
                        </button>
                        <button className="btn-secondary" onClick={() => runTriggerDemo("negative-stock")}>
                            Negative stock trigger test
                        </button>
                    </div>
                    <div className="transaction-links">
                        <a href="/bookings">Booking transaction</a>
                        <a href="/payments">Payment transaction</a>
                        <a href="/workshop/parts-issues">Stock issue transaction</a>
                        <a href="/transfers">Transfer transaction</a>
                    </div>
                </div>
            )}
            <div className="table-panel">
                <div className="table-toolbar">
                    <div className="search-field">
                        <Search size={16} />
                        <input placeholder="Search across records…" value={search} onChange={(e) => setSearch(e.target.value)} />
                    </div>
                    <div className="toolbar-meta">
                        {filtered.length.toLocaleString()} records{loading && " · loading"}
                    </div>
                    <button className="icon-btn" onClick={load} title="Reload">
                        <RefreshCw size={16} />
                    </button>
                </div>
                {loading ? (
                    <div className="table-state">Loading data from SQL Server…</div>
                ) : filtered.length === 0 ? (
                    <div className="table-state">No matching records found.</div>
                ) : (
                    <div className="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    {visibleColumns.map((col) => (
                                        <th key={col}>{col.replaceAll("_", " ")}</th>
                                    ))}
                                    {cfg.status && <th>Workflow action</th>}
                                    {cfg.stockActions && <th>Stock action</th>}
                                    {canEdit && <th>Edit</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((row, i) => (
                                    <tr
                                        key={
                                            page === "stock"
                                                ? `${row.branch_id}-${row.item_id}`
                                                : page === "inquiryhistory"
                                                  ? `${row.inquiry_id}-${row.status_seq}`
                                                  : page === "approvalhistory"
                                                    ? `${row.approval_id}-${row.step_no}`
                                                    : (row[cfg.key] ?? i)
                                        }
                                    >
                                        {visibleColumns.map((col) => (
                                            <td key={col}>{cellValue(col, row[col], row)}</td>
                                        ))}
                                        {cfg.status && (
                                            <td>
                                                <select
                                                    className="row-select"
                                                    value={
                                                        page === "users"
                                                            ? row.is_active
                                                                ? "Active"
                                                                : "Inactive"
                                                            : page === "stock"
                                                              ? row.quantity_on_hand
                                                              : page === "consultants"
                                                                ? row.availability_status
                                                                : page === "bays"
                                                                  ? row.status
                                                                  : page === "servicejobs"
                                                                    ? row.status
                                                                    : row.status || ""
                                                    }
                                                    onChange={(e) => changeStatus(row, e.target.value)}
                                                    disabled={
                                                        (!caps.includes("*") && !caps.includes(cfg.status.cap)) ||
                                                        (page === "approvals" && row.status !== "Pending")
                                                    }
                                                >
                                                    {(page === "users"
                                                        ? ["Active", "Inactive"]
                                                        : page === "consultants"
                                                          ? ["Available", "Assigned", "Unavailable"]
                                                          : page === "bays"
                                                            ? ["Available", "Occupied", "Maintenance"]
                                                            : page === "servicejobs"
                                                              ? ["Open", "In Progress", "Waiting Parts", "Completed", "Closed"]
                                                              : page === "bookings"
                                                                ? {
                                                                      Pending: ["Pending", "Confirmed", "Cancelled"],
                                                                      Confirmed: ["Confirmed", "Sold", "Cancelled"],
                                                                      Sold: ["Sold", "Delivered"],
                                                                      Delivered: ["Delivered"],
                                                                      Cancelled: ["Cancelled"],
                                                                  }[row.status] || [row.status]
                                                                : page === "transfers"
                                                                  ? row.status === "Approved"
                                                                      ? ["Approved", "Completed", "Cancelled"]
                                                                      : row.status === "Requested"
                                                                        ? ["Requested", "Cancelled"]
                                                                        : [row.status]
                                                                  : [
                                                                        ...(cfg.status.options.includes(row.status) ? [] : [row.status]),
                                                                        ...cfg.status.options,
                                                                    ]
                                                    ).map((opt) => (
                                                        <option key={opt} value={opt}>
                                                            {opt}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                        )}
                                        {cfg.stockActions && (
                                            <td className="action-buttons">
                                                <button
                                                    className="small-action"
                                                    onClick={() => adjustStock(row)}
                                                    disabled={!caps.includes("*") && !caps.includes("stock.write")}
                                                >
                                                    Adjust
                                                </button>
                                                <button
                                                    className="small-action"
                                                    onClick={() => receipt(row)}
                                                    disabled={!caps.includes("*") && !caps.includes("stock.write")}
                                                >
                                                    <ArrowRightLeft size={14} /> Receive
                                                </button>
                                            </td>
                                        )}
                                        {canEdit && (
                                            <td>
                                                <button className="small-action" onClick={() => startEdit(row)}>
                                                    <Pencil size={14} /> Edit
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            {cfg.transactionActions && (
                <div className="info-cards">
                    <div className="info-card">
                        <span className="info-icon blue">
                            <GitBranchIcon />
                        </span>
                        <h3>Serializable locking</h3>
                        <p>Booking and parts issue APIs use transactions with locking where race conditions or stock conflicts can occur.</p>
                    </div>
                    <div className="info-card">
                        <span className="info-icon green">
                            <ShieldCheck size={18} />
                        </span>
                        <h3>Database triggers</h3>
                        <p>
                            Vehicle reservation, status-rule validation, stock-negative protection, job-part stock deduction and financial audit are
                            handled by SQL triggers.
                        </p>
                    </div>
                    <div className="info-card">
                        <span className="info-icon orange">
                            <Activity size={18} />
                        </span>
                        <h3>Auditability</h3>
                        <p>Application actions and financial trigger events are recorded in Audit_Log.</p>
                    </div>
                </div>
            )}
            {modal && (
                <div className="modal-overlay" onClick={() => setModal(false)}>
                    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-title">
                            <div>
                                <span className="overline">NEW RECORD</span>
                                <h2>{editing ? `Edit record #${editing[cfg.key]}` : `Add to ${cfg.title}`}</h2>
                            </div>
                            <button
                                className="icon-btn"
                                onClick={() => {
                                    setModal(false);
                                    setEditing(null);
                                }}
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={submit} className="modal-form">
                            {(editing ? cfg.editFields || [] : cfg.fields).map((f) => {
                                if (f.showIf) {
                                    const [k, v] = f.showIf.split("=");
                                    if (form[k] !== v) return null;
                                }
                                return (
                                    <label className={f.type === "checkbox" ? "checkbox-label" : "form-field"} key={f.name}>
                                        {f.type === "checkbox" ? (
                                            <>
                                                <input
                                                    type="checkbox"
                                                    checked={!!form[f.name]}
                                                    onChange={(e) => setForm({ ...form, [f.name]: e.target.checked })}
                                                />
                                                {f.label}
                                            </>
                                        ) : (
                                            <>
                                                {f.label}
                                                {f.required && <span className="required"> *</span>}
                                                {f.type === "select" ? (
                                                    <select
                                                        required={f.required}
                                                        value={form[f.name] ?? ""}
                                                        onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                                                    >
                                                        <option value="">Select…</option>
                                                        {(f.options || lookups[f.from] || []).map((o, j) => (
                                                            <option key={o[f.value] ?? j} value={o[f.value] ?? o}>
                                                                {f.options ? o : labelFor(f, o)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input
                                                        type={f.type || "text"}
                                                        required={f.required}
                                                        value={form[f.name] ?? ""}
                                                        onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                                                        placeholder={f.label}
                                                    />
                                                )}
                                            </>
                                        )}
                                    </label>
                                );
                            })}
                            <div className="form-footer">
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => {
                                        setModal(false);
                                        setEditing(null);
                                    }}
                                >
                                    Cancel
                                </button>
                                <button className="btn-primary" disabled={saving}>
                                    {saving ? "Saving…" : editing ? "Save changes" : "Save record"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
function GitBranchIcon() {
    return <FilePlus2 size={18} />;
}
