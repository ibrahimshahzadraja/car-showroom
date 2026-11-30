const express = require("express");
const router = express.Router();
const { poolPromise, sql, query, auth, permit, route, audit } = require("../utils/shared");

router.get(
    "/api/available-vehicles",
    auth,
    permit("vehicles.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT v.vehicle_id,v.branch_id,b.branch_name,v.model_id,vm.make,vm.model_name,v.chassis_no,v.variant,v.colour,v.vehicle_condition,v.status,v.selling_price FROM Vehicle v JOIN Branch b ON b.branch_id=v.branch_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id WHERE v.status='Available' ORDER BY v.vehicle_id DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/vehicles",
    auth,
    permit("vehicles.read"),
    route(async (req, res) => {
        const sqlText = `SELECT v.vehicle_id,v.model_id,v.branch_id,b.branch_name,vm.make,vm.model_name,vm.body_type,v.chassis_no,v.variant,v.colour,v.vehicle_condition,v.status,v.selling_price${(req.user.capabilities || []).includes("*") || (req.user.capabilities || []).includes("finance.read") ? ",v.purchase_cost" : ""},nv.warranty_months,uv.odometer_km,uv.trade_in_value,uv.trade_in_date FROM Vehicle v JOIN Branch b ON b.branch_id=v.branch_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id LEFT JOIN New_Vehicle nv ON nv.vehicle_id=v.vehicle_id LEFT JOIN Used_Vehicle uv ON uv.vehicle_id=v.vehicle_id ORDER BY v.vehicle_id DESC`;
        res.json((await query(sqlText)).recordset);
    }),
);

router.post(
    "/api/vehicles",
    auth,
    permit("vehicles.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.model_id || !d.branch_id || !d.chassis_no || d.selling_price === undefined)
            return res.status(400).json({ error: "Model, branch, chassis number and selling price are required." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const r = await query(
                `INSERT INTO Vehicle(model_id,branch_id,chassis_no,variant,colour,vehicle_condition,status,purchase_cost,selling_price) OUTPUT INSERTED.vehicle_id VALUES(@model,@branch,@chassis,@variant,@colour,@condition,'Available',@cost,@price)`,
                {
                    model: Number(d.model_id),
                    branch: Number(d.branch_id),
                    chassis: d.chassis_no,
                    variant: d.variant || null,
                    colour: d.colour || null,
                    condition: d.vehicle_condition || "New",
                    cost: Number(d.purchase_cost || 0),
                    price: Number(d.selling_price),
                },
                tx,
            );
            const id = r.recordset[0].vehicle_id;
            if ((d.vehicle_condition || "New") === "New")
                await query(
                    `INSERT INTO New_Vehicle(vehicle_id,warranty_months) VALUES(@id,@months)`,
                    { id, warranty: Number(d.warranty_months || 0) },
                    tx,
                );
            else
                await query(
                    `INSERT INTO Used_Vehicle(vehicle_id,odometer_km,trade_in_value,trade_in_date) VALUES(@id,@km,@value,@date)`,
                    { id, km: Number(d.odometer_km || 0), value: d.trade_in_value ? Number(d.trade_in_value) : null, date: d.trade_in_date || null },
                    tx,
                );
            await tx.commit();
            await audit(req.user.id, "CREATE", "Vehicle", id, d.chassis_no);
            res.status(201).json({ id, subtype: (d.vehicle_condition || "New") === "New" ? "New_Vehicle" : "Used_Vehicle" });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/vehicles/:id",
    auth,
    permit("vehicles.write"),
    route(async (req, res) => {
        const d = req.body;
        await query(
            `UPDATE Vehicle SET branch_id=COALESCE(@branch,branch_id),variant=@variant,colour=@colour,selling_price=COALESCE(@price,selling_price) WHERE vehicle_id=@id`,
            {
                id: Number(req.params.id),
                branch: d.branch_id ? Number(d.branch_id) : null,
                variant: d.variant || null,
                colour: d.colour || null,
                price: d.selling_price !== undefined ? Number(d.selling_price) : null,
            },
        );
        await audit(req.user.id, "UPDATE", "Vehicle", req.params.id, JSON.stringify(d));
        res.json({ ok: true });
    }),
);

router.patch(
    "/api/vehicles/:id/status",
    auth,
    permit("vehicles.write"),
    route(async (req, res) => {
        const allowed = ["Available", "Reserved", "Sold", "Delivered", "In Service"];
        if (!allowed.includes(req.body.status)) return res.status(400).json({ error: "Invalid vehicle status." });
        await query(`UPDATE Vehicle SET status=@status WHERE vehicle_id=@id`, { status: req.body.status, id: Number(req.params.id) });
        await audit(req.user.id, "STATUS", "Vehicle", req.params.id, req.body.status);
        res.json({ ok: true });
    }),
);

router.get(
    "/api/new-vehicles",
    auth,
    permit("vehicles.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT nv.vehicle_id,v.chassis_no,vm.make,vm.model_name,v.variant,v.colour,v.status,nv.warranty_months FROM New_Vehicle nv JOIN Vehicle v ON v.vehicle_id=nv.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id ORDER BY nv.vehicle_id`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/used-vehicles",
    auth,
    permit("vehicles.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT uv.vehicle_id,v.chassis_no,vm.make,vm.model_name,v.variant,v.colour,v.status,uv.odometer_km,uv.trade_in_value,uv.trade_in_date FROM Used_Vehicle uv JOIN Vehicle v ON v.vehicle_id=uv.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id ORDER BY uv.vehicle_id`,
                )
            ).recordset,
        ),
    ),
);

module.exports = router;
