import React, { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { RefreshCw, TrendingUp, Wallet, Car, Boxes, Wrench, Download } from "lucide-react";
const amount = (v) => `Rs. ${Number(v || 0).toLocaleString()}`;
function DataTable({ title, rows }) {
    if (!rows?.length) return <div className="empty-state-text">No records available for this report.</div>;
    const columns = Object.keys(rows[0]);
    return (
        <section className="report-card">
            <div className="report-card-title">
                <h3>{title}</h3>
                <span>{rows.length} rows</span>
            </div>
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr>
                            {columns.map((c) => (
                                <th key={c}>{c.replaceAll("_", " ")}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={i}>
                                {columns.map((c) => (
                                    <td key={c}>
                                        {typeof r[c] === "number" && /amount|revenue|total|margin|labor|price/i.test(c)
                                            ? amount(r[c])
                                            : r[c] === null
                                              ? "—"
                                              : String(r[c])}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
export default function InsightsPage() {
    const [data, setData] = useState(null),
        [loading, setLoading] = useState(true),
        [error, setError] = useState("");
    async function load() {
        setLoading(true);
        setError("");
        try {
            setData(await api("/reports"));
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        load();
    }, []);
    return (
        <div className="resource-page">
            <div className="page-heading">
                <div>
                    <div className="overline">BUSINESS INTELLIGENCE</div>
                    <h1>MIS reports</h1>
                    <p>Branch performance, sales trends, financial summaries, lead analysis, inventory and workshop operations.</p>
                </div>
                <button className="btn-secondary" onClick={load}>
                    <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh reports
                </button>
            </div>
            {error && <div className="error-panel">{error}</div>}
            {loading ? (
                <div className="table-state">Loading report datasets…</div>
            ) : (
                <>
                    <div className="report-tiles">
                        <div className="report-tile">
                            <span className="info-icon blue">
                                <TrendingUp size={19} />
                            </span>
                            <div>
                                <small>Sales rows</small>
                                <b>{data?.sales?.length || 0}</b>
                            </div>
                        </div>
                        <div className="report-tile">
                            <span className="info-icon green">
                                <Wallet size={19} />
                            </span>
                            <div>
                                <small>Financial categories</small>
                                <b>{data?.finance?.length || 0}</b>
                            </div>
                        </div>
                        <div className="report-tile">
                            <span className="info-icon orange">
                                <Car size={19} />
                            </span>
                            <div>
                                <small>Inventory breakdowns</small>
                                <b>{data?.inventory?.length || 0}</b>
                            </div>
                        </div>
                        <div className="report-tile">
                            <span className="info-icon purple">
                                <Wrench size={19} />
                            </span>
                            <div>
                                <small>Workshop groups</small>
                                <b>{data?.workshop?.length || 0}</b>
                            </div>
                        </div>
                    </div>
                    <DataTable title="Sales by branch & model (SQL view)" rows={data?.sales} />
                    <DataTable title="High-priority open leads (Query Q2)" rows={data?.highPriorityLeads} />
                    <DataTable title="Consultant workload (Query Q3)" rows={data?.consultantWorkload} />
                    <DataTable title="Available inventory by branch/model (Query Q4)" rows={data?.availableInventory} />
                    <DataTable title="Financial transactions by branch/category" rows={data?.finance} />
                    <DataTable title="Inquiry status and priority" rows={data?.leads} />
                    <DataTable title="Inventory by branch/status" rows={data?.inventory} />
                    <DataTable title="Low stock exceptions" rows={data?.stockAlerts} />
                    <DataTable title="Workshop job and labor summary" rows={data?.workshop} />
                    <DataTable title="Booking payment summary (SQL view)" rows={data?.paymentSummary} />
                </>
            )}
        </div>
    );
}
