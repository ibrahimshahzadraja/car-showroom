const express = require("express");
const router = express.Router();
const { poolPromise, sql, query, auth, permit, route, audit } = require("../utils/shared");

router.get(
    "/api/transactions",
    auth,
    permit("transactions.read", "admin"),
    route(async (_req, res) =>
        res.json({
            examples: [
                {
                    name: "Atomic vehicle reservation",
                    description: "Booking insert and trigger-driven vehicle reservation execute in one serializable transaction.",
                },
                { name: "Payment + financial ledger", description: "Payment and Financial_Transaction rows are committed together." },
                { name: "Transfer approval workflow", description: "Transfer request and approval request are created atomically." },
                {
                    name: "Workshop parts issue",
                    description: "Job_Part insert invokes the stock deduction trigger; insufficient stock rolls the operation back.",
                },
                { name: "Rollback proof", description: "A test insert is executed inside a transaction and rolled back; no permanent row is left." },
            ],
            isolationLevels: ["READ COMMITTED", "REPEATABLE READ", "SERIALIZABLE"],
            triggerCoverage: [
                "trg_Booking_ReserveVehicle",
                "trg_Vehicle_StatusRules",
                "trg_BranchStock_NoNegative",
                "trg_JobPart_StockIssue",
                "trg_FinancialTransaction_Audit",
            ],
        }),
    ),
);

router.post(
    "/api/transactions/rollback-demo",
    auth,
    permit("transactions.read", "admin"),
    route(async (req, res) => {
        const bookingId = Number(req.body.booking_id || 1);
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
        try {
            await query(`INSERT INTO Payment(booking_id,payment_method,amount) VALUES(@booking,'ROLLBACK-DEMO',1.00)`, { booking: bookingId }, tx);
            const inside = await query(
                `SELECT COUNT(*) AS row_count FROM Payment WHERE booking_id=@booking AND payment_method='ROLLBACK-DEMO'`,
                { booking: bookingId },
                tx,
            );
            await tx.rollback();
            const after = await query(`SELECT COUNT(*) AS row_count FROM Payment WHERE booking_id=@booking AND payment_method='ROLLBACK-DEMO'`, {
                booking: bookingId,
            });
            res.json({
                message: "Rollback demonstration completed. Test row was inserted within the transaction and then rolled back.",
                insideTransaction: inside.recordset[0].row_count,
                afterRollback: after.recordset[0].row_count,
                rolledBack: after.recordset[0].row_count === 0,
            });
        } catch (e) {
            await tx.rollback().catch(() => {});
            throw e;
        }
    }),
);

router.post(
    "/api/transactions/trigger-demo/reservation",
    auth,
    permit("transactions.read", "admin"),
    route(async (_req, res) => {
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const vehicle = await query(
                `SELECT TOP 1 vehicle_id,status FROM Vehicle WITH (UPDLOCK,HOLDLOCK) WHERE status='Available' ORDER BY vehicle_id`,
                {},
                tx,
            );
            const customer = await query(`SELECT TOP 1 customer_id FROM Customer ORDER BY customer_id`, {}, tx);
            if (!vehicle.recordset[0] || !customer.recordset[0])
                throw new Error("Trigger demo needs at least one Available vehicle and one Customer.");
            const vehicleId = vehicle.recordset[0].vehicle_id;
            const customerId = customer.recordset[0].customer_id;
            const booking = await query(
                `INSERT INTO Booking(customer_id,vehicle_id,status,advance_amount) OUTPUT INSERTED.booking_id VALUES(@customer,@vehicle,'Pending',0)`,
                { customer: customerId, vehicle: vehicleId },
                tx,
            );
            const inside = await query(`SELECT status FROM Vehicle WHERE vehicle_id=@id`, { id: vehicleId }, tx);
            const triggerFired = inside.recordset[0]?.status === "Reserved";
            await tx.rollback();
            const after = await query(`SELECT status FROM Vehicle WHERE vehicle_id=@id`, { id: vehicleId });
            res.json({
                message: triggerFired
                    ? `Trigger trg_Booking_ReserveVehicle fired and set the vehicle Reserved inside the transaction. The transaction was rolled back; no demo booking was kept.`
                    : `The demo booking was rolled back, but the vehicle reservation trigger did not appear to fire.`,
                bookingId: booking.recordset[0].booking_id,
                vehicleId,
                insideTransaction: inside.recordset[0]?.status,
                afterRollback: after.recordset[0]?.status,
                triggerFired,
                rolledBack: after.recordset[0]?.status === "Available",
            });
        } catch (e) {
            await tx.rollback().catch(() => {});
            throw e;
        }
    }),
);

router.post(
    "/api/transactions/trigger-demo/audit",
    auth,
    permit("transactions.read", "admin"),
    route(async (_req, res) => {
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const branch = await query(`SELECT TOP 1 branch_id FROM Branch ORDER BY branch_id`, {}, tx);
            if (!branch.recordset[0]) throw new Error("Trigger demo requires a Branch row.");
            const inserted = await query(
                `INSERT INTO Financial_Transaction(branch_id,category,amount,description) OUTPUT INSERTED.transaction_id VALUES(@branch,'TRIGGER-DEMO',1,'Temporary trigger audit test')`,
                { branch: branch.recordset[0].branch_id },
                tx,
            );
            const id = inserted.recordset[0].transaction_id;
            const inside = await query(
                `SELECT COUNT(*) count FROM Audit_Log WHERE entity_name='Financial_Transaction' AND record_id=@id`,
                { id },
                tx,
            );
            await tx.rollback();
            const after = await query(`SELECT COUNT(*) count FROM Audit_Log WHERE entity_name='Financial_Transaction' AND record_id=@id`, { id });
            res.json({
                message: `Financial audit trigger ran inside the transaction: ${inside.recordset[0].count} audit row(s). Transaction and trigger-generated audit row were rolled back.`,
                transactionId: id,
                insideAuditRows: inside.recordset[0].count,
                afterRollback: after.recordset[0].count,
                triggerFired: Number(inside.recordset[0].count) > 0,
                rolledBack: Number(after.recordset[0].count) === 0,
            });
        } catch (e) {
            await tx.rollback().catch(() => {});
            throw e;
        }
    }),
);

router.post(
    "/api/transactions/trigger-demo/negative-stock",
    auth,
    permit("transactions.read", "admin"),
    route(async (_req, res) => {
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        let row = null;
        try {
            const stock = await query(
                `SELECT TOP 1 branch_id,item_id,quantity_on_hand FROM Branch_Stock WITH (UPDLOCK,HOLDLOCK) ORDER BY branch_id,item_id`,
                {},
                tx,
            );
            if (!stock.recordset[0]) throw new Error("Trigger demo needs at least one Branch_Stock row.");
            row = stock.recordset[0];
            try {
                await query(
                    `UPDATE Branch_Stock SET quantity_on_hand=-1 WHERE branch_id=@branch AND item_id=@item`,
                    { branch: row.branch_id, item: row.item_id },
                    tx,
                );
                const inside = await query(
                    `SELECT quantity_on_hand FROM Branch_Stock WHERE branch_id=@branch AND item_id=@item`,
                    { branch: row.branch_id, item: row.item_id },
                    tx,
                );
                await tx.rollback();
                const after = await query(`SELECT quantity_on_hand FROM Branch_Stock WHERE branch_id=@branch AND item_id=@item`, {
                    branch: row.branch_id,
                    item: row.item_id,
                });
                res.json({
                    message: `Negative stock was allowed inside the transaction; database protection did not block it. Rollback restored stock to ${after.recordset[0]?.quantity_on_hand}.`,
                    triggerFired: false,
                    insideTransaction: inside.recordset[0]?.quantity_on_hand,
                    afterRollback: after.recordset[0]?.quantity_on_hand,
                    rolledBack: Number(after.recordset[0]?.quantity_on_hand) === Number(row.quantity_on_hand),
                });
            } catch (triggerError) {
                await tx.rollback().catch(() => {});
                const after = await query(`SELECT quantity_on_hand FROM Branch_Stock WHERE branch_id=@branch AND item_id=@item`, {
                    branch: row.branch_id,
                    item: row.item_id,
                });
                const triggered = String(triggerError.message || "").includes("Stock quantity cannot be negative.");
                res.json({
                    message: triggered
                        ? `Trigger trg_BranchStock_NoNegative blocked the negative quantity. Rollback preserved stock at ${after.recordset[0]?.quantity_on_hand}.`
                        : `SQL Server rejected the negative quantity. Rollback preserved stock at ${after.recordset[0]?.quantity_on_hand}.`,
                    triggerFired: triggered,
                    error: triggerError.message,
                    afterRollback: after.recordset[0]?.quantity_on_hand,
                    rolledBack: Number(after.recordset[0]?.quantity_on_hand) === Number(row.quantity_on_hand),
                });
            }
        } catch (e) {
            await tx.rollback().catch(() => {});
            throw e;
        }
    }),
);

router.post(
    "/api/transactions/payment-invoice",
    auth,
    permit("transactions.read", "admin"),
    route(async (req, res) => {
        const d = req.body;
        if (
            !d.booking_id ||
            !d.invoice_no ||
            !Number.isFinite(Number(d.payment_amount)) ||
            Number(d.payment_amount) <= 0 ||
            !Number.isFinite(Number(d.invoice_total)) ||
            Number(d.invoice_total) <= 0
        )
            return res.status(400).json({ error: "Booking, invoice number and positive payment/invoice amounts are required." });
        if (d.payment_method === "Bank Lease" && !d.bank_name) return res.status(400).json({ error: "Bank lease payment requires bank name." });
        if (d.payment_method === "Installment" && !d.due_date) return res.status(400).json({ error: "Installment payment requires due date." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const payment = await query(
                `INSERT INTO Payment(booking_id,payment_method,amount) OUTPUT INSERTED.payment_id VALUES(@booking,@method,@amount)`,
                { booking: Number(d.booking_id), method: d.payment_method || "Bank Transfer", amount: Number(d.payment_amount) },
                tx,
            );
            const paymentId = payment.recordset[0].payment_id;
            const fin = await query(
                `INSERT INTO Financial_Transaction(branch_id,category,amount,description) OUTPUT INSERTED.transaction_id SELECT v.branch_id,'Payment',@amount,'Transaction demo payment' FROM Booking bk JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id WHERE bk.booking_id=@booking`,
                { booking: Number(d.booking_id), amount: Number(d.payment_amount) },
                tx,
            );
            const financialId = fin.recordset[0]?.transaction_id;
            if (d.payment_method === "Bank Lease")
                await query(
                    `INSERT INTO Bank_Lease_Payment(payment_id,bank_name,lease_reference,lease_term_months) VALUES(@payment,@bank,@reference,@term)`,
                    {
                        payment: paymentId,
                        bank: d.bank_name,
                        reference: d.lease_reference || null,
                        term: d.lease_term_months ? Number(d.lease_term_months) : null,
                    },
                    tx,
                );
            if (d.payment_method === "Installment")
                await query(
                    `INSERT INTO Installment_Payment(payment_id,installment_no,due_date) VALUES(@payment,@number,@date)`,
                    { payment: paymentId, number: Number(d.installment_no || 1), date: d.due_date },
                    tx,
                );
            let invoiceId;
            const existing = await query(
                `SELECT TOP 1 invoice_id FROM Invoice WITH (UPDLOCK,HOLDLOCK) WHERE booking_id=@booking`,
                { booking: Number(d.booking_id) },
                tx,
            );
            if (existing.recordset.length) invoiceId = existing.recordset[0].invoice_id;
            else {
                const invoice = await query(
                    `INSERT INTO Invoice(booking_id,invoice_no,total_amount) OUTPUT INSERTED.invoice_id VALUES(@booking,@no,@total)`,
                    { booking: Number(d.booking_id), no: d.invoice_no, total: Number(d.invoice_total) },
                    tx,
                );
                invoiceId = invoice.recordset[0].invoice_id;
            }
            await tx.commit();
            await audit(req.user.id, "CREATE", "Payment", paymentId, `${d.payment_method} ${d.payment_amount}`);
            await audit(req.user.id, "CREATE", "Invoice", invoiceId, d.invoice_no);
            res.status(201).json({
                paymentId,
                financialTransactionId: financialId,
                invoiceId,
                message: "Payment, financial ledger row, payment subtype and invoice were handled in one SQL transaction.",
            });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

module.exports = router;
