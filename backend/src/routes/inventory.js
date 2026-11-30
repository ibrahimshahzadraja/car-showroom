const express = require("express");
const router = express.Router();
const { poolPromise, sql, query, auth, permit, route, audit, allCaps } = require("../utils/shared");

router.get(
    "/api/items",
    auth,
    permit("items.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT i.*,p.part_category,a.accessory_category FROM Inventory_Item i LEFT JOIN Part p ON p.item_id=i.item_id LEFT JOIN Accessory a ON a.item_id=i.item_id ORDER BY i.item_name`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/items",
    auth,
    permit("items.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!["Part", "Accessory"].includes(d.item_type)) return res.status(400).json({ error: "Item type must be Part or Accessory." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const r = await query(
                `INSERT INTO Inventory_Item(sku,item_name,unit_price,item_type) OUTPUT INSERTED.item_id VALUES(@sku,@name,@price,@type)`,
                { sku: d.sku, name: d.item_name, price: Number(d.unit_price || 0), type: d.item_type },
                tx,
            );
            const id = r.recordset[0].item_id;
            if (d.item_type === "Part")
                await query(`INSERT INTO Part(item_id,part_category) VALUES(@id,@category)`, { id, category: d.category || null }, tx);
            if (d.item_type === "Accessory")
                await query(`INSERT INTO Accessory(item_id,accessory_category) VALUES(@id,@category)`, { id, category: d.category || null }, tx);
            await tx.commit();
            await audit(req.user.id, "CREATE", "Inventory_Item", id, d.item_name);
            res.status(201).json({ id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/items/:id",
    auth,
    permit("items.write"),
    route(async (req, res) => {
        const d = req.body;
        await query(`UPDATE Inventory_Item SET item_name=@name,unit_price=@price WHERE item_id=@id`, {
            id: Number(req.params.id),
            name: d.item_name,
            price: Number(d.unit_price),
        });
        await audit(req.user.id, "UPDATE", "Inventory_Item", req.params.id, JSON.stringify(d));
        res.json({ ok: true });
    }),
);

router.get(
    "/api/stock",
    auth,
    permit("stock.read"),
    route(async (_req, res) => res.json((await query(`SELECT * FROM vw_Branch_StockAlerts ORDER BY branch_name,item_name`)).recordset)),
);

router.patch(
    "/api/stock",
    auth,
    permit("stock.write"),
    route(async (req, res) => {
        const d = req.body;
        if (
            !Number.isInteger(Number(d.quantity)) ||
            Number(d.quantity) < 0 ||
            !Number.isInteger(Number(d.reorder_level ?? 0)) ||
            Number(d.reorder_level ?? 0) < 0
        )
            return res.status(400).json({ error: "Stock quantity and reorder level must be non-negative whole numbers." });
        await query(`UPDATE Branch_Stock SET quantity_on_hand=@qty,reorder_level=@reorder WHERE branch_id=@branch AND item_id=@item`, {
            qty: Number(d.quantity),
            reorder: d.reorder_level !== undefined ? Number(d.reorder_level) : 0,
            branch: Number(d.branch_id),
            item: Number(d.item_id),
        });
        await audit(req.user.id, "ADJUST", "Branch_Stock", d.item_id, `branch=${d.branch_id}; qty=${d.quantity}`);
        res.json({ ok: true, trigger: "trg_BranchStock_NoNegative" });
    }),
);

router.post(
    "/api/stock/receipts",
    auth,
    permit("stock.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!Number.isInteger(Number(d.quantity)) || Number(d.quantity) <= 0)
            return res.status(400).json({ error: "Receipt quantity must be a positive whole number." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const exists = await query(
                `SELECT quantity_on_hand FROM Branch_Stock WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch AND item_id=@item`,
                { branch: Number(d.branch_id), item: Number(d.item_id) },
                tx,
            );
            if (exists.recordset.length)
                await query(
                    `UPDATE Branch_Stock SET quantity_on_hand=quantity_on_hand+@qty,reorder_level=@reorder WHERE branch_id=@branch AND item_id=@item`,
                    { branch: Number(d.branch_id), item: Number(d.item_id), qty: Number(d.quantity), reorder: Number(d.reorder_level || 0) },
                    tx,
                );
            else
                await query(
                    `INSERT INTO Branch_Stock(branch_id,item_id,quantity_on_hand,reorder_level) VALUES(@branch,@item,@qty,@reorder)`,
                    { branch: Number(d.branch_id), item: Number(d.item_id), qty: Number(d.quantity), reorder: Number(d.reorder_level || 0) },
                    tx,
                );
            await tx.commit();
            await audit(req.user.id, "RECEIPT", "Branch_Stock", d.item_id, `+${d.quantity}`);
            res.json({ ok: true });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/transfers",
    auth,
    permit("transfers.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT vt.*,v.chassis_no,vm.make,vm.model_name,fb.branch_name from_branch_name,tb.branch_name to_branch_name from Vehicle_Transfer vt JOIN Vehicle v ON v.vehicle_id=vt.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id JOIN Branch fb ON fb.branch_id=vt.from_branch_id JOIN Branch tb ON tb.branch_id=vt.to_branch_id ORDER BY requested_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/transfers",
    auth,
    permit("transfers.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.vehicle_id || !d.from_branch_id || !d.to_branch_id || Number(d.from_branch_id) === Number(d.to_branch_id))
            throw new Error("Choose a vehicle and two different branches.");
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const check = await query(
                `SELECT status,branch_id FROM Vehicle WITH (UPDLOCK,HOLDLOCK) WHERE vehicle_id=@id`,
                { id: Number(d.vehicle_id) },
                tx,
            );
            if (!check.recordset[0] || check.recordset[0].status !== "Available")
                throw new Error("Only Available vehicles can be requested for transfer.");
            if (Number(check.recordset[0].branch_id) !== Number(d.from_branch_id))
                throw new Error("The selected From branch does not match the vehicle’s current branch.");
            const pending = await query(
                `SELECT COUNT(*) AS count FROM Vehicle_Transfer WITH (UPDLOCK,HOLDLOCK) WHERE vehicle_id=@vehicle AND status IN ('Requested','Approved')`,
                { vehicle: Number(d.vehicle_id) },
                tx,
            );
            if (Number(pending.recordset[0].count) > 0) throw new Error("This vehicle already has an active transfer request.");
            const vt = await query(
                `INSERT INTO Vehicle_Transfer(vehicle_id,from_branch_id,to_branch_id,status) OUTPUT INSERTED.transfer_id VALUES(@vehicle,@from,@to,'Requested')`,
                { vehicle: Number(d.vehicle_id), from: Number(d.from_branch_id), to: Number(d.to_branch_id) },
                tx,
            );
            const transferId = vt.recordset[0].transfer_id;
            const ap = await query(
                `INSERT INTO Approval_Request(requested_by,request_type,status) OUTPUT INSERTED.approval_id VALUES(@user,'Transfer','Pending')`,
                { user: req.user.id },
                tx,
            );
            await query(
                `INSERT INTO Transfer_Request(approval_id,transfer_id,remarks) VALUES(@approval,@transfer,@remarks)`,
                { approval: ap.recordset[0].approval_id, transfer: transferId, remarks: d.remarks || null },
                tx,
            );
            await query(
                `INSERT INTO Approval_History(approval_id,step_no,decided_by,decision,remarks) VALUES(@approval,1,@user,'Pending',@remarks)`,
                { approval: ap.recordset[0].approval_id, user: req.user.id, remarks: d.remarks || "Awaiting transfer review" },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "TRANSFER_REQUEST", "Vehicle_Transfer", transferId, `to branch ${d.to_branch_id}`);
            res.status(201).json({ id: transferId, approvalId: ap.recordset[0].approval_id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/transfers/:id",
    auth,
    permit("transfers.write", "approvals.write"),
    route(async (req, res) => {
        const status = req.body.status;
        if (["Approved", "Rejected"].includes(status) && !allCaps(req).some((c) => c === "*" || c === "approvals.write"))
            return res.status(403).json({ error: "Approval permission required. Use the Approval Queue." });
        if (!["Requested", "Approved", "Rejected", "Completed", "Cancelled"].includes(status))
            return res.status(400).json({ error: "Invalid transfer status." });
        if (status === "Completed") {
            const pool = await poolPromise;
            const tx = new sql.Transaction(pool);
            await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
            try {
                const transfer = await query(
                    `SELECT * FROM Vehicle_Transfer WITH (UPDLOCK,HOLDLOCK) WHERE transfer_id=@id`,
                    { id: Number(req.params.id) },
                    tx,
                );
                if (!transfer.recordset[0] || transfer.recordset[0].status !== "Approved")
                    throw new Error("Transfer must be approved before completion.");
                await query(
                    `UPDATE Vehicle SET branch_id=@to WHERE vehicle_id=@vehicle`,
                    { to: transfer.recordset[0].to_branch_id, vehicle: transfer.recordset[0].vehicle_id },
                    tx,
                );
                await query(
                    `UPDATE Vehicle_Transfer SET status='Completed',completed_at=SYSDATETIME() WHERE transfer_id=@id`,
                    { id: Number(req.params.id) },
                    tx,
                );
                await tx.commit();
            } catch (e) {
                await tx.rollback();
                throw e;
            }
        } else await query(`UPDATE Vehicle_Transfer SET status=@status WHERE transfer_id=@id`, { status, id: Number(req.params.id) });
        await audit(req.user.id, "TRANSFER_STATUS", "Vehicle_Transfer", req.params.id, status);
        res.json({ ok: true });
    }),
);

router.get(
    "/api/transfer-requests",
    auth,
    permit("transfers.read", "approvals.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT tr.*,ar.status approval_status,ar.requested_at,ar.requested_by,u.full_name requester,vt.vehicle_id,vt.from_branch_id,vt.to_branch_id,vt.status transfer_status,v.chassis_no FROM Transfer_Request tr JOIN Approval_Request ar ON ar.approval_id=tr.approval_id JOIN App_User u ON u.user_id=ar.requested_by JOIN Vehicle_Transfer vt ON vt.transfer_id=tr.transfer_id JOIN Vehicle v ON v.vehicle_id=vt.vehicle_id ORDER BY ar.requested_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/parts",
    auth,
    permit("items.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT p.item_id,it.sku,it.item_name,it.unit_price,p.part_category FROM Part p JOIN Inventory_Item it ON it.item_id=p.item_id ORDER BY it.item_name`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/accessories",
    auth,
    permit("items.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT a.item_id,it.sku,it.item_name,it.unit_price,a.accessory_category FROM Accessory a JOIN Inventory_Item it ON it.item_id=a.item_id ORDER BY it.item_name`,
                )
            ).recordset,
        ),
    ),
);

module.exports = router;
