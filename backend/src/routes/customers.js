const express = require("express");
const router = express.Router();
const { query, auth, permit, route, audit } = require("../utils/shared");

router.get(
    "/api/customers",
    auth,
    permit("customers.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT c.customer_id,c.branch_id,b.branch_name,c.full_name,c.cnic,c.phone,c.email FROM Customer c LEFT JOIN Branch b ON b.branch_id=c.branch_id ORDER BY c.customer_id DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/customers",
    auth,
    permit("customers.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.full_name || !d.phone) return res.status(400).json({ error: "Customer name and phone are required." });
        const r = await query(
            `INSERT INTO Customer(branch_id,full_name,cnic,phone,email) OUTPUT INSERTED.customer_id VALUES(@branch,@name,@cnic,@phone,@email)`,
            { branch: d.branch_id ? Number(d.branch_id) : null, name: d.full_name, cnic: d.cnic || null, phone: d.phone, email: d.email || null },
        );
        await audit(req.user.id, "CREATE", "Customer", r.recordset[0].customer_id, d.full_name);
        res.status(201).json({ id: r.recordset[0].customer_id });
    }),
);

router.patch(
    "/api/customers/:id",
    auth,
    permit("customers.write"),
    route(async (req, res) => {
        const d = req.body;
        await query(`UPDATE Customer SET full_name=@name,phone=@phone,email=@email,cnic=@cnic,branch_id=@branch WHERE customer_id=@id`, {
            id: Number(req.params.id),
            name: d.full_name,
            phone: d.phone,
            email: d.email || null,
            cnic: d.cnic || null,
            branch: d.branch_id ? Number(d.branch_id) : null,
        });
        await audit(req.user.id, "UPDATE", "Customer", req.params.id, d.full_name);
        res.json({ ok: true });
    }),
);

module.exports = router;
