import { Outlet, NavLink, useLocation } from "react-router-dom";
import {
    LayoutDashboard,
    Car,
    Users,
    MessagesSquare,
    CalendarCheck,
    ClipboardList,
    FileText,
    CreditCard,
    Boxes,
    Wrench,
    Factory,
    Gauge,
    Package,
    ArrowLeftRight,
    ClipboardCheck,
    Wallet,
    BarChart3,
    Database,
    GitBranch,
    ShieldCheck,
    UserCog,
    ScrollText,
    LogOut,
    ChevronRight,
    CircleDot,
} from "lucide-react";

const groups = [
    { label: "WORKSPACE", items: [{ label: "Dashboard", to: "/", icon: LayoutDashboard }] },
    {
        label: "CUSTOMER & SALES",
        items: [
            { label: "Vehicles", to: "/vehicles", icon: Car, cap: "vehicles.read" },
            { label: "Vehicle Models", to: "/models", icon: Gauge, cap: "models.read" },
            { label: "New Vehicle Subtype", to: "/vehicle-types/new", icon: Car, cap: "vehicles.read" },
            { label: "Used Vehicle Subtype", to: "/vehicle-types/used", icon: Car, cap: "vehicles.read" },
            { label: "Customers", to: "/customers", icon: Users, cap: "customers.read" },
            { label: "Inquiries", to: "/inquiries", icon: MessagesSquare, cap: "inquiries.read" },
            { label: "Inquiry Status History", to: "/inquiry-history", icon: ScrollText, cap: "inquiries.read" },
            { label: "Test Drives", to: "/test-drives", icon: ClipboardList, cap: "testdrives.read" },
            { label: "Bookings", to: "/bookings", icon: CalendarCheck, cap: "bookings.read" },
            { label: "Invoices", to: "/invoices", icon: FileText, cap: "invoices.read" },
            { label: "Payments", to: "/payments", icon: CreditCard, cap: "payments.read" },
            { label: "Consultants", to: "/consultants", icon: Users, cap: "consultants.read" },
        ],
    },
    {
        label: "INVENTORY",
        items: [
            { label: "Item Catalogue", to: "/inventory/items", icon: Package, cap: "items.read" },
            { label: "Parts table", to: "/inventory/parts", icon: Package, cap: "items.read" },
            { label: "Accessories table", to: "/inventory/accessories", icon: Package, cap: "items.read" },
            { label: "Branch Stock", to: "/inventory/stock", icon: Boxes, cap: "stock.read" },
            { label: "Transfers", to: "/transfers", icon: ArrowLeftRight, cap: "transfers.read" },
        ],
    },
    {
        label: "WORKSHOP",
        items: [
            { label: "Workshops", to: "/workshops", icon: Factory, cap: "workshops.read" },
            { label: "Workshop Managers", to: "/workshop/managers", icon: Users, cap: "workshops.read" },
            { label: "Service Bays", to: "/workshop/bays", icon: Gauge, cap: "bays.read" },
            { label: "Service Jobs", to: "/workshop/jobs", icon: Wrench, cap: "service.read" },
            { label: "Parts Issued", to: "/workshop/parts-issues", icon: Package, cap: "jobparts.read" },
        ],
    },
    {
        label: "FINANCE",
        items: [
            { label: "Transaction Ledger", to: "/finance/ledger", icon: Wallet, cap: "finance.read" },
            { label: "Budgets", to: "/finance/budgets", icon: BarChart3, cap: "budgets.read" },
            { label: "Payment Summary", to: "/finance/payment-summary", icon: CreditCard, cap: "finance.read" },
            { label: "Bank / Lease", to: "/finance/leases", icon: CreditCard, cap: "payments.read" },
            { label: "Installments", to: "/finance/installments", icon: CreditCard, cap: "payments.read" },
            { label: "Sales Subtype", to: "/finance/sales-subtypes", icon: FileText, cap: "finance.read" },
            { label: "Expenses", to: "/finance/expenses", icon: Wallet, cap: "finance.read" },
            { label: "Procurement", to: "/finance/procurement", icon: Package, cap: "finance.read" },
            { label: "Refunds", to: "/finance/refunds", icon: Wallet, cap: "finance.read" },
            { label: "Approvals", to: "/approvals", icon: ClipboardCheck, cap: "approvals.read" },
            { label: "Discount Requests", to: "/approval/discounts", icon: ClipboardCheck, cap: "bookings.write" },
            { label: "Transfer Requests", to: "/approval/transfers", icon: ClipboardCheck, cap: "transfers.read" },
            { label: "Financial Requests", to: "/approval/financial", icon: ClipboardCheck, cap: "finance.read" },
            { label: "Approval History", to: "/finance/approval-history", icon: ScrollText, cap: "approvals.read" },
        ],
    },
    {
        label: "REPORTING & DATABASE",
        items: [
            { label: "MIS Reports", to: "/reports", icon: BarChart3, cap: "reports.read" },
            { label: "SQL Views / Indexes", to: "/database", icon: Database, cap: "admin" },
            { label: "Branches", to: "/branches", icon: Factory, cap: "admin" },
            { label: "Transactions & Triggers", to: "/transactions", icon: GitBranch, cap: "admin" },
        ],
    },
    {
        label: "ADMINISTRATION",
        items: [
            { label: "User Management", to: "/admin/users", icon: UserCog, cap: "admin" },
            { label: "Roles & Permissions", to: "/admin/roles", icon: ShieldCheck, cap: "admin" },
            { label: "Role Catalogue", to: "/admin/role-catalog", icon: ShieldCheck, cap: "admin" },
            { label: "Permission Catalogue", to: "/admin/permission-catalog", icon: ShieldCheck, cap: "admin" },
            { label: "Audit Trail", to: "/admin/audit", icon: ScrollText, cap: "admin" },
        ],
    },
];
const titleByPath = Object.fromEntries(groups.flatMap((g) => g.items.map((i) => [i.to, i.label])));
export default function Shell({ user, capabilities = [], permissions = [], onSignOut }) {
    const location = useLocation();
    const allowed = (cap) => !cap || capabilities.includes("*") || capabilities.includes(cap) || (cap === "admin" && capabilities.includes("admin"));
    const title = titleByPath[location.pathname] || "SmartShowroom";
    const roleColor =
        user?.role === "Administrator"
            ? "admin"
            : user?.role === "Finance Officer"
              ? "finance"
              : user?.role === "Workshop Manager"
                ? "workshop"
                : user?.role === "Inventory Manager"
                  ? "inventory"
                  : "sales";
    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="brand">
                    <span className="brand-logo">
                        <Car size={22} />
                    </span>
                    <div>
                        <b>SmartShowroom</b>
                        <small>Enterprise MIS</small>
                    </div>
                </div>
                <div className="branch-chip">
                    <CircleDot size={13} />
                    <span>{user.branchName || "All branches"}</span>
                </div>
                <div className="nav-scroll">
                    {groups.map((group) => (
                        <section className="nav-group" key={group.label}>
                            <div className="nav-label">{group.label}</div>
                            {group.items
                                .filter((item) => allowed(item.cap))
                                .map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <NavLink
                                            to={item.to}
                                            end={item.to === "/"}
                                            key={item.to}
                                            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                                        >
                                            <Icon size={17} />
                                            <span>{item.label}</span>
                                            {location.pathname === item.to && <ChevronRight size={14} className="nav-active-arrow" />}
                                        </NavLink>
                                    );
                                })}
                        </section>
                    ))}
                </div>
                <div className="sidebar-bottom">
                    <div className="user-profile">
                        <span className="avatar">
                            {(user.name || "U")
                                .split(" ")
                                .map((w) => w[0])
                                .slice(0, 2)
                                .join("")}
                        </span>
                        <div className="user-info">
                            <b>{user.name}</b>
                            <small>{user.role}</small>
                        </div>
                        <button title="Sign out" className="signout" onClick={onSignOut}>
                            <LogOut size={16} />
                        </button>
                    </div>
                </div>
            </aside>
            <main className="main-area">
                <header className="topbar">
                    <div className="breadcrumbs">
                        <span>Workspace</span>
                        <ChevronRight size={14} />
                        <strong>{title}</strong>
                    </div>
                    <div className="topbar-right">
                        <span className="system-pill">
                            <span className="pulse-dot" /> System online
                        </span>
                        <span className={`role-badge ${roleColor}`}>{user.role}</span>
                    </div>
                </header>
                <div className="content-area">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
