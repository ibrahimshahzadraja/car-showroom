const express = require("express");
const router = express.Router();
const { poolPromise, sql, query, auth, permit, route, audit } = require("../utils/shared");

router.get(
    "/api/workshops",
    auth,
    permit("workshops.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT w.*,b.branch_name,(SELECT COUNT(*) FROM Service_Job sj WHERE sj.workshop_id=w.workshop_id AND sj.status NOT IN ('Completed','Closed')) active_jobs FROM Workshop w JOIN Branch b ON b.branch_id=w.branch_id ORDER BY w.workshop_name`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/workshops",
    auth,
    permit("workshops.write"),
    route(async (req, res) => {
        const d = req.body;
        const r = await query(`INSERT INTO Workshop(branch_id,workshop_name,capacity) OUTPUT INSERTED.workshop_id VALUES(@branch,@name,@capacity)`, {
            branch: Number(d.branch_id),
            name: d.workshop_name,
            capacity: Number(d.capacity),
        });
        await audit(req.user.id, "CREATE", "Workshop", r.recordset[0].workshop_id, d.workshop_name);
        res.status(201).json({ id: r.recordset[0].workshop_id });
    }),
);

router.get(
    "/api/bays",
    auth,
    permit("bays.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT sb.*,w.workshop_name,b.branch_name FROM Service_Bay sb JOIN Workshop w ON w.workshop_id=sb.workshop_id JOIN Branch b ON b.branch_id=w.branch_id ORDER BY w.workshop_name,sb.bay_no`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/bays",
    auth,
    permit("bays.write"),
    route(async (req, res) => {
        const d = req.body;
        await query(`INSERT INTO Service_Bay(workshop_id,bay_no,bay_code,status) VALUES(@workshop,@no,@code,'Available')`, {
            workshop: Number(d.workshop_id),
            no: Number(d.bay_no),
            code: d.bay_code,
        });
        await audit(req.user.id, "CREATE", "Service_Bay", d.bay_no, d.bay_code);
        res.status(201).json({ ok: true });
    }),
);

router.patch(
    "/api/bays/:workshop/:bay",
    auth,
    permit("bays.write"),
    route(async (req, res) => {
        if (!["Available", "Occupied", "Maintenance"].includes(req.body.status))
            return res.status(400).json({ error: "Invalid service bay status." });
        await query(`UPDATE Service_Bay SET status=@status WHERE workshop_id=@workshop AND bay_no=@bay`, {
            workshop: Number(req.params.workshop),
            bay: Number(req.params.bay),
            status: req.body.status,
        });
        await audit(req.user.id, "UPDATE", "Service_Bay", req.params.bay, req.body.status);
        res.json({ ok: true });
    }),
);

router.get(
    "/api/service-jobs",
    auth,
    permit("service.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT sj.*,c.full_name customer,v.chassis_no,w.workshop_name,sb.bay_code FROM Service_Job sj JOIN Customer c ON c.customer_id=sj.customer_id JOIN Vehicle v ON v.vehicle_id=sj.vehicle_id JOIN Workshop w ON w.workshop_id=sj.workshop_id LEFT JOIN Service_Bay sb ON sb.workshop_id=sj.workshop_id AND sb.bay_no=sj.bay_no ORDER BY sj.opened_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/service-jobs",
    auth,
    permit("service.write"),
    route(async (req, res) => {
        const d = req.body;
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            if (d.bay_no) {
                const bay = await query(
                    `SELECT status FROM Service_Bay WITH (UPDLOCK,HOLDLOCK) WHERE workshop_id=@workshop AND bay_no=@bay`,
                    { workshop: Number(d.workshop_id), bay: Number(d.bay_no) },
                    tx,
                );
                if (!bay.recordset[0] || bay.recordset[0].status !== "Available") throw new Error("Selected bay is not available.");
            }
            const r = await query(
                `INSERT INTO Service_Job(customer_id,vehicle_id,workshop_id,bay_no,job_type,priority,status,is_warranty,due_date,labor_cost) OUTPUT INSERTED.job_id VALUES(@customer,@vehicle,@workshop,@bay,@type,@priority,'Open',@warranty,@due,@labor)`,
                {
                    customer: Number(d.customer_id),
                    vehicle: Number(d.vehicle_id),
                    workshop: Number(d.workshop_id),
                    bay: d.bay_no ? Number(d.bay_no) : null,
                    type: d.job_type,
                    priority: d.priority || "Normal",
                    warranty: Boolean(d.is_warranty),
                    due: d.due_date || null,
                    labor: Number(d.labor_cost || 0),
                },
                tx,
            );
            if (d.bay_no)
                await query(
                    `UPDATE Service_Bay SET status='Occupied' WHERE workshop_id=@workshop AND bay_no=@bay`,
                    { workshop: Number(d.workshop_id), bay: Number(d.bay_no) },
                    tx,
                );
            await tx.commit();
            await audit(req.user.id, "CREATE", "Service_Job", r.recordset[0].job_id, d.job_type);
            res.status(201).json({ id: r.recordset[0].job_id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/service-jobs/:id",
    auth,
    permit("service.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!["Open", "In Progress", "Waiting Parts", "Completed", "Closed"].includes(d.status))
            return res.status(400).json({ error: "Invalid service-job status." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const old = await query(
                `SELECT workshop_id,bay_no,status FROM Service_Job WITH (UPDLOCK,HOLDLOCK) WHERE job_id=@id`,
                { id: Number(req.params.id) },
                tx,
            );
            if (!old.recordset[0]) throw new Error("Service job not found.");
            await query(
                `UPDATE Service_Job SET status=@status,priority=@priority,due_date=@due,labor_cost=@labor,bay_no=@bay WHERE job_id=@id`,
                {
                    id: Number(req.params.id),
                    status: d.status,
                    priority: d.priority || "Normal",
                    due: d.due_date || null,
                    labor: Number(d.labor_cost || 0),
                    bay: d.bay_no ? Number(d.bay_no) : null,
                },
                tx,
            );
            if (["Completed", "Closed"].includes(d.status) && old.recordset[0].bay_no)
                await query(
                    `UPDATE Service_Bay SET status='Available' WHERE workshop_id=@workshop AND bay_no=@bay`,
                    { workshop: old.recordset[0].workshop_id, bay: old.recordset[0].bay_no },
                    tx,
                );
            if (!["Completed", "Closed"].includes(d.status) && old.recordset[0].bay_no && ["Completed", "Closed"].includes(old.recordset[0].status)) {
                const bay = await query(
                    `SELECT status FROM Service_Bay WITH (UPDLOCK,HOLDLOCK) WHERE workshop_id=@workshop AND bay_no=@bay`,
                    { workshop: old.recordset[0].workshop_id, bay: old.recordset[0].bay_no },
                    tx,
                );
                if (!bay.recordset[0] || bay.recordset[0].status !== "Available")
                    throw new Error("The job cannot be reopened because its bay is unavailable.");
                await query(
                    `UPDATE Service_Bay SET status='Occupied' WHERE workshop_id=@workshop AND bay_no=@bay`,
                    { workshop: old.recordset[0].workshop_id, bay: old.recordset[0].bay_no },
                    tx,
                );
            }
            await tx.commit();
            await audit(req.user.id, "UPDATE", "Service_Job", req.params.id, JSON.stringify(d));
            res.json({ ok: true });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/job-parts",
    auth,
    permit("jobparts.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT jp.*,sj.job_type,sj.status job_status,it.sku,it.item_name,w.workshop_name FROM Job_Part jp JOIN Service_Job sj ON sj.job_id=jp.job_id JOIN Inventory_Item it ON it.item_id=jp.item_id JOIN Workshop w ON w.workshop_id=sj.workshop_id ORDER BY jp.job_id`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/job-parts",
    auth,
    permit("jobparts.write"),
    route(async (req, res) => {
        const d = req.body;
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            await tx.commit();
            await audit(req.user.id, "PART_ISSUE", "Job_Part", d.job_id, `${d.item_id} x ${d.quantity_issued}`);
            res.status(201).json({ ok: true, trigger: "trg_JobPart_StockIssue", stockDeducted: true });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

// Transfers and approvals

router.get(
    "/api/workshop-managers",
    auth,
    permit("workshops.read", "admin"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT wm.user_id,u.full_name,u.username,wm.workshop_id,w.workshop_name,b.branch_name FROM Workshop_Manager wm JOIN App_User u ON u.user_id=wm.user_id JOIN Workshop w ON w.workshop_id=wm.workshop_id JOIN Branch b ON b.branch_id=w.branch_id ORDER BY u.full_name`,
                )
            ).recordset,
        ),
    ),
);

module.exports = router;
