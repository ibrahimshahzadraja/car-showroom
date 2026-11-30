const express = require("express");
const router = express.Router();
const { query, auth, permit, route, allCaps } = require("../utils/shared");

router.get(
    "/api/reports",
    auth,
    permit("reports.read", "reports.finance", "reports.inventory", "reports.workshop"),
    route(async (req, res) => {
        const caps = allCaps(req);
        const [sales, finance, leads, inventory, stock, workshop, paymentSummary, highPriorityLeads, consultantWorkload, availableInventory] =
            await Promise.all([
                query(`SELECT branch_name,make,model_name,booking_count,booked_revenue FROM vw_Sales_ByBranchModel ORDER BY branch_name,make`),
                caps.some((c) => c === "*" || c === "reports.finance")
                    ? query(
                          `SELECT branch_name,category,SUM(amount) total_amount,COUNT(*) transaction_count FROM Financial_Transaction f JOIN Branch b ON b.branch_id=f.branch_id GROUP BY branch_name,category`,
                      )
                    : Promise.resolve({ recordset: [] }),
                query(`SELECT status,priority,COUNT(*) lead_count FROM Inquiry GROUP BY status,priority`),
                query(
                    `SELECT branch_name,status,COUNT(*) vehicle_count FROM Vehicle v JOIN Branch b ON b.branch_id=v.branch_id GROUP BY branch_name,status`,
                ),
                query(
                    `SELECT branch_name,item_name,quantity_on_hand,reorder_level,stock_status FROM vw_Branch_StockAlerts WHERE stock_status='LOW STOCK' ORDER BY branch_name,item_name`,
                ),
                query(
                    `SELECT workshop_name,status,COUNT(*) jobs, SUM(labor_cost) labor_total FROM vw_Workshop_JobQueue GROUP BY workshop_name,status`,
                ),
                caps.some((c) => c === "*" || c === "reports.finance")
                    ? query(`SELECT * FROM vw_Booking_PaymentSummary`)
                    : Promise.resolve({ recordset: [] }),
                caps.some((c) => c === "*" || c === "inquiries.read")
                    ? query(`SELECT * FROM Inquiry WHERE priority='High' AND status IN ('New','Contacted','Negotiation') ORDER BY created_at`)
                    : Promise.resolve({ recordset: [] }),
                caps.some((c) => c === "*" || c === "consultants.read")
                    ? query(
                          `SELECT u.full_name,sc.availability_status,COUNT(i.inquiry_id) active_leads FROM Sales_Consultant sc JOIN App_User u ON u.user_id=sc.user_id LEFT JOIN Inquiry i ON i.consultant_id=sc.user_id AND i.status NOT IN ('Won','Lost') GROUP BY u.full_name,sc.availability_status`,
                      )
                    : Promise.resolve({ recordset: [] }),
                caps.some((c) => c === "*" || c === "vehicles.read")
                    ? query(
                          `SELECT b.branch_name,vm.make,vm.model_name,v.variant,v.colour,v.chassis_no,v.selling_price FROM Vehicle v JOIN Branch b ON b.branch_id=v.branch_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id WHERE v.status='Available'`,
                      )
                    : Promise.resolve({ recordset: [] }),
            ]);
        res.json({
            sales: caps.some((c) => c === "*" || c === "bookings.read") ? sales.recordset : [],
            finance: caps.some((c) => c === "*" || c === "reports.finance") ? finance.recordset : [],
            leads: caps.some((c) => c === "*" || c === "inquiries.read") ? leads.recordset : [],
            inventory: caps.some((c) => c === "*" || c === "vehicles.read") ? inventory.recordset : [],
            stockAlerts: caps.some((c) => c === "*" || c === "stock.read") ? stock.recordset : [],
            workshop: caps.some((c) => c === "*" || c === "service.read") ? workshop.recordset : [],
            paymentSummary: caps.some((c) => c === "*" || c === "reports.finance") ? paymentSummary.recordset : [],
            highPriorityLeads: highPriorityLeads.recordset,
            consultantWorkload: consultantWorkload.recordset,
            availableInventory: availableInventory.recordset,
        });
    }),
);

// Transaction demonstrations: all endpoints use real SQL transactions and rollback proof is non-persistent.

router.get(
    "/api/reports/high-priority-leads",
    auth,
    permit("inquiries.read"),
    route(async (_req, res) =>
        res.json(
            (await query(`SELECT * FROM Inquiry WHERE priority='High' AND status IN ('New','Contacted','Negotiation') ORDER BY created_at`))
                .recordset,
        ),
    ),
);

router.get(
    "/api/reports/consultant-workload",
    auth,
    permit("consultants.read", "inquiries.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT u.full_name,sc.availability_status,COUNT(i.inquiry_id) active_leads FROM Sales_Consultant sc JOIN App_User u ON u.user_id=sc.user_id LEFT JOIN Inquiry i ON i.consultant_id=sc.user_id AND i.status NOT IN ('Won','Lost') GROUP BY u.full_name,sc.availability_status`,
                )
            ).recordset,
        ),
    ),
);

router.get(
    "/api/reports/available-inventory",
    auth,
    permit("vehicles.read"),
    route(async (_req, res) =>
        res.json(
            (
                await query(
                    `SELECT b.branch_name,vm.make,vm.model_name,v.variant,v.colour,v.chassis_no,v.selling_price FROM Vehicle v JOIN Branch b ON b.branch_id=v.branch_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id WHERE v.status='Available' ORDER BY b.branch_name,vm.make,vm.model_name`,
                )
            ).recordset,
        ),
    ),
);

module.exports = router;
