CREATE OR ALTER TRIGGER trg_Booking_ReserveVehicle
ON Booking
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT vehicle_id FROM inserted GROUP BY vehicle_id HAVING COUNT(*)>1)
        THROW 52006,'Duplicate vehicle in one booking insert batch.',1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN Vehicle v ON v.vehicle_id=i.vehicle_id WHERE v.status<>'Available')
        THROW 52001,'Cannot book a vehicle that is not Available.',1;
    UPDATE v SET status='Reserved'
    FROM Vehicle v JOIN inserted i ON i.vehicle_id=v.vehicle_id;
END;
GO


CREATE OR ALTER TRIGGER trg_Vehicle_StatusRules
ON Vehicle
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON d.vehicle_id=i.vehicle_id WHERE i.status='Sold' AND d.status IN ('Sold','Delivered'))
        THROW 52002,'Vehicle is already sold or delivered.',1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON d.vehicle_id=i.vehicle_id WHERE i.status='Delivered' AND d.status<>'Sold')
        THROW 52003,'A vehicle must be Sold before it can be Delivered.',1;
END;
GO


CREATE OR ALTER TRIGGER trg_BranchStock_NoNegative
ON Branch_Stock
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted WHERE quantity_on_hand<0)
        THROW 52004,'Stock quantity cannot be negative.',1;
END;
GO


CREATE OR ALTER TRIGGER trg_JobPart_StockIssue
ON Job_Part
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @changes TABLE(branch_id INT,item_id INT,delta INT);
    DELETE FROM @changes;
    INSERT INTO @changes(branch_id,item_id,delta)
    SELECT w.branch_id,i.item_id,SUM(i.quantity_issued-ISNULL(d.quantity_issued,0))
    FROM inserted i JOIN Service_Job sj ON sj.job_id=i.job_id JOIN Workshop w ON w.workshop_id=sj.workshop_id
    LEFT JOIN deleted d ON d.job_id=i.job_id AND d.item_id=i.item_id
    GROUP BY w.branch_id,i.item_id;
    IF EXISTS(SELECT 1 FROM @changes c JOIN Branch_Stock bs ON bs.branch_id=c.branch_id AND bs.item_id=c.item_id WHERE bs.quantity_on_hand<c.delta AND c.delta>0)
        THROW 52005,'Insufficient parts stock for issue.',1;
    UPDATE bs SET quantity_on_hand=bs.quantity_on_hand-c.delta
    FROM Branch_Stock bs JOIN @changes c ON c.branch_id=bs.branch_id AND c.item_id=bs.item_id WHERE c.delta<>0;
END;
GO


CREATE OR ALTER TRIGGER trg_FinancialTransaction_Audit
ON Financial_Transaction
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO Audit_Log(user_id,action,entity_name,record_id,new_value,logged_at)
    SELECT NULL,'INSERT','Financial_Transaction',transaction_id,
      CONCAT('category=',category,'; amount=',CONVERT(VARCHAR(30),amount),'; branch=',branch_id),SYSDATETIME()
    FROM inserted;
END;
GO
USE SmartShowroomDB;
GO


-- INSERT BOOKING WITH AVAILABLE VEHICLE
-- Check vehicle status before
SELECT vehicle_id, Status
FROM Vehicle
WHERE Status = 'Available';

-- Insert a booking
INSERT INTO Booking (customer_id, vehicle_id, booking_date, Status)
VALUES (1, 1, GETDATE(), 'Pending');

-- Check vehicle status after
SELECT vehicle_id, Status
FROM Vehicle
WHERE vehicle_id = 1;
GO


--VEHICLE CANNOT BE DELIVERED WITHOUT SOLD STATUS
-- Check current vehicle statuses
SELECT vehicle_id, status
FROM Vehicle;

-- Attempt to deliver a vehicle that is NOT Sold
UPDATE Vehicle
SET status = 'Delivered'
WHERE vehicle_id = 2
  AND status <> 'Sold';
GO


-- NEGATIVE STOCK SHOULD BE BLOCKED
-- Check current branch stock
SELECT branch_id, item_id, quantity_on_hand
FROM Branch_Stock;

-- Attempt to set stock to a negative quantity
UPDATE Branch_Stock
SET quantity_on_hand = -1
WHERE branch_id = 1
  AND item_id = 1;
GO


--FINANCIAL TRANSACTION CREATES AUDIT LOG
-- Insert a financial transaction
INSERT INTO Financial_Transaction(branch_id, category, amount, transaction_date, description)
VALUES
(1, 'Trigger Test', 50000, GETDATE(), 'Testing Audit Log trigger');

-- Verify the transaction
SELECT TOP 10 *
FROM Financial_Transaction
ORDER BY transaction_id DESC;

-- Verify Audit Log
SELECT TOP 10 *
FROM Audit_Log
ORDER BY audit_id DESC;