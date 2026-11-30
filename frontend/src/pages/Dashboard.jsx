import React, { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import {
    Car,
    Users,
    MessagesSquare,
    CalendarCheck,
    Wallet,
    Boxes,
    Wrench,
    ArrowUpRight,
    RefreshCw,
    ClipboardCheck,
    ArrowLeftRight,
    CircleDollarSign,
    ShieldCheck,
} from "lucide-react";
const money = (v) => `Rs. ${Number(v || 0).toLocaleString()}`;
function MiniBars({ data = [], labelKey = "status", valueKey = "count" }) {
    const max = Math.max(1, ...data.map((d) => Number(d[valueKey] || 0)));
    return (
        <div className="mini-bars">
            {data.map((d, i) => (
                <div className="mini-bar-row" key={`${d[labelKey]}-${i}`}>
                    <span>{d[labelKey]}</span>
                    <div className="mini-bar-track">
                        <div className="mini-bar" style={{ width: `${Math.max(2, (Number(d[valueKey] || 0) / max) * 100)}%` }} />
                    </div>
                    <b>{d[valueKey]}</b>
                </div>
            ))}
        </div>
    );
}
export default function Dashboard({ user, capabilities = [] }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    async function refresh() {
        setLoading(true);
        setError("");
        try {
            setData(await api("/dashboard"));
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        refresh();
    }, []);
    const has = (cap) => capabilities.includes("*") || capabilities.includes(cap);
    const total = (rows) => (rows || []).reduce((s, x) => s + Number(x.count || 0), 0);
    const cards = [
        { title: "Vehicles in inventory", value: total(data?.vehicles), note: "Fleet records", icon: Car, color: "blue", cap: "vehicles.read" },
        { title: "Customers", value: data?.customers ?? "—", note: "Customer database", icon: Users, color: "purple", cap: "customers.read" },
        {
            title: "Bookings",
            value: (data?.bookings || [])
                .filter((x) => !["Cancelled", "Delivered", "Sold"].includes(x.status))
                .reduce((sum, x) => sum + Number(x.count || 0), 0),
            note: "Open booking pipeline",
            icon: CalendarCheck,
            color: "amber",
            cap: "bookings.read",
        },
        { title: "Low stock alerts", value: data?.lowStock ?? "—", note: "Reorder attention", icon: Boxes, color: "green", cap: "stock.read" },
        { title: "Workshop jobs", value: total(data?.serviceJobs), note: "Service queue", icon: Wrench, color: "orange", cap: "service.read" },
        {
            title: "Pending approvals",
            value: total((data?.approvals || []).filter((x) => x.status === "Pending")),
            note: "Awaiting decision",
            icon: ClipboardCheck,
            color: "red",
            cap: "approvals.read",
        },
        {
            title: "Transfer requests",
            value: total(data?.transfers),
            note: "Across branches",
            icon: ArrowLeftRight,
            color: "cyan",
            cap: "transfers.read",
        },
        {
            title: "Payments received",
            value: data?.payments ? money(data.payments.total) : "—",
            note: "Payment records",
            icon: CircleDollarSign,
            color: "teal",
            cap: "finance.read",
        },
    ];
    return (
        <div className="dashboard">
            <div className="welcome-header">
                <div>
                    <div className="overline">SHOWROOM OPERATIONS OVERVIEW</div>
                    <h1>Welcome back, {user.name?.split(" ")[0]}.</h1>
                    <p>Your operational snapshot across showroom workflows, inventory, service and finance.</p>
                </div>
                <button className="btn-secondary" onClick={refresh}>
                    <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh dashboard
                </button>
            </div>
            {error && <div className="error-panel">Dashboard error: {error}</div>}
            <div className="stat-grid expanded">
                {cards
                    .filter((c) => has(c.cap))
                    .map((card) => {
                        const Icon = card.icon;
                        return (
                            <article className="stat-card" key={card.title}>
                                <div className={`stat-icon ${card.color}`}>
                                    <Icon size={19} />
                                </div>
                                <div className="stat-label">{card.title}</div>
                                <div className="stat-value">{loading ? "…" : card.value}</div>
                                <div className="stat-foot">
                                    {card.note}
                                    <ArrowUpRight size={14} />
                                </div>
                            </article>
                        );
                    })}
            </div>
            <div className="dashboard-grid">
                {has("vehicles.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Vehicle availability</h3>
                                <p>Current inventory status</p>
                            </div>
                            <span className="panel-pill">Inventory</span>
                        </div>
                        <MiniBars data={data?.vehicles || []} />
                    </section>
                )}
                {has("inquiries.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Inquiry pipeline</h3>
                                <p>Lead status distribution</p>
                            </div>
                            <span className="panel-pill">Sales</span>
                        </div>
                        <MiniBars data={data?.inquiries || []} labelKey="status" />
                    </section>
                )}
                {has("bookings.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Booking lifecycle</h3>
                                <p>Reservations by status</p>
                            </div>
                            <span className="panel-pill">Bookings</span>
                        </div>
                        <MiniBars data={data?.bookings || []} />
                    </section>
                )}
                {has("service.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Workshop workload</h3>
                                <p>Jobs grouped by status</p>
                            </div>
                            <span className="panel-pill">Service</span>
                        </div>
                        <MiniBars data={data?.serviceJobs || []} />
                    </section>
                )}
                {has("stock.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Stock condition</h3>
                                <p>Items compared with reorder thresholds</p>
                            </div>
                            <span className="panel-pill">Stock</span>
                        </div>
                        <MiniBars data={data?.stockBreakdown || []} />
                    </section>
                )}
                {has("transfers.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Transfer workflow</h3>
                                <p>Branch vehicle transfers</p>
                            </div>
                            <span className="panel-pill">Transfers</span>
                        </div>
                        <MiniBars data={data?.transfers || []} />
                    </section>
                )}
                {has("approvals.read") && (
                    <section className="dashboard-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Approval workload</h3>
                                <p>Request decisions</p>
                            </div>
                            <span className="panel-pill">Approvals</span>
                        </div>
                        <MiniBars data={data?.approvals || []} />
                    </section>
                )}
            </div>
            <div className="dashboard-bottom">
                {has("finance.read") && (
                    <section className="dashboard-panel wide-panel">
                        <div className="panel-head">
                            <div>
                                <h3>Financial ledger mix</h3>
                                <p>Amounts recorded by transaction category</p>
                            </div>
                            <Wallet size={18} className="muted-icon" />
                        </div>
                        {data?.finances?.length ? (
                            <MiniBars data={data.finances} labelKey="category" valueKey="total" />
                        ) : (
                            <div className="empty-state-text">No financial transaction records.</div>
                        )}
                    </section>
                )}
                <section className="dashboard-panel">
                    <div className="panel-head">
                        <div>
                            <h3>Role workspace</h3>
                            <p>Active account scope</p>
                        </div>
                    </div>
                    <div className="role-summary">
                        <div className="role-summary-icon">
                            <RoleIcon role={user.role} />
                        </div>
                        <div>
                            <strong>{user.role}</strong>
                            <small>{user.branchName || "Multi-branch access"}</small>
                        </div>
                        <span className="role-pill">{capabilities.length} capabilities</span>
                    </div>
                    <div className="role-summary-note">
                        Your navigation and API access are determined by your assigned database role and permissions.
                    </div>
                </section>
            </div>
            <div className="dashboard-foot">
                <span>Connected to SmartShowroomDB</span>
                <span>{loading ? "Syncing…" : "Last refresh: live query"}</span>
            </div>
        </div>
    );
}
function RoleIcon({ role }) {
    if (role === "Administrator") return <ShieldCheck size={20} />;
    if (role === "Finance Officer") return <Wallet size={20} />;
    if (role === "Workshop Manager") return <Wrench size={20} />;
    if (role === "Inventory Manager") return <Boxes size={20} />;
    return <Users size={20} />;
}
