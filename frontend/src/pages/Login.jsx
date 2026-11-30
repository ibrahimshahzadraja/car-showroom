import React, { useState } from "react";
import { Car, Eye, EyeOff, ShieldCheck, ArrowUpRight } from "lucide-react";
import { api } from "../lib/api.js";
export default function Login({ onLogin }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [show, setShow] = useState(false);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function submit(e) {
        e.preventDefault();
        setError("");
        setBusy(true);
        try {
            onLogin(await api("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }));
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <main className="login-layout">
            <section className="login-panel">
                <div className="brand">
                    <span className="brand-icon">
                        <Car size={21} />
                    </span>
                    <div>
                        <b>SmartShowroom</b>
                        <small>Management information system</small>
                    </div>
                </div>
                <div className="login-content">
                    <div className="eyebrow">SECURE ACCESS</div>
                    <h1>Welcome back</h1>
                    <p className="muted">Sign in to continue to your showroom workspace.</p>
                    <form onSubmit={submit} className="login-form">
                        <label>
                            Username
                            <input
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter username"
                                required
                                autoComplete="username"
                            />
                        </label>
                        <label>
                            Password
                            <div className="password-wrap">
                                <input
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    type={show ? "text" : "password"}
                                    required
                                    autoComplete="current-password"
                                />
                                <button type="button" className="icon-button" onClick={() => setShow(!show)} aria-label="Toggle password visibility">
                                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </label>
                        {error && <div className="error-box">{error}</div>}
                        <button className="primary-btn" disabled={busy}>
                            {busy ? "Signing in…" : "Sign in"} <ArrowUpRight size={18} />
                        </button>
                    </form>
                    <div className="login-foot">
                        <ShieldCheck size={17} /> Your account access is controlled by assigned database roles.
                    </div>
                </div>
            </section>
            <section className="login-visual">
                <div className="visual-overlay"></div>
                <div className="visual-copy">
                    <span className="visual-pill">DEALERSHIP OPERATIONS</span>
                    <h2>
                        Every detail.
                        <br />
                        <em>In the right gear.</em>
                    </h2>
                    <p>Sales, inventory, service and finance operations brought together in one connected showroom experience.</p>
                    <div className="visual-metrics">
                        <div>
                            <strong>360°</strong>
                            <span>Operational visibility</span>
                        </div>
                        <div>
                            <strong>One</strong>
                            <span>Connected workspace</span>
                        </div>
                    </div>
                </div>
                <div className="visual-caption">SMART SHOWROOM MANAGEMENT · 2026</div>
            </section>
        </main>
    );
}
