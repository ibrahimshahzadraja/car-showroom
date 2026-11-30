const express = require("express");
const router = express.Router();
const { query, auth, route, allCaps } = require("../utils/shared");

router.get(
    "/api/dashboard",
    auth,
    route(async (req, res) => {
        const caps = allCaps(req);
        const [vehicles, inquiries, bookings, stock, stockBreakdown, service, payments, finances, transfers, approvals, customers, models] =
            await Promise.all([
                query(`SELECT status,COUNT(*) AS count FROM Vehicle GROUP BY status`),
                query(`SELECT status,priority,COUNT(*) AS count FROM Inquiry GROUP BY status,priority`),
                query(`SELECT status,COUNT(*) AS count FROM Booking GROUP BY status`),
                query(`SELECT COUNT(*) AS lowStock FROM vw_Branch_StockAlerts WHERE stock_status='LOW STOCK'`),
                query(`SELECT stock_status AS status,COUNT(*) AS count FROM vw_Branch_StockAlerts GROUP BY stock_status`),
                query(`SELECT status,COUNT(*) AS count FROM Service_Job GROUP BY status`),
                caps.some((c) => ["finance.read", "*"].includes(c))
                    ? query(`SELECT COUNT(*) AS count,COALESCE(SUM(amount),0) AS total FROM Payment`)
                    : Promise.resolve({ recordset: [{ count: 0, total: null }] }),
                caps.some((c) => ["finance.read", "*"].includes(c))
                    ? query(`SELECT category,COUNT(*) AS count,SUM(amount) AS total FROM Financial_Transaction GROUP BY category`)
                    : Promise.resolve({ recordset: [] }),
                query(`SELECT status,COUNT(*) AS count FROM Vehicle_Transfer GROUP BY status`),
                query(`SELECT status,COUNT(*) AS count FROM Approval_Request GROUP BY status`),
                query(`SELECT COUNT(*) AS count FROM Customer`),
                query(`SELECT COUNT(*) AS count FROM Vehicle_Model`),
            ]);
        const financeVisible = caps.includes("*") || caps.includes("finance.read");
        res.json({
            vehicles: caps.some((c) => c === "*" || c === "vehicles.read") ? vehicles.recordset : [],
            inquiries: caps.some((c) => c === "*" || c === "inquiries.read") ? inquiries.recordset : [],
            bookings: caps.some((c) => c === "*" || c === "bookings.read") ? bookings.recordset : [],
            lowStock: caps.some((c) => c === "*" || c === "stock.read") ? stock.recordset[0].lowStock : null,
            stockBreakdown: caps.some((c) => c === "*" || c === "stock.read") ? stockBreakdown.recordset : [],
            serviceJobs: caps.some((c) => c === "*" || c === "service.read") ? service.recordset : [],
            payments: financeVisible ? payments.recordset[0] : null,
            finances: financeVisible ? finances.recordset : [],
            transfers: caps.some((c) => c === "*" || c === "transfers.read") ? transfers.recordset : [],
            approvals: caps.some((c) => c === "*" || c === "approvals.read") ? approvals.recordset : [],
            customers: caps.some((c) => c === "*" || c === "customers.read") ? customers.recordset[0].count : null,
            models: caps.some((c) => c === "*" || c === "models.read") ? models.recordset[0].count : null,
        });
    }),
);

module.exports = router;
