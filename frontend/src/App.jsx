import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { api } from "./lib/api.js";
import Login from "./pages/Login.jsx";
import Shell from "./components/Shell.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import ResourcePage from "./pages/ResourcePage.jsx";
import InsightsPage from "./pages/InsightsPage.jsx";
import DatabasePage from "./pages/DatabasePage.jsx";
import RBACPage from "./pages/RBACPage.jsx";

function Protected({ caps, children }) {
    const userCaps = caps || [];
    const allowed = userCaps.includes("*") || userCaps.some((c) => c === "admin");
    return allowed ? children : <Navigate to="/" replace />;
}
function CapProtected({ cap, caps, children }) {
    const userCaps = caps || [];
    return userCaps.includes("*") || userCaps.includes(cap) ? children : <Navigate to="/" replace />;
}
export default function App() {
    const [user, setUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("showroom_user"));
        } catch {
            return null;
        }
    });
    const [caps, setCaps] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("showroom_caps") || "[]");
        } catch {
            return [];
        }
    });
    const [permissions, setPermissions] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("showroom_permissions") || "[]");
        } catch {
            return [];
        }
    });
    const [loading, setLoading] = useState(Boolean(user));
    useEffect(() => {
        if (!user) return;
        api("/auth/me")
            .then((r) => {
                setUser(r.user);
                setCaps(r.capabilities || r.user.capabilities || []);
                setPermissions(r.permissions || r.user.permissions || []);
                if (r.token) localStorage.setItem("showroom_token", r.token);
                localStorage.setItem("showroom_user", JSON.stringify(r.user));
                localStorage.setItem("showroom_caps", JSON.stringify(r.capabilities || r.user.capabilities || []));
                localStorage.setItem("showroom_permissions", JSON.stringify(r.permissions || r.user.permissions || []));
            })
            .catch(() => {
                localStorage.removeItem("showroom_token");
                localStorage.removeItem("showroom_user");
                localStorage.removeItem("showroom_caps");
                localStorage.removeItem("showroom_permissions");
                setUser(null);
                setCaps([]);
            })
            .finally(() => setLoading(false));
    }, []);
    const signIn = (payload) => {
        setUser(payload.user);
        setCaps(payload.capabilities || payload.user.capabilities || []);
        setPermissions(payload.permissions || []);
        localStorage.setItem("showroom_token", payload.token);
        localStorage.setItem("showroom_user", JSON.stringify(payload.user));
        localStorage.setItem("showroom_caps", JSON.stringify(payload.capabilities || payload.user.capabilities || []));
        localStorage.setItem("showroom_permissions", JSON.stringify(payload.permissions || []));
    };
    const signOut = () => {
        ["showroom_token", "showroom_user", "showroom_caps", "showroom_permissions"].forEach((k) => localStorage.removeItem(k));
        setUser(null);
        setCaps([]);
        setPermissions([]);
    };
    if (loading)
        return (
            <div className="loading-screen">
                <span className="loading-mark">SS</span>
                <span>Loading showroom workspace…</span>
            </div>
        );
    return (
        <Routes>
            <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onLogin={signIn} />} />
            <Route
                path="/"
                element={
                    user ? <Shell user={user} capabilities={caps} permissions={permissions} onSignOut={signOut} /> : <Navigate to="/login" replace />
                }
            >
                <Route index element={<Dashboard user={user} capabilities={caps} />} />
                <Route
                    path="inventory/parts"
                    element={
                        <CapProtected cap="items.read" caps={caps}>
                            <ResourcePage page="parts" />
                        </CapProtected>
                    }
                />
                <Route
                    path="inventory/accessories"
                    element={
                        <CapProtected cap="items.read" caps={caps}>
                            <ResourcePage page="accessories" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/approval-history"
                    element={
                        <CapProtected cap="approvals.read" caps={caps}>
                            <ResourcePage page="approvalhistory" />
                        </CapProtected>
                    }
                />
                <Route
                    path="admin/role-catalog"
                    element={
                        <Protected caps={caps}>
                            <ResourcePage page="rolecatalog" />
                        </Protected>
                    }
                />
                <Route
                    path="admin/permission-catalog"
                    element={
                        <Protected caps={caps}>
                            <ResourcePage page="permissioncatalog" />
                        </Protected>
                    }
                />
                <Route
                    path="branches"
                    element={
                        <Protected caps={caps}>
                            <ResourcePage page="branches" />
                        </Protected>
                    }
                />
                <Route
                    path="vehicle-types/new"
                    element={
                        <CapProtected cap="vehicles.read" caps={caps}>
                            <ResourcePage page="newvehicles" />
                        </CapProtected>
                    }
                />
                <Route
                    path="vehicle-types/used"
                    element={
                        <CapProtected cap="vehicles.read" caps={caps}>
                            <ResourcePage page="usedvehicles" />
                        </CapProtected>
                    }
                />
                <Route
                    path="inquiry-history"
                    element={
                        <CapProtected cap="inquiries.read" caps={caps}>
                            <ResourcePage page="inquiryhistory" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/leases"
                    element={
                        <CapProtected cap="payments.read" caps={caps}>
                            <ResourcePage page="leases" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/installments"
                    element={
                        <CapProtected cap="payments.read" caps={caps}>
                            <ResourcePage page="installments" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/sales-subtypes"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="saletypes" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/expenses"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="expenses" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/procurement"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="procurement" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/refunds"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="refunds" />
                        </CapProtected>
                    }
                />
                <Route
                    path="approval/discounts"
                    element={
                        <CapProtected cap="bookings.write" caps={caps}>
                            <ResourcePage page="discountrequests" />
                        </CapProtected>
                    }
                />
                <Route
                    path="approval/transfers"
                    element={
                        <CapProtected cap="transfers.read" caps={caps}>
                            <ResourcePage page="transferrequests" />
                        </CapProtected>
                    }
                />
                <Route
                    path="approval/financial"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="financialrequests" />
                        </CapProtected>
                    }
                />
                <Route
                    path="workshop/managers"
                    element={
                        <CapProtected cap="workshops.read" caps={caps}>
                            <ResourcePage page="workshopmanagers" />
                        </CapProtected>
                    }
                />
                <Route
                    path="vehicles"
                    element={
                        <CapProtected cap="vehicles.read" caps={caps}>
                            <ResourcePage page="vehicles" />
                        </CapProtected>
                    }
                />
                <Route
                    path="models"
                    element={
                        <CapProtected cap="models.read" caps={caps}>
                            <ResourcePage page="models" />
                        </CapProtected>
                    }
                />
                <Route
                    path="customers"
                    element={
                        <CapProtected cap="customers.read" caps={caps}>
                            <ResourcePage page="customers" />
                        </CapProtected>
                    }
                />
                <Route
                    path="inquiries"
                    element={
                        <CapProtected cap="inquiries.read" caps={caps}>
                            <ResourcePage page="inquiries" />
                        </CapProtected>
                    }
                />
                <Route
                    path="test-drives"
                    element={
                        <CapProtected cap="testdrives.read" caps={caps}>
                            <ResourcePage page="testdrives" />
                        </CapProtected>
                    }
                />
                <Route
                    path="bookings"
                    element={
                        <CapProtected cap="bookings.read" caps={caps}>
                            <ResourcePage page="bookings" />
                        </CapProtected>
                    }
                />
                <Route
                    path="invoices"
                    element={
                        <CapProtected cap="invoices.read" caps={caps}>
                            <ResourcePage page="invoices" />
                        </CapProtected>
                    }
                />
                <Route
                    path="payments"
                    element={
                        <CapProtected cap="payments.read" caps={caps}>
                            <ResourcePage page="payments" />
                        </CapProtected>
                    }
                />
                <Route
                    path="inventory/items"
                    element={
                        <CapProtected cap="items.read" caps={caps}>
                            <ResourcePage page="items" />
                        </CapProtected>
                    }
                />
                <Route
                    path="inventory/stock"
                    element={
                        <CapProtected cap="stock.read" caps={caps}>
                            <ResourcePage page="stock" />
                        </CapProtected>
                    }
                />
                <Route
                    path="workshops"
                    element={
                        <CapProtected cap="workshops.read" caps={caps}>
                            <ResourcePage page="workshops" />
                        </CapProtected>
                    }
                />
                <Route
                    path="workshop/bays"
                    element={
                        <CapProtected cap="bays.read" caps={caps}>
                            <ResourcePage page="bays" />
                        </CapProtected>
                    }
                />
                <Route
                    path="workshop/jobs"
                    element={
                        <CapProtected cap="service.read" caps={caps}>
                            <ResourcePage page="servicejobs" />
                        </CapProtected>
                    }
                />
                <Route
                    path="workshop/parts-issues"
                    element={
                        <CapProtected cap="jobparts.read" caps={caps}>
                            <ResourcePage page="jobparts" />
                        </CapProtected>
                    }
                />
                <Route
                    path="transfers"
                    element={
                        <CapProtected cap="transfers.read" caps={caps}>
                            <ResourcePage page="transfers" />
                        </CapProtected>
                    }
                />
                <Route
                    path="approvals"
                    element={
                        <CapProtected cap="approvals.read" caps={caps}>
                            <ResourcePage page="approvals" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/ledger"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="finance" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/budgets"
                    element={
                        <CapProtected cap="budgets.read" caps={caps}>
                            <ResourcePage page="budgets" />
                        </CapProtected>
                    }
                />
                <Route
                    path="finance/payment-summary"
                    element={
                        <CapProtected cap="finance.read" caps={caps}>
                            <ResourcePage page="paymentSummary" />
                        </CapProtected>
                    }
                />
                <Route
                    path="consultants"
                    element={
                        <CapProtected cap="consultants.read" caps={caps}>
                            <ResourcePage page="consultants" />
                        </CapProtected>
                    }
                />
                <Route
                    path="reports"
                    element={
                        <CapProtected cap="reports.read" caps={caps}>
                            <InsightsPage />
                        </CapProtected>
                    }
                />
                <Route
                    path="database"
                    element={
                        <Protected caps={caps}>
                            <DatabasePage />
                        </Protected>
                    }
                />
                <Route
                    path="transactions"
                    element={
                        <Protected caps={caps}>
                            <ResourcePage page="transactions" />
                        </Protected>
                    }
                />
                <Route
                    path="admin/users"
                    element={
                        <Protected caps={caps}>
                            <ResourcePage page="users" />
                        </Protected>
                    }
                />
                <Route
                    path="admin/roles"
                    element={
                        <Protected caps={caps}>
                            <RBACPage />
                        </Protected>
                    }
                />
                <Route
                    path="admin/audit"
                    element={
                        <Protected caps={caps}>
                            <ResourcePage page="audit" />
                        </Protected>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
        </Routes>
    );
}
