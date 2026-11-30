const express = require("express");
const router = express.Router();
const { poolPromise, query, auth, permit, route, allCaps } = require("../utils/shared");

router.get(
    "/api/views",
    auth,
    permit("database.read", "reports.read"),
    route(async (_req, res) => {
        const rows = (await query(`SELECT name,create_date,modify_date FROM sys.views ORDER BY name`)).recordset;
        res.json(rows);
    }),
);

router.get(
    "/api/views/data/:viewKey",
    auth,
    permit("database.read", "reports.read", "finance.read", "stock.read", "service.read", "approvals.read", "vehicles.read"),
    route(async (req, res) => {
        const key = req.params.viewKey;
        if (!viewQueries[key]) return res.status(404).json({ error: "Unknown or unavailable view." });
        const needed =
            {
                consultantInventory: ["vehicles.read"],
                financeMargin: ["finance.read"],
                paymentSummary: ["finance.read"],
                stockAlerts: ["stock.read"],
                workshopQueue: ["service.read"],
                salesByBranchModel: ["bookings.read", "finance.read"],
                approvalWorkflow: ["approvals.read"],
            }[key] || [];
        if (!allCaps(req).some((c) => c === "*" || needed.some((n) => allCaps(req).includes(n))))
            return res.status(403).json({ error: "Your role cannot access this view." });
        res.json((await query(viewQueries[key])).recordset);
    }),
);

router.get(
    "/api/indexes",
    auth,
    permit("database.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT t.name AS table_name,i.name AS index_name,i.type_desc,i.is_unique,i.is_primary_key,STUFF((SELECT ', '+c.name FROM sys.index_columns ic JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id ORDER BY ic.key_ordinal FOR XML PATH(''),TYPE).value('.','nvarchar(max)'),1,2,'') AS columns FROM sys.indexes i JOIN sys.tables t ON t.object_id=i.object_id WHERE t.is_ms_shipped=0 AND i.name IS NOT NULL ORDER BY t.name,i.name`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/triggers",
    auth,
    permit("database.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT t.name trigger_name,OBJECT_NAME(t.parent_id) table_name,t.is_disabled,OBJECT_DEFINITION(t.object_id) definition FROM sys.triggers t WHERE t.is_ms_shipped=0 ORDER BY table_name,trigger_name`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/database/catalog",
    auth,
    permit("database.read"),
    route(async (_req, res) => {
        const [tables, views, triggers, indexes] = await Promise.all([
            query(
                `SELECT t.name table_name,(SELECT COUNT(*) FROM sys.columns c WHERE c.object_id=t.object_id) column_count FROM sys.tables t WHERE t.is_ms_shipped=0 ORDER BY t.name`,
            ),
            query(`SELECT name view_name FROM sys.views ORDER BY name`),
            query(`SELECT name trigger_name,OBJECT_NAME(parent_id) table_name,is_disabled FROM sys.triggers WHERE is_ms_shipped=0 ORDER BY name`),
            query(
                `SELECT t.name table_name,i.name index_name,i.type_desc,i.is_unique FROM sys.indexes i JOIN sys.tables t ON t.object_id=i.object_id WHERE i.name IS NOT NULL AND t.is_ms_shipped=0 ORDER BY t.name,i.name`,
            ),
        ]);
        res.json({ tables: tables.recordset, views: views.recordset, triggers: triggers.recordset, indexes: indexes.recordset });
    }),
);

router.get(
    "/api/ping",
    auth,
    route(async (_req, res) => {
        await poolPromise;
        res.json({ database: "connected", db: process.env.DB_NAME || "SmartShowroomDB" });
    }),
);

router.get(
    "/api/health",
    route(async (_req, res) => {
        try {
            await poolPromise;
            res.json({ api: "online", database: "connected" });
        } catch (e) {
            res.status(503).json({ api: "online", database: "disconnected", error: e.message });
        }
    }),
);

router.get(
    "/api/branches/detail",
    auth,
    permit("database.read"),
    route(async (_req, res) => res.json((await query(`SELECT * FROM Branch ORDER BY branch_id`)).recordset)),
);

module.exports = router;
