const express = require("express");
const router = express.Router();
const { query, auth, permit, route, audit, allCaps } = require("../utils/shared");

router.get(
    "/api/metadata",
    auth,
    route(async (_req, res) => {
        const [branches, models, roles, consultants, workshops] = await Promise.all([
            query(`SELECT branch_id,branch_name,city FROM Branch ORDER BY branch_name`),
            query(`SELECT model_id,make,model_name,body_type FROM Vehicle_Model ORDER BY make,model_name`),
            query(`SELECT role_id,role_name,description FROM Role ORDER BY role_name`),
            query(
                `SELECT sc.user_id,u.full_name,sc.specialization,sc.availability_status,sc.sales_target FROM Sales_Consultant sc JOIN App_User u ON u.user_id=sc.user_id ORDER BY u.full_name`,
            ),
            query(`SELECT workshop_id,branch_id,workshop_name,capacity FROM Workshop ORDER BY workshop_name`),
        ]);
        const caps = allCaps(_req);
        res.json({
            branches: branches.recordset,
            models: caps.some((c) => c === "*" || c === "models.read") ? models.recordset : [],
            roles: caps.some((c) => c === "*" || c === "roles.read") ? roles.recordset : [],
            consultants: caps.some((c) => c === "*" || c === "consultants.read") ? consultants.recordset : [],
            workshops: caps.some((c) => c === "*" || c === "workshops.read") ? workshops.recordset : [],
        });
    }),
);

router.get(
    "/api/branches",
    auth,
    route(async (_req, res) => res.json((await query(`SELECT branch_id,branch_name,city,address,phone FROM Branch ORDER BY branch_name`)).recordset)),
);

router.get(
    "/api/models",
    auth,
    permit("models.read", "vehicles.read"),
    route(async (_req, res) =>
        res.json((await query(`SELECT model_id,make,model_name,body_type FROM Vehicle_Model ORDER BY make,model_name`)).recordset),
    ),
);

router.get(
    "/api/roles",
    auth,
    permit("roles.read", "admin"),
    route(async (_req, res) => res.json((await query(`SELECT role_id,role_name,description FROM Role ORDER BY role_name`)).recordset)),
);

router.get(
    "/api/permissions",
    auth,
    permit("permissions.read", "admin"),
    route(async (_req, res) =>
        res.json((await query(`SELECT permission_id,permission_name,description FROM Permission ORDER BY permission_name`)).recordset),
    ),
);

// Vehicles / models

router.post(
    "/api/models",
    auth,
    permit("models.write", "admin"),
    route(async (req, res) => {
        const d = req.body;
        const r = await query(`INSERT INTO Vehicle_Model(make,model_name,body_type) OUTPUT INSERTED.model_id VALUES(@make,@name,@type)`, {
            make: d.make,
            name: d.model_name,
            type: d.body_type || null,
        });
        await audit(req.user.id, "CREATE", "Vehicle_Model", r.recordset[0].model_id, d.make + " " + d.model_name);
        res.status(201).json({ id: r.recordset[0].model_id });
    }),
);

// Customers

module.exports = router;
