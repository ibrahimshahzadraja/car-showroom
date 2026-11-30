-- Role specific and reporting views for SQL Server
CREATE OR ALTER VIEW vw_Consultant_Inventory
AS
SELECT v.vehicle_id,vm.make,vm.model_name,v.variant,v.colour,v.vehicle_condition,v.status,v.selling_price,b.branch_name
FROM Vehicle v JOIN Vehicle_Model vm ON vm.model_id=v.model_id JOIN Branch b ON b.branch_id=v.branch_id;
GO

CREATE OR ALTER VIEW vw_Finance_VehicleMargin
AS
SELECT v.vehicle_id,v.chassis_no,vm.make,vm.model_name,v.purchase_cost,v.selling_price,(v.selling_price-v.purchase_cost) AS gross_margin,b.branch_name
FROM Vehicle v JOIN Vehicle_Model vm ON vm.model_id=v.model_id JOIN Branch b ON b.branch_id=v.branch_id;
GO

CREATE OR ALTER VIEW vw_Booking_PaymentSummary
AS
SELECT bk.booking_id,bk.booking_date,bk.status,c.full_name AS customer,v.chassis_no,vm.make,vm.model_name,inv.invoice_no,inv.total_amount,COALESCE(SUM(p.amount),0) AS total_paid,COALESCE(inv.total_amount,0)-COALESCE(SUM(p.amount),0) AS outstanding
FROM Booking bk JOIN Customer c ON c.customer_id=bk.customer_id JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id JOIN Vehicle_Model vm ON vm.model_id=v.model_id
LEFT JOIN Invoice inv ON inv.booking_id=bk.booking_id LEFT JOIN Payment p ON p.booking_id=bk.booking_id
GROUP BY bk.booking_id,bk.booking_date,bk.status,c.full_name,v.chassis_no,vm.make,vm.model_name,inv.invoice_no,inv.total_amount;
GO

CREATE OR ALTER VIEW vw_Branch_StockAlerts
AS
SELECT b.branch_id,b.branch_name,it.item_id,it.sku,it.item_name,bs.quantity_on_hand,bs.reorder_level,
CASE WHEN bs.quantity_on_hand<=bs.reorder_level THEN 'LOW STOCK' ELSE 'NORMAL' END AS stock_status
FROM Branch_Stock bs JOIN Branch b ON b.branch_id=bs.branch_id JOIN Inventory_Item it ON it.item_id=bs.item_id;
GO

CREATE OR ALTER VIEW vw_Workshop_JobQueue
AS
SELECT sj.job_id,sj.status,sj.priority,sj.job_type,sj.opened_at,sj.due_date,sj.labor_cost,c.full_name AS customer,v.chassis_no,w.workshop_name,sb.bay_code,sb.status AS bay_status
FROM Service_Job sj JOIN Customer c ON c.customer_id=sj.customer_id JOIN Vehicle v ON v.vehicle_id=sj.vehicle_id JOIN Workshop w ON w.workshop_id=sj.workshop_id LEFT JOIN Service_Bay sb ON sb.workshop_id=sj.workshop_id AND sb.bay_no=sj.bay_no;
GO

CREATE OR ALTER VIEW vw_Sales_ByBranchModel
AS
SELECT b.branch_name,vm.make,vm.model_name,COUNT(bk.booking_id) AS booking_count,SUM(COALESCE(inv.total_amount,0)) AS booked_revenue
FROM Branch b CROSS JOIN Vehicle_Model vm LEFT JOIN Vehicle v ON v.model_id=vm.model_id AND v.branch_id=b.branch_id
LEFT JOIN Booking bk ON bk.vehicle_id=v.vehicle_id LEFT JOIN Invoice inv ON inv.booking_id=bk.booking_id
GROUP BY b.branch_name,vm.make,vm.model_name;
GO

CREATE OR ALTER VIEW vw_Approval_Workflow
AS
SELECT ar.approval_id,ar.request_type,ar.status,ar.requested_at,u.full_name AS requested_by,ah.step_no,ah.decision,ah.decided_at,ah.remarks
FROM Approval_Request ar JOIN App_User u ON u.user_id=ar.requested_by LEFT JOIN Approval_History ah ON ah.approval_id=ar.approval_id;
GO


-- Get definitions of consultant and finance views
SELECT v.name AS view_name, OBJECT_DEFINITION(v.object_id) AS view_definition
FROM sys.views v
WHERE v.name IN ('vw_Consultant_Inventory', 'vw_Finance_VehicleMargin');
GO