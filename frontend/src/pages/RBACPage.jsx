import React, { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { ShieldCheck, RefreshCw, Save, Lock } from "lucide-react";
export default function RBACPage() {
    const [matrix, setMatrix] = useState([]),
        [roles, setRoles] = useState([]),
        [permissions, setPermissions] = useState([]),
        [selectedRole, setSelectedRole] = useState(null),
        [loading, setLoading] = useState(true),
        [saving, setSaving] = useState(false),
        [message, setMessage] = useState("");
    async function load() {
        setLoading(true);
        try {
            const [m, r, p] = await Promise.all([api("/role-permissions"), api("/roles"), api("/permissions")]);
            setMatrix(m);
            setRoles(r);
            setPermissions(p);
            if (!selectedRole) setSelectedRole(r[0]?.role_id);
        } catch (e) {
            setMessage(e.message);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        load();
    }, []);
    const selected = roles.find((r) => r.role_id === selectedRole);
    const roleRows = matrix.filter((x) => x.role_id === selectedRole);
    const assigned = new Set(roleRows.filter((x) => x.assigned).map((x) => x.permission_id));
    function toggle(id, checked) {
        setMatrix((prev) => prev.map((row) => (row.role_id === selectedRole && row.permission_id === id ? { ...row, assigned: checked } : row)));
    }
    async function save() {
        setSaving(true);
        setMessage("");
        try {
            await api(`/role-permissions/${selectedRole}`, {
                method: "PUT",
                body: JSON.stringify({ permission_ids: matrix.filter((r) => r.role_id === selectedRole && r.assigned).map((r) => r.permission_id) }),
            });
            setMessage("Role permission matrix saved. Users will receive updated permissions on their next sign-in.");
        } catch (e) {
            setMessage(e.message);
        } finally {
            setSaving(false);
        }
    }
    return (
        <div className="resource-page">
            <div className="page-heading">
                <div>
                    <div className="overline">ACCESS CONTROL</div>
                    <h1>Roles & permissions</h1>
                    <p>Permissions are stored in Role_Permission and Permission tables. Select a role to inspect or edit its database grants.</p>
                </div>
                <button className="btn-secondary" onClick={load}>
                    <RefreshCw size={16} /> Refresh
                </button>
            </div>
            {message && <div className="toast">{message}</div>}
            <section className="rbac-layout">
                <div className="role-selector">
                    <div className="overline">FIVE SYSTEM ROLES</div>
                    {roles.map((role) => (
                        <button
                            className={role.role_id === selectedRole ? "active" : ""}
                            key={role.role_id}
                            onClick={() => setSelectedRole(role.role_id)}
                        >
                            <ShieldCheck size={17} />
                            <span>{role.role_name}</span>
                            <small>{matrix.filter((m) => m.role_id === role.role_id && m.assigned).length} grants</small>
                        </button>
                    ))}
                </div>
                <div className="permission-panel">
                    <div className="panel-head">
                        <div>
                            <h3>{selected?.role_name || "Select a role"}</h3>
                            <p>{selected?.description || "Role permission configuration"}</p>
                        </div>
                        <button className="btn-primary" onClick={save} disabled={saving || loading || !selectedRole}>
                            <Save size={15} />
                            {saving ? "Saving…" : "Save permissions"}
                        </button>
                    </div>
                    {loading ? (
                        <div className="table-state">Loading role matrix…</div>
                    ) : (
                        <div className="permission-list">
                            {permissions.map((p) => {
                                const row = roleRows.find((r) => r.permission_id === p.permission_id);
                                return (
                                    <label className="permission-row" key={p.permission_id}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(row?.assigned)}
                                            onChange={(e) => toggle(p.permission_id, e.target.checked)}
                                        />
                                        <div>
                                            <b>{p.permission_name}</b>
                                            <small>{p.description}</small>
                                        </div>
                                        <Lock size={14} />
                                    </label>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>
            <div className="rbac-foot">
                <Lock size={16} /> Backend API routes enforce capabilities independently of frontend navigation. Changing role grants updates SQL;
                existing JWTs need to be renewed by signing in again.
            </div>
        </div>
    );
}
