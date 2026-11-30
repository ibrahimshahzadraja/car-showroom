import React, { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { Database, RefreshCw, Layers, Eye, GitBranch, Search, ChevronDown, ShieldCheck, Activity } from "lucide-react";
const viewOptions = [
    {
        key: "consultantInventory",
        name: "vw_Consultant_Inventory",
        desc: "Sales-consultant friendly vehicle inventory (hides purchase-cost details).",
    },
    { key: "financeMargin", name: "vw_Finance_VehicleMargin", desc: "Purchase cost, selling price and gross margin for each vehicle." },
    { key: "paymentSummary", name: "vw_Booking_PaymentSummary", desc: "Invoice amount, paid total and outstanding balance per booking." },
    { key: "stockAlerts", name: "vw_Branch_StockAlerts", desc: "Branch inventory quantities compared with reorder thresholds." },
    { key: "workshopQueue", name: "vw_Workshop_JobQueue", desc: "Workshop job queue enriched with customer, vehicle, workshop and bay." },
    { key: "salesByBranchModel", name: "vw_Sales_ByBranchModel", desc: "Sales/booking count and booked revenue by branch and model." },
    { key: "approvalWorkflow", name: "vw_Approval_Workflow", desc: "Approval request history with requested-by and decision details." },
];
function Table({ rows }) {
    if (!rows?.length) return <div className="empty-state-text">This object returned no rows.</div>;
    const cols = Object.keys(rows[0]);
    return (
        <div className="table-wrap">
            <table>
                <thead>
                    <tr>
                        {cols.map((c) => (
                            <th key={c}>{c.replaceAll("_", " ")}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r, i) => (
                        <tr key={i}>
                            {cols.map((c) => (
                                <td key={c}>
                                    {r[c] === null || r[c] === undefined ? "—" : typeof r[c] === "boolean" ? (r[c] ? "Yes" : "No") : String(r[c])}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
export default function DatabasePage() {
    const [catalog, setCatalog] = useState(null),
        [indexes, setIndexes] = useState([]),
        [triggers, setTriggers] = useState([]),
        [views, setViews] = useState([]),
        [tab, setTab] = useState("catalog"),
        [selectedView, setSelectedView] = useState("consultantInventory"),
        [viewRows, setViewRows] = useState([]),
        [loading, setLoading] = useState(true),
        [error, setError] = useState(""),
        [search, setSearch] = useState("");
    async function load() {
        setLoading(true);
        setError("");
        try {
            const [cat, ix, tr, v] = await Promise.all([api("/database/catalog"), api("/indexes"), api("/triggers"), api("/views")]);
            setCatalog(cat);
            setIndexes(ix);
            setTriggers(tr);
            setViews(v);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }
    async function loadView(key) {
        setSelectedView(key);
        setViewRows([]);
        try {
            setViewRows(await api(`/views/data/${key}`));
        } catch (e) {
            setError(e.message);
        }
    }
    useEffect(() => {
        load();
        loadView("consultantInventory");
    }, []);
    const filteredCatalog = useMemo(
        () => (catalog ? catalog.tables.filter((x) => x.table_name.toLowerCase().includes(search.toLowerCase())) : []),
        [catalog, search],
    );
    const selected = viewOptions.find((v) => v.key === selectedView);
    return (
        <div className="resource-page">
            <div className="page-heading">
                <div>
                    <div className="overline">SQL SERVER · SYSTEM INSPECTION</div>
                    <h1>Database explorer</h1>
                    <p>Inspect the real tables, views, indexes and triggers in SmartShowroomDB. View results are read-only.</p>
                </div>
                <button className="btn-secondary" onClick={load}>
                    <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh metadata
                </button>
            </div>
            {error && <div className="error-panel">{error}</div>}
            <div className="db-summary-cards">
                <div>
                    <Database size={18} />
                    <span>Tables</span>
                    <b>{catalog?.tables?.length ?? "—"}</b>
                </div>
                <div>
                    <Eye size={18} />
                    <span>Views</span>
                    <b>{catalog?.views?.length ?? "—"}</b>
                </div>
                <div>
                    <GitBranch size={18} />
                    <span>Triggers</span>
                    <b>{catalog?.triggers?.length ?? "—"}</b>
                </div>
                <div>
                    <Layers size={18} />
                    <span>Indexes</span>
                    <b>{catalog?.indexes?.length ?? "—"}</b>
                </div>
            </div>
            <div className="db-tabs">
                {[
                    { id: "catalog", label: "Tables & Columns" },
                    { id: "views", label: "SQL Views" },
                    { id: "indexes", label: "Indexes" },
                    { id: "triggers", label: "Triggers" },
                ].map((t) => (
                    <button className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)} key={t.id}>
                        {t.label}
                    </button>
                ))}
            </div>
            {loading ? (
                <div className="table-state">Loading database catalog…</div>
            ) : tab === "catalog" ? (
                <section className="table-panel">
                    <div className="table-toolbar">
                        <div className="search-field">
                            <Search size={16} />
                            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter table names…" />
                        </div>
                        <span className="toolbar-meta">{filteredCatalog.length} tables</span>
                    </div>
                    <div className="object-grid">
                        {filteredCatalog.map((t) => (
                            <div className="object-card" key={t.table_name}>
                                <Database size={17} />
                                <div>
                                    <b>{t.table_name}</b>
                                    <small>{t.column_count} columns</small>
                                </div>
                                <span className="object-type">TABLE</span>
                            </div>
                        ))}
                    </div>
                </section>
            ) : tab === "views" ? (
                <section className="db-view-layout">
                    <div className="db-view-list">
                        {viewOptions.map((v) => (
                            <button className={selectedView === v.key ? "selected" : ""} key={v.key} onClick={() => loadView(v.key)}>
                                <div>
                                    <b>{v.name}</b>
                                    <small>{v.desc}</small>
                                </div>
                                <ChevronDown size={16} />
                            </button>
                        ))}
                    </div>
                    <div className="db-view-result">
                        <div className="panel-head">
                            <div>
                                <h3>{selected?.name}</h3>
                                <p>{selected?.desc}</p>
                            </div>
                            <button className="btn-secondary compact" onClick={() => loadView(selectedView)}>
                                <RefreshCw size={14} /> Run view
                            </button>
                        </div>
                        <div className="view-metadata">
                            <strong>Live SQL Server view catalogue</strong>
                            <span>{views.length} views detected</span>
                            <Table rows={views} />
                        </div>
                        <Table rows={viewRows} />
                    </div>
                </section>
            ) : tab === "indexes" ? (
                <section className="table-panel">
                    <div className="table-toolbar">
                        <span>Index definitions from SQL Server system catalog</span>
                        <span className="toolbar-meta">{indexes.length} indexes</span>
                    </div>
                    <Table rows={indexes} />
                </section>
            ) : (
                <section className="table-panel">
                    <div className="table-toolbar">
                        <span>Trigger definitions from sys.triggers</span>
                        <span className="toolbar-meta">{triggers.length} triggers</span>
                    </div>
                    <div className="trigger-list">
                        {triggers.map((t) => (
                            <article className="trigger-card" key={t.trigger_name}>
                                <div className="trigger-head">
                                    <div className="trigger-icon">
                                        <ShieldCheck size={17} />
                                    </div>
                                    <div>
                                        <h3>{t.trigger_name}</h3>
                                        <small>Table: {t.table_name}</small>
                                    </div>
                                    <span className={`status-tag ${t.is_disabled ? "inactive" : "active"}`}>
                                        {t.is_disabled ? "Disabled" : "Enabled"}
                                    </span>
                                </div>
                                <pre>{t.definition}</pre>
                            </article>
                        ))}
                    </div>
                </section>
            )}
            <div className="db-note">
                <Activity size={16} />
                <span>
                    This explorer reads SQL Server metadata and actual view outputs. It doesn't run DDL changes, index rebuilds or trigger
                    modifications from the browser.
                </span>
            </div>
        </div>
    );
}
