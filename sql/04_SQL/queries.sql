-- Q1. All inquiries, latest first
SELECT i.inquiry_id,c.full_name,b.branch_name,m.make,m.model_name,i.inquiry_type,i.priority,i.status,i.created_at
FROM Inquiry i 
JOIN Customer c ON c.customer_id=i.customer_id 
JOIN Branch b ON b.branch_id=i.branch_id 
JOIN Vehicle_Model m ON m.model_id=i.model_id 
ORDER BY i.created_at DESC;

-- Q2. High-priority open leads
SELECT * FROM Inquiry 
WHERE priority='High' AND status IN ('New','Contacted','Negotiation') 
ORDER BY created_at;

-- Q3. Consultant workload
SELECT u.full_name,sc.availability_status,COUNT(i.inquiry_id) AS active_leads 
FROM Sales_Consultant sc
JOIN App_User u ON u.user_id=sc.user_id
LEFT JOIN Inquiry i ON i.consultant_id=sc.user_id AND i.status NOT IN ('Delivered','Lost')
GROUP BY u.full_name,sc.availability_status;

-- Q4. Available vehicle inventory by branch and model
SELECT b.branch_name,vm.make,vm.model_name,v.variant,v.colour,v.chassis_no,v.selling_price 
FROM Vehicle v 
JOIN Branch b ON b.branch_id=v.branch_id 
JOIN Vehicle_Model vm ON vm.model_id=v.model_id 
WHERE v.status='Available';

-- Q5. Bookings with customer/vehicle/consultant
SELECT bk.booking_id,c.full_name,v.chassis_no,vm.make,vm.model_name,u.full_name AS consultant,bk.status,bk.booking_date,bk.advance_amount 
FROM Booking bk 
JOIN Customer c ON c.customer_id=bk.customer_id 
JOIN Vehicle v ON v.vehicle_id=bk.vehicle_id 
JOIN Vehicle_Model vm ON vm.model_id=v.model_id 
LEFT JOIN App_User u ON u.user_id=bk.consultant_id;

-- Q6. Booking payments and outstanding against invoice total
SELECT bk.booking_id,inv.total_amount,COALESCE(SUM(p.amount),0) paid,inv.total_amount-COALESCE(SUM(p.amount),0) outstanding 
FROM Booking bk 
JOIN Invoice inv ON inv.booking_id=bk.booking_id 
LEFT JOIN Payment p ON p.booking_id=bk.booking_id
GROUP BY bk.booking_id,inv.total_amount;

-- Q7. Stock levels and low-stock alerts
SELECT b.branch_name,it.sku,it.item_name,bs.quantity_on_hand,bs.reorder_level,
CASE WHEN bs.quantity_on_hand<=bs.reorder_level 
THEN 'LOW STOCK' ELSE 'OK' END stock_alert 
FROM Branch_Stock bs 
JOIN Branch b ON b.branch_id=bs.branch_id 
JOIN Inventory_Item it ON it.item_id=bs.item_id;

-- Q8. Service jobs by workshop and status
SELECT w.workshop_name,sj.job_id,c.full_name,v.chassis_no,sj.job_type,sj.priority,sj.status,sj.due_date 
FROM Service_Job sj 
JOIN Workshop w ON w.workshop_id=sj.workshop_id 
JOIN Customer c ON c.customer_id=sj.customer_id 
JOIN Vehicle v ON v.vehicle_id=sj.vehicle_id;

-- Q9. Financial totals by branch and category
SELECT b.branch_name,ft.category,SUM(ft.amount) total_amount,COUNT(*) transaction_count 
FROM Financial_Transaction ft 
JOIN Branch b ON b.branch_id=ft.branch_id 
GROUP BY b.branch_name,ft.category;