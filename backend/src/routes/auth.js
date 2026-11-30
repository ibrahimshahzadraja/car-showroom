const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const jwt = require("jsonwebtoken");
const { JWT_SECRET, query, getDbPermissions, auth, route, audit, capabilitiesFromDb } = require("../utils/shared");

router.post(
    "/api/auth/login",
    route(async (req, res) => {
        const { username, password } = req.body || {};
        if (!username || !password) return res.status(400).json({ error: "Username and password are required." });
        const result = await query(
            `SELECT u.user_id,u.role_id,u.full_name,u.username,u.password_hash,u.is_active,r.role_name,u.branch_id,b.branch_name FROM App_User u JOIN Role r ON r.role_id=u.role_id LEFT JOIN Branch b ON b.branch_id=u.branch_id WHERE u.username=@username`,
            { username },
        );
        const user = result.recordset[0];
        if (!user || !user.is_active || !(user.password_hash && (await bcrypt.compare(password, user.password_hash).catch(() => false))))
            return res.status(401).json({ error: "Invalid username/password or inactive account." });
        const dbPerms = await getDbPermissions(user.role_id);
        const capabilities = capabilitiesFromDb(dbPerms, user.role_name);
        const payload = {
            id: user.user_id,
            roleId: user.role_id,
            name: user.full_name,
            username: user.username,
            role: user.role_name,
            branchId: user.branch_id,
            branchName: user.branch_name,
            permissions: dbPerms,
            capabilities,
        };
        const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "8h" });
        await audit(user.user_id, "LOGIN", "App_User", user.user_id, username);
        res.json({ token, user: payload, permissions: dbPerms, capabilities });
    }),
);

router.get(
    "/api/auth/me",
    auth,
    route(async (req, res) => {
        const current = await query(
            `SELECT u.user_id,u.role_id,u.full_name,u.username,u.is_active,u.branch_id,b.branch_name,r.role_name FROM App_User u JOIN Role r ON r.role_id=u.role_id LEFT JOIN Branch b ON b.branch_id=u.branch_id WHERE u.user_id=@id`,
            { id: req.user.id },
        );
        const row = current.recordset[0];
        if (!row || !row.is_active) return res.status(401).json({ error: "Account is inactive or no longer exists." });
        const permissions = await getDbPermissions(row.role_id);
        const capabilities = capabilitiesFromDb(permissions, row.role_name);
        const user = {
            id: row.user_id,
            roleId: row.role_id,
            name: row.full_name,
            username: row.username,
            role: row.role_name,
            branchId: row.branch_id,
            branchName: row.branch_name,
            permissions,
            capabilities,
        };
        const token = jwt.sign(user, JWT_SECRET, { expiresIn: "8h" });
        res.json({ token, user, permissions, capabilities });
    }),
);

module.exports = router;
