require("dotenv").config();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const sql = require("mssql/msnodesqlv8");

const connectionString =
    process.env.DB_CONNECTION_STRING ||
    `Driver={ODBC Driver 18 for SQL Server};Server=${process.env.DB_SERVER || "localhost"},${process.env.DB_PORT || 1433};Database=${process.env.DB_NAME || "SmartShowroomDB"};Trusted_Connection=yes;TrustServerCertificate=yes;`;
const poolPromise = sql.connect({ connectionString, pool: { max: 15, min: 0, idleTimeoutMillis: 30000 } });
poolPromise.then(() => console.log("SQL Server connection pool ready.")).catch((err) => console.error("SQL Server connection failed:", err.message));
const JWT_SECRET = process.env.JWT_SECRET || "replace-this-dev-secret-before-use";

const permissionMap = {
    VIEW_VEHICLES: [
        "vehicles.read",
        "models.read",
        "customers.read",
        "inquiries.read",
        "testdrives.read",
        "bookings.read",
        "consultants.read",
        "reports.read",
    ],
    MANAGE_BOOKINGS: ["customers.read", "customers.write", "inquiries.write", "testdrives.write", "bookings.read", "bookings.write", "reports.read"],
    VIEW_FINANCE: [
        "finance.read",
        "finance.write",
        "invoices.read",
        "invoices.write",
        "payments.read",
        "payments.write",
        "bookings.read",
        "approvals.read",
        "approvals.write",
        "budgets.read",
        "budgets.write",
        "reports.read",
        "reports.finance",
    ],
    MANAGE_STOCK: [
        "stock.read",
        "stock.write",
        "items.read",
        "items.write",
        "transfers.read",
        "transfers.write",
        "models.read",
        "vehicles.read",
        "reports.read",
        "reports.inventory",
    ],
    MANAGE_SERVICE: [
        "service.read",
        "service.write",
        "jobparts.read",
        "jobparts.write",
        "workshops.read",
        "bays.read",
        "bays.write",
        "stock.read",
        "items.read",
        "vehicles.read",
        "customers.read",
        "reports.read",
        "reports.workshop",
    ],
};
const adminCaps = [
    "admin",
    "users.read",
    "users.write",
    "roles.read",
    "permissions.read",
    "rolepermissions.write",
    "audit.read",
    "database.read",
    "transactions.read",
    "reports.read",
    "vehicles.read",
    "vehicles.write",
    "models.read",
    "models.write",
    "customers.read",
    "customers.write",
    "inquiries.read",
    "inquiries.write",
    "testdrives.read",
    "testdrives.write",
    "bookings.read",
    "bookings.write",
    "consultants.read",
    "consultants.write",
    "stock.read",
    "stock.write",
    "items.read",
    "items.write",
    "service.read",
    "service.write",
    "jobparts.read",
    "jobparts.write",
    "workshops.read",
    "workshops.write",
    "bays.read",
    "bays.write",
    "transfers.read",
    "transfers.write",
    "approvals.read",
    "approvals.write",
    "finance.read",
    "finance.write",
    "invoices.read",
    "invoices.write",
    "payments.read",
    "payments.write",
    "budgets.read",
    "budgets.write",
    "reports.finance",
    "reports.inventory",
    "reports.workshop",
];
function capabilitiesFromDb(permissionNames, roleName) {
    if (roleName === "Administrator") return ["*", ...adminCaps];
    return [...new Set(permissionNames.flatMap((p) => permissionMap[p] || []))];
}
async function query(statement, params = {}, transaction = null) {
    const runner = transaction ? transaction.request() : (await poolPromise).request();
    Object.entries(params).forEach(([name, value]) => runner.input(name, value));
    return runner.query(statement);
}
async function getDbPermissions(roleId) {
    const r = await query(
        `SELECT p.permission_name FROM Role_Permission rp JOIN Permission p ON p.permission_id=rp.permission_id WHERE rp.role_id=@roleId`,
        { roleId },
    );
    return r.recordset.map((x) => x.permission_name);
}
function auth(req, res, next) {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Please sign in first." });
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: "Session expired. Sign in again." });
    }
}
function permit(...caps) {
    return (req, res, next) => {
        const userCaps = req.user?.capabilities || [];
        if (userCaps.includes("*") || caps.some((cap) => userCaps.includes(cap))) return next();
        return res.status(403).json({ error: "Your role does not have permission for this action." });
    };
}
const route = (handler) => async (req, res) => {
    try {
        await handler(req, res);
    } catch (err) {
        res.status(err.status || 400).json({ error: err.message });
    }
};
const audit = (userId, action, entity, recordId, newValue = "") =>
    query(`INSERT INTO Audit_Log(user_id,action,entity_name,record_id,new_value) VALUES (@userId,@action,@entity,@recordId,@newValue)`, {
        userId,
        action,
        entity,
        recordId: recordId ?? null,
        newValue: String(newValue || "").slice(0, 4000),
    }).catch((e) => console.warn("Audit entry skipped:", e.message));
const allCaps = (req) => req.user.capabilities || [];

module.exports = { poolPromise, sql, JWT_SECRET, query, getDbPermissions, auth, permit, route, audit, allCaps, capabilitiesFromDb };
