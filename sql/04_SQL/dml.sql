USE SmartShowroomDB
GO

INSERT INTO Branch (branch_name, city, address, phone)
VALUES
('Central Showroom', 'Rawalpindi', 'Murree Road', '051-5550101'),
('Blue Area Showroom', 'Islamabad', 'Blue Area', '051-5550102'),
('Lahore Main', 'Lahore', 'Main Boulevard', '042-5550103');

INSERT INTO Role (role_name, description)
VALUES
('Administrator', 'System administration'),
('Sales Consultant', 'Customer leads and bookings'),
('Workshop Manager', 'Workshop and service jobs'),
('Inventory Manager', 'Vehicle and parts stock'),
('Finance Officer', 'Payments and finance records');

INSERT INTO Permission (permission_name, description)
VALUES
('VIEW_VEHICLES', 'View vehicle inventory'),
('MANAGE_BOOKINGS', 'Create and update bookings'),
('VIEW_FINANCE', 'View financial information'),
('MANAGE_STOCK', 'Manage stock levels'),
('MANAGE_SERVICE', 'Manage workshop jobs');

INSERT INTO Role_Permission (role_id, permission_id)
VALUES
(1, 1),
(1, 2),
(1, 3),
(1, 4),
(1, 5),
(2, 1),
(2, 2),
(3, 5),
(4, 1),
(4, 4),
(5, 3);

INSERT INTO App_User (role_id, branch_id, full_name, username, password_hash, email, phone, is_active)
VALUES
(1, 1, 'System Administrator', 'admin', '$2a$10$xbRxC140oRDEKICVgvlYieVGPctAbOM8kM0RNNmmUoAgyKg4AjMpu', 'admin@example.test', '03000000001', 1),
(2, 1, 'Ali Khan', 'ali_sales', '$2a$10$HUeBGdwL8RBJAaF7oqZtdO.zPKhPiOHU/ZWd1xX3HoV8xJpt1P9VK', 'ali@example.test', '03000000002', 1),
(2, 2, 'Sara Ahmed', 'sara_sales', '$2a$10$GsKEi82Kxdejmj399fe8bePXzIgX1gjoJKYWzLJ/vaUUbBIE3Q7Rm', 'sara@example.test', '03000000003', 1),
(3, 1, 'Bilal Workshop', 'bilal_workshop', '$2a$10$LqKf9aG3r0xeItimHE0GDOnFlwjeNsJtSES32n2twO06YRPD8V2Lq', 'bilal@example.test', '03000000004', 1),
(4, 1, 'Hina Inventory', 'hina_inventory', '$2a$10$NQ8i/RAWLxm.7hV95QVxV.yeFhT70AjVwds3DNBzqwRK70wR/4Xk6', 'hina@example.test', '03000000005', 1),
(5, 1, 'Usman Finance', 'usman_finance', '$2a$10$KwrtpfoBuYaFPnKYAhI9Tu01.h0j6pkEMBmaM9CIIkxvLUu5f76dG', 'usman@example.test', '03000000006', 1);

INSERT INTO Sales_Consultant (user_id, specialization, availability_status, sales_target)
VALUES
(2, 'New Cars', 'Available', 50000000),
(3, 'New and Used Cars', 'Available', 35000000);

INSERT INTO Workshop (branch_id, workshop_name, capacity)
VALUES
(1, 'Central Service Workshop', 4),
(2, 'Blue Area Service Workshop', 3);

INSERT INTO Workshop_Manager (user_id, workshop_id)
VALUES
(4, 1);

INSERT INTO Service_Bay (workshop_id, bay_no, bay_code, status)
VALUES
(1, 1, 'C-01', 'Available'),
(1, 2, 'C-02', 'Available'),
(1, 3, 'C-03', 'Available'),
(2, 1, 'B-01', 'Available');

INSERT INTO Vehicle_Model (make, model_name, body_type)
VALUES
('Toyota', 'Corolla', 'Sedan'),
('Honda', 'Civic', 'Sedan'),
('Suzuki', 'Swift', 'Hatchback'),
('Hyundai', 'Tucson', 'SUV');

INSERT INTO Vehicle (model_id, branch_id, chassis_no, variant, colour, vehicle_condition, status, purchase_cost, selling_price)
VALUES
(1, 1, 'VIN-DEMO-001', 'Altis 1.6', 'White', 'New', 'Available', 6800000, 7350000),
(1, 1, 'VIN-DEMO-002', 'Altis 1.6', 'Black', 'New', 'Available', 6850000, 7400000),
(2, 1, 'VIN-DEMO-003', 'Oriel', 'Silver', 'New', 'Available', 7800000, 8450000),
(2, 2, 'VIN-DEMO-004', 'RS', 'Red', 'New', 'Available', 9000000, 9750000),
(3, 2, 'VIN-DEMO-005', 'GLX', 'Blue', 'New', 'Available', 4200000, 4650000),
(4, 3, 'VIN-DEMO-006', 'Hybrid', 'Grey', 'New', 'Available', 10500000, 11400000),
(1, 1, 'VIN-DEMO-007', 'Grande 1.8', 'Grey', 'Used', 'Available', 5500000, 6100000),
(3, 3, 'VIN-DEMO-008', 'GL Manual', 'White', 'Used', 'Available', 2900000, 3300000);

INSERT INTO New_Vehicle (vehicle_id, warranty_months)
VALUES
(1, 36),
(2, 36),
(3, 36),
(4, 36),
(5, 24),
(6, 36);

INSERT INTO Used_Vehicle (vehicle_id, odometer_km, trade_in_value, trade_in_date)
VALUES
(7, 54000, 5200000, '2026-10-15'),
(8, 78000, 2700000, '2026-10-18');

INSERT INTO Customer (branch_id, full_name, cnic, phone, email)
VALUES
(1, 'Ahmed Raza', '11111-1111111-1', '03011112222', 'ahmed@example.test'),
(1, 'Fatima Noor', '22222-2222222-2', '03022223333', 'fatima@example.test'),
(2, 'Hamza Iqbal', '33333-3333333-3', '03033334444', 'hamza@example.test'),
(3, 'Ayesha Malik', '44444-4444444-4', '03044445555', 'ayesha@example.test');

INSERT INTO Inquiry (customer_id, branch_id, model_id, consultant_id, inquiry_type, variant_interest, priority, status, created_at, first_contacted_at)
VALUES
(1, 1, 1, 2, 'Purchase', 'Altis 1.6', 'High', 'Contacted', DATEADD(day, -2, SYSDATETIME()), DATEADD(day, -1, SYSDATETIME())),
(2, 1, 2, 2, 'Test Drive', 'Civic Oriel', 'Normal', 'New', DATEADD(day, -1, SYSDATETIME()), NULL),
(3, 2, 3, 3, 'Purchase', 'Swift GLX', 'High', 'Negotiation', DATEADD(hour, -5, SYSDATETIME()), DATEADD(hour, -4, SYSDATETIME())),
(4, 3, 4, 3, 'Purchase', 'Tucson Hybrid', 'Normal', 'New', SYSDATETIME(), NULL);

INSERT INTO Inquiry_Status_History (inquiry_id, status_seq, old_status, new_status)
VALUES
(1, 1, 'New', 'Contacted'),
(3, 1, 'Contacted', 'Negotiation');

INSERT INTO Test_Drive (inquiry_id, vehicle_id, scheduled_at, status)
VALUES
(2, 3, DATEADD(day, 1, SYSDATETIME()), 'Scheduled');

INSERT INTO Booking (customer_id, vehicle_id, consultant_id, inquiry_id, booking_date, status, advance_amount)
VALUES
(1, 1, 2, 1, SYSDATETIME(), 'Confirmed', 250000);

UPDATE Vehicle
SET status = 'Reserved'
WHERE vehicle_id = 1;

INSERT INTO Invoice (booking_id, invoice_no, invoice_date, total_amount)
VALUES
(1, 'INV-DEMO-0001', CAST(GETDATE() AS DATE), 7350000);

INSERT INTO Payment (booking_id, payment_method, amount, payment_date)
VALUES
(1, 'Cash', 250000, SYSDATETIME());

INSERT INTO Financial_Transaction (branch_id, category, amount, description)
VALUES
(1, 'Sale', 250000, 'Booking advance for demo booking');

INSERT INTO Sale_Transaction (transaction_id, payment_id, sale_reference)
VALUES
(1, 1, 'SALE-DEMO-0001');

INSERT INTO Inventory_Item (sku, item_name, unit_price, item_type)
VALUES
('PART-OIL-001', 'Engine Oil 5W-30', 8500, 'Part'),
('PART-FILTER-001', 'Oil Filter', 1800, 'Part'),
('ACC-MAT-001', 'Floor Mat Set', 12000, 'Accessory'),
('ACC-CAM-001', 'Dash Camera', 25000, 'Accessory');

INSERT INTO Part (item_id, part_category)
VALUES
(1, 'Lubricant'),
(2, 'Filter');

INSERT INTO Accessory (item_id, accessory_category)
VALUES
(3, 'Interior'),
(4, 'Electronics');

INSERT INTO Branch_Stock (branch_id, item_id, quantity_on_hand, reorder_level)
VALUES
(1, 1, 25, 8),
(1, 2, 40, 10),
(1, 3, 10, 3),
(1, 4, 5, 2),
(2, 1, 12, 5),
(2, 2, 20, 8),
(2, 3, 4, 2);

INSERT INTO Service_Job (customer_id, vehicle_id, workshop_id, bay_no, job_type, priority, status, is_warranty, due_date, labor_cost)
VALUES
(2, 7, 1, 1, 'Oil Change', 'Normal', 'Open', 0, DATEADD(day, 2, CAST(GETDATE() AS DATE)), 4500);

INSERT INTO Job_Part (job_id, item_id, quantity_issued, quantity_consumed, unit_cost)
VALUES
(1, 1, 1, 1, 8500),
(1, 2, 1, 1, 1800);

INSERT INTO Vehicle_Transfer (vehicle_id, from_branch_id, to_branch_id, status)
VALUES
(5, 2, 1, 'Requested');

INSERT INTO Approval_Request (requested_by, request_type, status)
VALUES
(2, 'Discount', 'Pending');

INSERT INTO Discount_Request (approval_id, booking_id, requested_discount)
VALUES
(1, 1, 50000);

INSERT INTO Approval_History (approval_id, step_no, decided_by, decision, remarks)
VALUES
(1, 1, 1, 'Pending', 'Awaiting manager decision');

INSERT INTO Branch_Budget (branch_id, fiscal_period, budget_amount)
VALUES
(1, '2026-Q4', 20000000),
(2, '2026-Q4', 15000000),
(3, '2026-Q4', 18000000);