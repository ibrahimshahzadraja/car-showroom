const express = require("express");
const router = express.Router();
const { poolPromise, sql, query,  auth, permit, route, audit } = require("../utils/shared");

router.get(
    "/api/users",
    auth,
    permit("users.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT u.user_id,u.full_name,u.username,u.email,u.phone,u.is_active,u.branch_id,b.branch_name,r.role_id,r.role_name,sc.specialization,sc.sales_target,wm.workshop_id FROM App_User u JOIN Role r ON r.role_id=u.role_id LEFT JOIN Branch b ON b.branch_id=u.branch_id LEFT JOIN Sales_Consultant sc ON sc.user_id=u.user_id LEFT JOIN Workshop_Manager wm ON wm.user_id=u.user_id ORDER BY u.user_id`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/users",
    auth,
    permit("users.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.full_name || !d.username || !d.password || !d.role_id)
            return res.status(400).json({ error: "Name, username, password and role are required." });
        const hash = await bcrypt.hash(d.password, 12);
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const r = await query(
                `INSERT INTO App_User(role_id,branch_id,full_name,username,password_hash,email,phone,is_active) OUTPUT INSERTED.user_id VALUES(@role,@branch,@name,@username,@hash,@email,@phone,1)`,
                {
                    role: Number(d.role_id),
                    branch: d.branch_id ? Number(d.branch_id) : null,
                    name: d.full_name,
                    username: d.username,
                    hash,
                    email: d.email || null,
                    phone: d.phone || null,
                },
                tx,
            );
            const id = r.recordset[0].user_id;
            const role = (await query(`SELECT role_name FROM Role WHERE role_id=@id`, { id: Number(d.role_id) }, tx)).recordset[0]?.role_name;
            if (role === "Sales Consultant")
                await query(
                    `INSERT INTO Sales_Consultant(user_id,specialization,availability_status,sales_target) VALUES(@id,@spec,'Available',@target)`,
                    { id, spec: d.specialization || null, target: Number(d.sales_target || 0) },
                    tx,
                );
            if (role === "Workshop Manager") {
                if (!d.workshop_id) throw new Error("Workshop Manager accounts require a workshop assignment.");
                await query(
                    `INSERT INTO Workshop_Manager(user_id,workshop_id) VALUES(@user,@workshop)`,
                    { user: id, workshop: Number(d.workshop_id) },
                    tx,
                );
            }
            await tx.commit();
            await audit(req.user.id, "CREATE", "App_User", id, d.username);
            res.status(201).json({ id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/users/:id",
    auth,
    permit("users.write"),
    route(async (req, res) => {
        const d = req.body;
        if (Number(req.params.id) === Number(req.user.id) && d.role_id && Number(d.role_id) !== Number(req.user.roleId))
            return res.status(400).json({ error: "You cannot change your own role." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const roleRow = await query(`SELECT role_name FROM Role WHERE role_id=@role`, { role: Number(d.role_id) }, tx);
            if (!roleRow.recordset[0]) throw new Error("Role not found.");
            const hash = d.password ? await bcrypt.hash(d.password, 12) : null;
            await query(
                `UPDATE App_User SET role_id=@role,branch_id=@branch,full_name=@name,username=@username,email=@email,phone=@phone,password_hash=COALESCE(@hash,password_hash) WHERE user_id=@id`,
                {
                    id: Number(req.params.id),
                    role: Number(d.role_id),
                    branch: d.branch_id ? Number(d.branch_id) : null,
                    name: d.full_name,
                    username: d.username,
                    email: d.email || null,
                    phone: d.phone || null,
                    hash,
                },
                tx,
            );
            if (roleRow.recordset[0].role_name === "Sales Consultant") {
                const exists = await query(`SELECT user_id FROM Sales_Consultant WHERE user_id=@id`, { id: Number(req.params.id) }, tx);
                if (exists.recordset.length)
                    await query(
                        `UPDATE Sales_Consultant SET specialization=@spec,sales_target=@target WHERE user_id=@id`,
                        { id: Number(req.params.id), spec: d.specialization || null, target: Number(d.sales_target || 0) },
                        tx,
                    );
                else
                    await query(
                        `INSERT INTO Sales_Consultant(user_id,specialization,availability_status,sales_target) VALUES(@id,@spec,'Available',@target)`,
                        { id: Number(req.params.id), spec: d.specialization || null, target: Number(d.sales_target || 0) },
                        tx,
                    );
            } else await query(`UPDATE Sales_Consultant SET availability_status='Unavailable' WHERE user_id=@id`, { id: Number(req.params.id) }, tx);
            if (roleRow.recordset[0].role_name === "Workshop Manager") {
                if (!d.workshop_id) throw new Error("Workshop Manager accounts require a workshop assignment.");
                const wm = await query(`SELECT user_id FROM Workshop_Manager WHERE user_id=@id`, { id: Number(req.params.id) }, tx);
                if (wm.recordset.length)
                    await query(
                        `UPDATE Workshop_Manager SET workshop_id=@workshop WHERE user_id=@id`,
                        { id: Number(req.params.id), workshop: Number(d.workshop_id) },
                        tx,
                    );
                else
                    await query(
                        `INSERT INTO Workshop_Manager(user_id,workshop_id) VALUES(@user,@workshop)`,
                        { user: Number(req.params.id), workshop: Number(d.workshop_id) },
                        tx,
                    );
            } else await query(`DELETE FROM Workshop_Manager WHERE user_id=@id`, { id: Number(req.params.id) }, tx);
            await tx.commit();
            await audit(req.user.id, "UPDATE", "App_User", req.params.id, d.username);
            res.json({ ok: true });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/users/:id/status",
    auth,
    permit("users.write"),
    route(async (req, res) => {
        if (Number(req.params.id) === Number(req.user.id) && req.body.is_active === false)
            return res.status(400).json({ error: "You cannot deactivate your own account." });
        await query(`UPDATE App_User SET is_active=@active WHERE user_id=@id`, { id: Number(req.params.id), active: Boolean(req.body.is_active) });
        await audit(req.user.id, "USER_STATUS", "App_User", req.params.id, req.body.is_active ? "active" : "inactive");
        res.json({ ok: true });
    }),
);

router.get(
    "/api/role-permissions",
    auth,
    permit("admin", "rolepermissions.write"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT r.role_id,r.role_name,p.permission_id,p.permission_name,p.description,CASE WHEN rp.permission_id IS NULL THEN 0 ELSE 1 END AS assigned FROM Role r CROSS JOIN Permission p LEFT JOIN Role_Permission rp ON rp.role_id=r.role_id AND rp.permission_id=p.permission_id ORDER BY r.role_id,p.permission_name`,
                )
            ).recordset,
        ),
    ),
);

router.put(
    "/api/role-permissions/:roleId",
    auth,
    permit("admin", "rolepermissions.write"),
    route(async (req, res) => {
        const permissions = (req.body.permission_ids || []).map(Number).filter(Number.isFinite);
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin();
        try {
            await query(`DELETE FROM Role_Permission WHERE role_id=@role`, { role: Number(req.params.roleId) }, tx);
            for (const id of permissions)
                await query(
                    `INSERT INTO Role_Permission(role_id,permission_id) VALUES(@role,@permission)`,
                    { role: Number(req.params.roleId), permission: id },
                    tx,
                );
            await tx.commit();
            await audit(req.user.id, "RBAC_UPDATE", "Role_Permission", req.params.roleId, permissions.join(","));
            res.json({ ok: true });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/audit",
    auth,
    permit("audit.read"),
    route(async (_req, res) =>
        res.json(
            (await query(`SELECT TOP 500 a.*,u.full_name FROM Audit_Log a LEFT JOIN App_User u ON u.user_id=a.user_id ORDER BY logged_at DESC`))
                .recordset,
        ),
    ),
);

const viewQueries = {
    consultantInventory: `SELECT * FROM vw_Consultant_Inventory ORDER BY vehicle_id DESC`,
    financeMargin: `SELECT * FROM vw_Finance_VehicleMargin ORDER BY vehicle_id DESC`,
    paymentSummary: `SELECT * FROM vw_Booking_PaymentSummary ORDER BY booking_date DESC`,
    stockAlerts: `SELECT * FROM vw_Branch_StockAlerts ORDER BY branch_name,item_name`,
    workshopQueue: `SELECT * FROM vw_Workshop_JobQueue ORDER BY opened_at DESC`,
    salesByBranchModel: `SELECT * FROM vw_Sales_ByBranchModel ORDER BY branch_name,make,model_name`,
    approvalWorkflow: `SELECT * FROM vw_Approval_Workflow ORDER BY requested_at DESC`,
};

router.get(
    "/api/roles/detail",
    auth,
    permit("admin"),
    route(async (_req, res) => res.json((await query(`SELECT * FROM Role ORDER BY role_id`)).recordset)),
);

router.get(
    "/api/permissions/detail",
    auth,
    permit("admin"),
    route(async (_req, res) => res.json((await query(`SELECT * FROM Permission ORDER BY permission_id`)).recordset)),
);

module.exports = router;
