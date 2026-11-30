const express = require("express");
const router = express.Router();
const { poolPromise, sql, query, auth, permit, route, audit, allCaps } = require("../utils/shared");

router.get(
    "/api/invoices",
    auth,
    permit("invoices.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT inv.*,bk.customer_id,c.full_name customer,bk.vehicle_id,v.chassis_no,vm.make,vm.model_name FROM Invoice inv JOIN Booking bk ON bk.booking_id=inv.booking_id JOIN Customer c ON c.customer_id=bk.customer_id JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id ORDER BY inv.invoice_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/invoices",
    auth,
    permit("invoices.write"),
    route(async (req, res) => {
        const d = req.body;
        const r = await query(
            `INSERT INTO Invoice(booking_id,invoice_no,invoice_date,total_amount) OUTPUT INSERTED.invoice_id VALUES(@booking,@no,COALESCE(@date,CAST(GETDATE() AS DATE)),@amount)`,
            { booking: Number(d.booking_id), no: d.invoice_no, date: d.invoice_date || null, amount: Number(d.total_amount) },
        );
        await audit(req.user.id, "CREATE", "Invoice", r.recordset[0].invoice_id, d.invoice_no);
        res.status(201).json({ id: r.recordset[0].invoice_id });
    }),
);

router.get(
    "/api/payments",
    auth,
    permit("payments.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT p.*,bk.customer_id,c.full_name customer,bk.vehicle_id,v.chassis_no,blp.bank_name,blp.lease_reference,blp.lease_term_months,ip.installment_no,ip.due_date FROM Payment p JOIN Booking bk ON bk.booking_id=p.booking_id JOIN Customer c ON c.customer_id=bk.customer_id JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id LEFT JOIN Bank_Lease_Payment blp ON bl.payment_id=p.payment_id LEFT JOIN Installment_Payment ip ON ip.payment_id=p.payment_id ORDER BY p.payment_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/payments",
    auth,
    permit("payments.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.booking_id || !d.payment_method || !Number.isFinite(Number(d.amount)) || Number(d.amount) <= 0)
            return res.status(400).json({ error: "Booking, payment method and positive amount are required." });
        if (d.payment_method === "Installment" && !d.due_date) return res.status(400).json({ error: "Installment payment requires a due date." });
        if (d.payment_method === "Bank Lease" && !d.bank_name) return res.status(400).json({ error: "Bank lease payment requires a bank name." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const r = await query(
                `INSERT INTO Payment(booking_id,payment_method,amount) OUTPUT INSERTED.payment_id VALUES(@booking,@method,@amount)`,
                { booking: Number(d.booking_id), method: d.payment_method, amount: Number(d.amount) },
                tx,
            );
            const pid = r.recordset[0].payment_id;
            const fin = await query(
                `INSERT INTO Financial_Transaction(branch_id,category,amount,description) OUTPUT INSERTED.transaction_id SELECT v.branch_id,'Payment',@amount,@description FROM Booking bk JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id WHERE bk.booking_id=@booking`,
                { booking: Number(d.booking_id), amount: Number(d.amount), description: d.description || `Payment #${pid}` },
                tx,
            );
            if (d.payment_method === "Bank Lease")
                await query(
                    `INSERT INTO Bank_Lease_Payment(payment_id,bank_name,lease_reference,lease_term_months) VALUES(@payment,@bank,@ref,@term)`,
                    {
                        payment: pid,
                        bank: d.bank_name || "Bank",
                        ref: d.lease_reference || null,
                        term: d.lease_term_months ? Number(d.lease_term_months) : null,
                    },
                    tx,
                );
            if (d.payment_method === "Installment")
                await query(
                    `INSERT INTO Installment_Payment(payment_id,installment_no,due_date) VALUES(@payment,@no,@due)`,
                    { payment: pid, no: Number(d.installment_no || 1), due: d.due_date },
                    tx,
                );
            await tx.commit();
            await audit(req.user.id, "CREATE", "Payment", pid, `${d.amount} ${d.payment_method}`);
            res.status(201).json({ id: pid, financialTransactionId: fin.recordset[0]?.transaction_id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/payment-summary",
    auth,
    permit("finance.read"),
    route(async (_req, res) => res.json((await query(`SELECT * FROM vw_Booking_PaymentSummary ORDER BY booking_date DESC`)).recordset)),
);

router.get(
    "/api/finance",
    auth,
    permit("finance.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT ft.*,b.branch_name,e.expense_type,pt.supplier_name,pt.order_ref,rt.refund_reason,st.sale_reference,st.payment_id FROM Financial_Transaction ft JOIN Branch b ON b.branch_id=ft.branch_id LEFT JOIN Expense e ON e.transaction_id=ft.transaction_id LEFT JOIN Procurement_Transaction pt ON pt.transaction_id=ft.transaction_id LEFT JOIN Refund_Transaction rt ON rt.transaction_id=ft.transaction_id LEFT JOIN Sale_Transaction st ON st.transaction_id=ft.transaction_id ORDER BY ft.transaction_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/finance",
    auth,
    permit("finance.write"),
    route(async (req, res) => {
        const d = req.body;
        const expectedSubtype = { Sale: "Sale", Expense: "Expense", Procurement: "Procurement", Refund: "Refund" }[d.category];
        if (expectedSubtype && d.subtype !== expectedSubtype) throw new Error(`${d.category} category requires ${expectedSubtype} subtype.`);
        if (!d.branch_id || !Number.isFinite(Number(d.amount)) || Number(d.amount) < 0)
            throw new Error("Branch and a non-negative transaction amount are required.");
        if (d.subtype === "Refund" && !d.booking_id) throw new Error("Refund subtype requires a booking ID.");
        if (d.subtype === "Sale" && (!d.payment_id || !d.sale_reference)) throw new Error("Sale subtype requires a payment ID and sale reference.");
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const r = await query(
                `INSERT INTO Financial_Transaction(branch_id,category,amount,description) OUTPUT INSERTED.transaction_id VALUES(@branch,@category,@amount,@description)`,
                { branch: Number(d.branch_id), category: d.category, amount: Number(d.amount), description: d.description || null },
                tx,
            );
            const tid = r.recordset[0].transaction_id;
            if (d.subtype === "Expense")
                await query(
                    `INSERT INTO Expense(transaction_id,expense_type) VALUES(@id,@type)`,
                    { id: tid, type: d.expense_type || d.category },
                    tx,
                );
            if (d.subtype === "Procurement")
                await query(
                    `INSERT INTO Procurement_Transaction(transaction_id,supplier_name,order_ref) VALUES(@id,@supplier,@ref)`,
                    { id: tid, supplier: d.supplier_name || "Supplier", ref: d.order_ref || null },
                    tx,
                );
            if (d.subtype === "Refund")
                await query(
                    `INSERT INTO Refund_Transaction(transaction_id,booking_id,refund_reason) VALUES(@id,@booking,@reason)`,
                    { id: tid, booking: Number(d.booking_id), reason: d.refund_reason || "Refund" },
                    tx,
                );
            if (d.subtype === "Sale") {
                if (!d.payment_id || !d.sale_reference) throw new Error("Sale subtype requires a payment ID and sale reference.");
                await query(
                    `INSERT INTO Sale_Transaction(transaction_id,payment_id,sale_reference) VALUES(@id,@payment,@ref)`,
                    { id: tid, payment: Number(d.payment_id), ref: d.sale_reference },
                    tx,
                );
            }
            await tx.commit();
            await audit(req.user.id, "CREATE", "Financial_Transaction", tid, `${d.category}: ${d.amount}`);
            res.status(201).json({ id: tid });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/budgets",
    auth,
    permit("budgets.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT bb.*,b.branch_name FROM Branch_Budget bb JOIN Branch b ON b.branch_id=bb.branch_id ORDER BY fiscal_period DESC,branch_name`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/budgets",
    auth,
    permit("budgets.write"),
    route(async (req, res) => {
        const d = req.body;
        await query(`INSERT INTO Branch_Budget(branch_id,fiscal_period,budget_amount) VALUES(@branch,@period,@amount)`, {
            branch: Number(d.branch_id),
            period: d.fiscal_period,
            amount: Number(d.budget_amount),
        });
        await audit(req.user.id, "CREATE", "Branch_Budget", d.branch_id, `${d.fiscal_period}: ${d.budget_amount}`);
        res.status(201).json({ ok: true });
    }),
);

router.get(
    "/api/lease-payments",
    auth,
    permit("payments.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT blp.*,p.booking_id,p.amount,p.payment_date,p.payment_method,c.full_name customer FROM Bank_Lease_Payment blp JOIN Payment p ON p.payment_id=blp.payment_id JOIN Booking b ON b.booking_id=p.booking_id JOIN Customer c ON c.customer_id=b.customer_id ORDER BY p.payment_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/installments",
    auth,
    permit("payments.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT ip.*,p.booking_id,p.amount,p.payment_date,p.payment_method,c.full_name customer FROM Installment_Payment ip JOIN Payment p ON p.payment_id=ip.payment_id JOIN Booking b ON b.booking_id=p.booking_id JOIN Customer c ON c.customer_id=b.customer_id ORDER BY ip.due_date`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/sale-subtypes",
    auth,
    permit("finance.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT st.*,ft.branch_id,ft.category,ft.amount,ft.transaction_date,ft.description,p.booking_id,p.payment_method FROM Sale_Transaction st JOIN Financial_Transaction ft ON ft.transaction_id=st.transaction_id JOIN Payment p ON p.payment_id=st.payment_id ORDER BY ft.transaction_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/expense-subtypes",
    auth,
    permit("finance.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT e.*,ft.branch_id,b.branch_name,ft.amount,ft.transaction_date,ft.description FROM Expense e JOIN Financial_Transaction ft ON ft.transaction_id=e.transaction_id JOIN Branch b ON b.branch_id=ft.branch_id ORDER BY ft.transaction_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/procurement-subtypes",
    auth,
    permit("finance.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT pt.*,ft.branch_id,b.branch_name,ft.amount,ft.transaction_date,ft.description FROM Procurement_Transaction pt JOIN Financial_Transaction ft ON ft.transaction_id=pt.transaction_id JOIN Branch b ON b.branch_id=ft.branch_id ORDER BY ft.transaction_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/refund-subtypes",
    auth,
    permit("finance.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT rt.*,ft.branch_id,b.branch_name,ft.amount,ft.transaction_date,ft.description,rt.booking_id,c.full_name customer FROM Refund_Transaction rt JOIN Financial_Transaction ft ON ft.transaction_id=rt.transaction_id JOIN Branch b ON b.branch_id=ft.branch_id JOIN Booking bk ON bk.booking_id=rt.booking_id JOIN Customer c ON c.customer_id=bk.customer_id ORDER BY ft.transaction_date DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/discount-requests",
    auth,
    permit("approvals.read", "approvals.write", "bookings.write"),
    route(async (req, res) => {
        const queryText = `SELECT dr.*,ar.status,ar.requested_at,ar.requested_by,u.full_name requester,bk.customer_id,c.full_name customer,bk.vehicle_id,v.chassis_no FROM Discount_Request dr JOIN Approval_Request ar ON ar.approval_id=dr.approval_id JOIN App_User u ON u.user_id=ar.requested_by JOIN Booking bk ON bk.booking_id=dr.booking_id JOIN Customer c ON c.customer_id=bk.customer_id JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id`;
        const rows = allCaps(req).some((c) => c === "*" || c === "approvals.read")
            ? await query(queryText + ` ORDER BY ar.requested_at DESC`)
            : await query(queryText + ` WHERE ar.requested_by=@user ORDER BY ar.requested_at DESC`, { user: req.user.id });
        res.json(rows.recordset);
    }),
);

router.get(
    "/api/financial-requests",
    auth,
    permit("finance.read", "approvals.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT fr.*,ar.status approval_status,ar.requested_at,ar.requested_by,u.full_name requester,ft.category,ft.amount,ft.transaction_date,ft.description FROM Financial_Request fr JOIN Approval_Request ar ON ar.approval_id=fr.approval_id JOIN App_User u ON u.user_id=ar.requested_by JOIN Financial_Transaction ft ON ft.transaction_id=fr.transaction_id ORDER BY ar.requested_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/approval-history",
    auth,
    permit("approvals.read", "finance.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT ah.*,ar.request_type,ar.status approval_status,u.full_name decision_by,req.full_name requester FROM Approval_History ah JOIN Approval_Request ar ON ar.approval_id=ah.approval_id JOIN App_User u ON u.user_id=ah.decided_by JOIN App_User req ON req.user_id=ar.requested_by ORDER BY ah.decided_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/discount-requests",
    auth,
    permit("approvals.write", "bookings.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.booking_id || !Number.isFinite(Number(d.requested_discount)) || Number(d.requested_discount) < 0)
            throw new Error("Booking and a non-negative discount amount are required.");
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const ar = await query(
                `INSERT INTO Approval_Request(requested_by,request_type,status) OUTPUT INSERTED.approval_id VALUES(@user,'Discount','Pending')`,
                { user: req.user.id },
                tx,
            );
            const approvalId = ar.recordset[0].approval_id;
            await query(
                `INSERT INTO Discount_Request(approval_id,booking_id,requested_discount) VALUES(@approval,@booking,@discount)`,
                { approval: approvalId, booking: Number(d.booking_id), discount: Number(d.requested_discount) },
                tx,
            );
            await query(
                `INSERT INTO Approval_History(approval_id,step_no,decided_by,decision,remarks) VALUES(@approval,1,@user,'Pending',@remarks)`,
                { approval: approvalId, user: req.user.id, remarks: d.remarks || "Awaiting review" },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "DISCOUNT_REQUEST", "Discount_Request", approvalId, d.requested_discount);
            res.status(201).json({ id: approvalId });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.post(
    "/api/financial-requests",
    auth,
    permit("finance.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!d.transaction_id || !Number.isFinite(Number(d.request_amount)) || Number(d.request_amount) <= 0)
            throw new Error("Transaction ID and positive requested amount are required.");
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const ar = await query(
                `INSERT INTO Approval_Request(requested_by,request_type,status) OUTPUT INSERTED.approval_id VALUES(@user,'Financial','Pending')`,
                { user: req.user.id },
                tx,
            );
            const approvalId = ar.recordset[0].approval_id;
            await query(
                `INSERT INTO Financial_Request(approval_id,transaction_id,request_amount) VALUES(@approval,@transaction,@amount)`,
                { approval: approvalId, transaction: Number(d.transaction_id), amount: Number(d.request_amount) },
                tx,
            );
            await query(
                `INSERT INTO Approval_History(approval_id,step_no,decided_by,decision,remarks) VALUES(@approval,1,@user,'Pending',@remarks)`,
                { approval: approvalId, user: req.user.id, remarks: d.remarks || "Awaiting review" },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "FINANCIAL_REQUEST", "Financial_Request", approvalId, d.request_amount);
            res.status(201).json({ id: approvalId });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.get(
    "/api/approvals",
    auth,
    permit("approvals.read", "approvals.write"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT ar.*,u.full_name requested_by,ah.step_no,ah.decided_by,ah.decision,ah.decided_at,ah.remarks FROM Approval_Request ar JOIN App_User u ON u.user_id=ar.requested_by OUTER APPLY (SELECT TOP 1 step_no,decided_by,decision,decided_at,remarks FROM Approval_History WHERE approval_id=ar.approval_id ORDER BY step_no DESC) ah ORDER BY ar.requested_at DESC`,
                )
            ).recordset,
        ),
    ),
);

router.post(
    "/api/approvals",
    auth,
    permit("approvals.write"),
    route(async (req, res) => {
        const d = req.body;
        if (!["Discount", "Transfer", "Financial", "Procurement"].includes(d.request_type))
            return res.status(400).json({ error: "Choose a supported approval type." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const r = await query(
                `INSERT INTO Approval_Request(requested_by,request_type,status) OUTPUT INSERTED.approval_id VALUES(@user,@type,'Pending')`,
                { user: req.user.id, type: d.request_type },
                tx,
            );
            const id = r.recordset[0].approval_id;
            await query(
                `INSERT INTO Approval_History(approval_id,step_no,decided_by,decision,remarks) VALUES(@approval,1,@user,'Pending',@remarks)`,
                { approval: id, user: req.user.id, remarks: d.remarks || "Awaiting review" },
                tx,
            );
            await tx.commit();
            await audit(req.user.id, "CREATE", "Approval_Request", id, d.request_type);
            res.status(201).json({ id });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

router.patch(
    "/api/approvals/:id",
    auth,
    permit("approvals.write"),
    route(async (req, res) => {
        const status = req.body.status;
        if (!["Approved", "Rejected"].includes(status)) return res.status(400).json({ error: "Decision must be Approved or Rejected." });
        const pool = await poolPromise;
        const tx = new sql.Transaction(pool);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const update = await query(
                `UPDATE Approval_Request SET status=@status WHERE approval_id=@id AND status='Pending'`,
                { status, id: Number(req.params.id) },
                tx,
            );
            if (update.rowsAffected[0] !== 1) throw new Error("This approval is no longer pending.");
            await query(
                `INSERT INTO Approval_History(approval_id,step_no,decided_by,decision,remarks) SELECT @id,ISNULL(MAX(step_no),0)+1,@user,@decision,@remarks FROM Approval_History WHERE approval_id=@id`,
                { id: Number(req.params.id), user: req.user.id, decision: status, remarks: req.body.remarks || null },
                tx,
            );
            const transferApproval = await query(
                `SELECT tr.transfer_id FROM Transfer_Request tr WHERE tr.approval_id=@id`,
                { id: Number(req.params.id) },
                tx,
            );
            if (transferApproval.recordset[0])
                await query(
                    `UPDATE Vehicle_Transfer SET status=@status WHERE transfer_id=@transfer`,
                    { status, transfer: Number(transferApproval.recordset[0].transfer_id) },
                    tx,
                );
            await tx.commit();
            await audit(req.user.id, status.toUpperCase(), "Approval_Request", req.params.id, req.body.remarks);
            res.json({ ok: true });
        } catch (e) {
            await tx.rollback();
            throw e;
        }
    }),
);

module.exports = router;
