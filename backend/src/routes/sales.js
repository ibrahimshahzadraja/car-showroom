const express = require("express");
const router = express.Router();
const { poolPromise, sql, query, auth, permit, route, audit } = require("../utils/shared");

router.get(
    "/api/inquiries",
    auth,
    permit("inquiries.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT i.*,c.full_name customer,b.branch_name,vm.make,vm.model_name,u.full_name consultant FROM Inquiry i JOIN Customer c ON c.customer_id=i.customer_id JOIN Branch b ON b.branch_id=i.branch_id JOIN Vehicle_Model vm ON vm.model_id=i.model_id LEFT JOIN App_User u ON u.user_id=i.consultant_id ORDER BY i.created_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/inquiries",
    auth,
    permit("inquiries.write"),
    route(async (req, res) => {
        const d = req.body;
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            if (d.consultant_id) {
                const consultant = await query(
                    `SELECT availability_status FROM Sales_Consultant WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@id`,
                    { id: Number(d.consultant_id) },
                    tx,
                );
                if (!consultant.recordset[0] || consultant.recordset[0].availability_status !== "Available")
                    throw new Error("Selected consultant is not available.");
                await query(`UPDATE Sales_Consultant SET availability_status='Assigned' WHERE user_id=@id`, { id: Number(d.consultant_id) }, tx);
            }
            const r = await query(
                `INSERT INTO Inquiry(customer_id,branch_id,model_id,consultant_id,inquiry_type,variant_interest,priority,status) OUTPUT INSERTED.inquiry_id VALUES(@customer,@branch,@model,@consultant,@type,@variant,@priority,'New')`,
                {
                    customer: Number(d.customer_id),
                    branch: Number(d.branch_id),
                    model: Number(d.model_id),
                    consultant: d.consultant_id ? Number(d.consultant_id) : null,
                    type: d.inquiry_type,
                    variant: d.variant_interest || null,
                    priority: d.priority || "Normal",
                },
                tx,
            );
            const id = r.recordset[0].inquiry_id;
            await query(`INSERT INTO Inquiry_Status_History(inquiry_id,status_seq,old_status,new_status) VALUES(@id,1,NULL,'New')`, { id }, tx);
            await tx.commit();
            await audit(req.user.id, "CREATE", "Inquiry", id, d.inquiry_type);
            res.status(201).json({ id, consultantAssigned: Boolean(d.consultant_id) });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/inquiries/:id",
    auth,
    permit("inquiries.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!["New", "Contacted", "Negotiation", "Test Drive", "Won", "Lost"].includes(d.status))
            return res.status(400).json({ error: "Invalid inquiry status." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const before = await query(
                `SELECT status,consultant_id FROM Inquiry WITH (UPDLOCK,HOLDLOCK) WHERE inquiry_id=@id`,
                { id: Number(req.params.id) },
                tx,
            );
            if (!before.recordset[0]) throw new Error("Inquiry not found.");
            const oldStatus = before.recordset[0].status;
            const oldConsultant = before.recordset[0].consultant_id;
            const newConsultant = d.consultant_id ? Number(d.consultant_id) : null;
            if (newConsultant && newConsultant !== oldConsultant) {
                const next = await query(
                    `SELECT availability_status FROM Sales_Consultant WITH (UPDLOCK,HOLDLOCK) WHERE user_id=@id`,
                    { id: newConsultant },
                    tx,
                );
                if (!next.recordset[0] || next.recordset[0].availability_status !== "Available")
                    throw new Error("Selected consultant is not available.");
                await query(`UPDATE Sales_Consultant SET availability_status='Assigned' WHERE user_id=@id`, { id: newConsultant }, tx);
            }
            await query(
                `UPDATE Inquiry SET status=@status,priority=@priority,consultant_id=@consultant,first_contacted_at=CASE WHEN @status='Contacted' AND first_contacted_at IS NULL THEN SYSDATETIME() ELSE first_contacted_at END WHERE inquiry_id=@id`,
                { id: Number(req.params.id), status: d.status, priority: d.priority || "Normal", consultant: newConsultant },
                tx,
            );
            if (oldStatus !== d.status)
                await query(
                    `INSERT INTO Inquiry_Status_History(inquiry_id,status_seq,old_status,new_status) SELECT @id,ISNULL(MAX(status_seq),0)+1,@old,@new FROM Inquiry_Status_History WHERE inquiry_id=@id`,
                    { id: Number(req.params.id), old: oldStatus, new: d.status },
                    tx,
                );
            if (oldConsultant && oldConsultant !== newConsultant) {
                const remaining = await query(
                    `SELECT COUNT(*) count FROM Inquiry WHERE consultant_id=@consultant AND inquiry_id<>@inquiry AND status NOT IN ('Won','Lost')`,
                    { consultant: oldConsultant, inquiry: Number(req.params.id) },
                    tx,
                );
                if (Number(remaining.recordset[0].count) === 0)
                    await query(`UPDATE Sales_Consultant SET availability_status='Available' WHERE user_id=@id`, { id: oldConsultant }, tx);
            }
            if (oldConsultant && ["Won", "Lost"].includes(d.status)) {
                const remaining = await query(
                    `SELECT COUNT(*) count FROM Inquiry WHERE consultant_id=@consultant AND inquiry_id<>@inquiry AND status NOT IN ('Won','Lost')`,
                    { consultant: oldConsultant, inquiry: Number(req.params.id) },
                    tx,
                );
                if (Number(remaining.recordset[0].count) === 0)
                    await query(`UPDATE Sales_Consultant SET availability_status='Available' WHERE user_id=@id`, { id: oldConsultant }, tx);
            }
            await tx.commit();
            await audit(req.user.id, "UPDATE", "Inquiry", req.params.id, `${oldStatus} -> ${d.status}`);
            res.json({ ok: true, historyRecorded: oldStatus !== d.status });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/testdrives",
    auth,
    permit("testdrives.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT td.*,i.customer_id,c.full_name customer,v.chassis_no,vm.make,vm.model_name FROM Test_Drive td JOIN Inquiry i ON i.inquiry_id=td.inquiry_id JOIN Customer c ON c.customer_id=i.customer_id JOIN Vehicle v ON v.vehicle_id=td.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id ORDER BY scheduled_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/testdrives",
    auth,
    permit("testdrives.write"),
    route(async (req, res) => {
        const d = req.body;
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const vehicle = await query(
                `SELECT status FROM Vehicle WITH (UPDLOCK,HOLDLOCK) WHERE vehicle_id=@vehicle`,
                { vehicle: Number(d.vehicle_id) },
                tx,
            );
            if (!vehicle.recordset[0] || vehicle.recordset[0].status !== "Available")
                throw new Error("Test drives can only be scheduled for available vehicles.");
            const conflict = await query(
                `SELECT COUNT(*) AS count FROM Test_Drive WITH (UPDLOCK,HOLDLOCK) WHERE vehicle_id=@vehicle AND status='Scheduled' AND scheduled_at BETWEEN @start AND DATEADD(hour,1,@start)`,
                { vehicle: Number(d.vehicle_id), start: d.scheduled_at },
                tx,
            );
            if (Number(conflict.recordset[0].count) > 0) throw new Error("This vehicle already has a test drive scheduled within the selected hour.");
            const r = await query(
                `INSERT INTO Test_Drive(inquiry_id,vehicle_id,scheduled_at,status) OUTPUT INSERTED.test_drive_id VALUES(@inquiry,@vehicle,@date,'Scheduled')`,
                { inquiry: Number(d.inquiry_id), vehicle: Number(d.vehicle_id), date: d.scheduled_at },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "CREATE", "Test_Drive", r.recordset[0].test_drive_id, d.scheduled_at);
            res.status(201).json({ id: r.recordset[0].test_drive_id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/testdrives/:id",
    auth,
    permit("testdrives.write"),
    route(async (req, res) => {
        if (!["Scheduled", "Completed", "Cancelled", "No Show"].includes(req.body.status))
            return res.status(400).json({ error: "Invalid test-drive status." });
        await query(`UPDATE Test_Drive SET status=@status WHERE test_drive_id=@id`, { id: Number(req.params.id), status: req.body.status });
        await audit(req.user.id, "UPDATE", "Test_Drive", req.params.id, req.body.status);
        res.json({ ok: true });
    }),
);

// Bookings. The SQL trigger reserves the vehicle; SERIALIZABLE and locking prevent double booking.

router.get(
    "/api/bookings",
    auth,
    permit("bookings.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT bk.*,c.full_name customer,v.chassis_no,vm.make,vm.model_name,u.full_name consultant FROM Booking bk JOIN Customer c ON c.customer_id=bk.customer_id JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id LEFT JOIN App_User u ON u.user_id=bk.consultant_id ORDER BY bk.booking_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/bookings",
    auth,
    permit("bookings.write"),
    route(async (req, res) => {
        const d = req.body;
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const lock = await query(
                `SELECT status FROM Vehicle WITH (UPDLOCK,HOLDLOCK) WHERE vehicle_id=@vehicle`,
                { vehicle: Number(d.vehicle_id) },
                tx,
            );
            if (!lock.recordset[0] || lock.recordset[0].status !== "Available")
                throw new Error("Vehicle is not available. Refresh the list and select another vehicle.");
            const result = await query(
                `INSERT INTO Booking(customer_id,vehicle_id,consultant_id,inquiry_id,status,advance_amount) OUTPUT INSERTED.booking_id VALUES(@customer,@vehicle,@consultant,@inquiry,'Pending',@advance)`,
                {
                    customer: Number(d.customer_id),
                    vehicle: Number(d.vehicle_id),
                    consultant: d.consultant_id ? Number(d.consultant_id) : null,
                    inquiry: d.inquiry_id ? Number(d.inquiry_id) : null,
                    advance: Number(d.advance_amount || 0),
                },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "CREATE", "Booking", result.recordset[0].booking_id, `vehicle=${d.vehicle_id}`);
            res.status(201).json({ id: result.recordset[0].booking_id, trigger: "trg_Booking_ReserveVehicle", vehicleStatus: "Reserved" });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/bookings/:id/status",
    auth,
    permit("bookings.write"),
    route(async (req, res) => {
        const status = req.body.status;
        const allowed = ["Pending", "Confirmed", "Cancelled", "Sold", "Delivered"];
        if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid booking status." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const booking = await query(
                `SELECT bk.vehicle_id,bk.status booking_status,v.status vehicle_status FROM Booking bk WITH (UPDLOCK,HOLDLOCK) JOIN Vehicle v WITH (UPDLOCK,HOLDLOCK) ON v.vehicle_id=bk.vehicle_id WHERE bk.booking_id=@id`,
                { id: Number(req.params.id) },
                tx,
            );
            if (!booking.recordset[0]) throw new Error("Booking not found.");
            const vehicleId = booking.recordset[0].vehicle_id;
            const vehicleStatus = booking.recordset[0].vehicle_status;
            const current = booking.recordset[0].booking_status;
            const transitions = {
                Pending: ["Confirmed", "Cancelled"],
                Confirmed: ["Sold", "Cancelled"],
                Sold: ["Delivered"],
                Delivered: [],
                Cancelled: [],
            };
            if (current !== status && !transitions[current]?.includes(status))
                throw new Error(`Invalid booking transition: ${current} -> ${status}.`);
            if (status === "Sold")
                await query(`UPDATE Vehicle SET status='Sold' WHERE vehicle_id=@id AND status NOT IN ('Sold','Delivered')`, { id: vehicleId }, tx);
            if (status === "Delivered") {
                if (vehicleStatus !== "Sold") throw new Error("Mark the booking Sold first. Vehicle trigger requires Sold before Delivered.");
                await query(`UPDATE Vehicle SET status='Delivered' WHERE vehicle_id=@id`, { id: vehicleId }, tx);
            }
            if (status === "Cancelled") {
                if (["Sold", "Delivered"].includes(vehicleStatus)) throw new Error("A sold or delivered vehicle booking cannot be cancelled.");
                if (vehicleStatus === "Reserved") await query(`UPDATE Vehicle SET status='Available' WHERE vehicle_id=@id`, { id: vehicleId }, tx);
            }
            await query(
                `UPDATE Booking SET status=@status,delivered_at=CASE WHEN @status='Delivered' THEN SYSDATETIME() ELSE delivered_at END WHERE booking_id=@id`,
                { status, id: Number(req.params.id) },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "UPDATE", "Booking", req.params.id, status);
            res.json({
                ok: true,
                vehicleStatus:
                    status === "Sold"
                        ? "Sold"
                        : status === "Delivered"
                          ? "Delivered"
                          : status === "Cancelled" && vehicleStatus === "Reserved"
                            ? "Available"
                            : vehicleStatus,
            });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/consultants",
    auth,
    permit("consultants.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT sc.*,u.full_name,u.username,u.branch_id,b.branch_name FROM Sales_Consultant sc JOIN App_User u ON u.user_id=sc.user_id LEFT JOIN Branch b ON b.branch_id=u.branch_id ORDER BY u.full_name`,
                )
            ).recordset,
        ),
    ),
);

router.patch(
    "/api/consultants/:id",
    auth,
    permit("consultants.write"),
    route(async (req, res) => {
        const d = req.body;
        if (d.availability_status && !["Available", "Assigned", "Unavailable"].includes(d.availability_status))
            return res.status(400).json({ error: "Invalid consultant availability." });
        await query(
            `UPDATE Sales_Consultant SET specialization=@specialization,availability_status=@availability,sales_target=@target WHERE user_id=@id`,
            {
                id: Number(req.params.id),
                specialization: d.specialization || null,
                availability: d.availability_status,
                target: Number(d.sales_target || 0),
            },
        );
        await audit(req.user.id, "UPDATE", "Sales_Consultant", req.params.id, JSON.stringify(d));
        res.json({ ok: true });
    }),
);

// Admin accounts, role/permission catalog, RBAC matrix, audit log

router.get(
    "/api/inquiry-history",
    auth,
    permit("inquiries.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT h.*,c.full_name customer,vm.make,vm.model_name FROM Inquiry_Status_History h JOIN Inquiry i ON i.inquiry_id=h.inquiry_id JOIN Customer c ON c.customer_id=i.customer_id JOIN Vehicle_Model vm ON vm.model_id=i.model_id ORDER BY h.changed_at DESC`,
                )
            ).recordset,
        ),
    ),
);

module.exports = router;
