-- Single column indexes for common filters/joins
CREATE INDEX IX_Inquiry_Status 
ON Inquiry(status);
CREATE INDEX IX_Inquiry_CreatedAt 
ON Inquiry(created_at);
CREATE INDEX IX_Vehicle_Branch 
ON Vehicle(branch_id);
CREATE INDEX IX_Vehicle_Status 
ON Vehicle(status);
CREATE INDEX IX_Model_MakeModel 
ON Vehicle_Model(make,model_name);
CREATE INDEX IX_Booking_Date 
ON Booking(booking_date);
CREATE INDEX IX_Payment_Date 
ON Payment(payment_date);
CREATE INDEX IX_FinancialTransaction_Date 
ON Financial_Transaction(transaction_date);
CREATE INDEX IX_ServiceJob_StatusPriority 
ON Service_Job(status,priority);

-- Composite indexes for workload specific filtering
CREATE INDEX IX_Vehicle_ModelBranchStatus 
ON Vehicle(model_id,branch_id,status) 
INCLUDE(variant,colour,selling_price);
CREATE INDEX IX_Inquiry_BranchStatusPriorityDate 
ON Inquiry(branch_id,status,priority,created_at) 
INCLUDE(customer_id,model_id,consultant_id);
CREATE INDEX IX_Booking_ConsultantStatusDate 
ON Booking(consultant_id,status,booking_date) 
INCLUDE(customer_id,vehicle_id);
CREATE INDEX IX_Stock_BranchItem 
ON Branch_Stock(branch_id,item_id) 
INCLUDE(quantity_on_hand,reorder_level);
CREATE INDEX IX_Financial_BranchCategoryDate
ON Financial_Transaction(branch_id,category,transaction_date) 
INCLUDE(amount);
GO

SELECT TOP 20 model_id, branch_id, status FROM Vehicle;

SET STATISTICS IO ON;
SET STATISTICS TIME ON;

SELECT model_id, branch_id, status, variant, colour, selling_price FROM Vehicle
WHERE model_id = 3 AND branch_id = 2 AND status = 'Available';

SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;

ALTER INDEX IX_Vehicle_Branch
ON Vehicle REBUILD;

ALTER INDEX IX_Vehicle_Status
ON Vehicle REBUILD;

ALTER INDEX IX_Vehicle_ModelBranchStatus
ON Vehicle REBUILD;
GO

USE SmartShowroomDB;
GO

SET STATISTICS TIME ON;
SET STATISTICS IO ON;
GO


-- CREATE TEMPORARY TEST TABLES
DROP TABLE IF EXISTS #Vehicle_NoIndex;
DROP TABLE IF EXISTS #Vehicle_WithIndex;

CREATE TABLE #Vehicle_NoIndex(
    vehicle_id INT IDENTITY(1,1),
    model_id INT,
    branch_id INT,
    status VARCHAR(30),
    variant VARCHAR(50),
    colour VARCHAR(30),
    selling_price DECIMAL(12,2)
);

CREATE TABLE #Vehicle_WithIndex(
    vehicle_id INT IDENTITY(1,1),
    model_id INT,
    branch_id INT,
    status VARCHAR(30),
    variant VARCHAR(50),
    colour VARCHAR(30),
    selling_price DECIMAL(12,2)
);


-- ADD INDEXES TO SECOND TABLE ONLY
CREATE INDEX IX_Bench_ModelBranchStatus
ON #Vehicle_WithIndex(model_id, branch_id, status)
INCLUDE(variant, colour, selling_price);

CREATE INDEX IX_Bench_Branch
ON #Vehicle_WithIndex(branch_id);

CREATE INDEX IX_Bench_Status
ON #Vehicle_WithIndex(status);


-- INSERT TEST DATA
-- Populate both tables with identical initial data
INSERT INTO #Vehicle_NoIndex
(model_id, branch_id, status, variant, colour, selling_price)
SELECT TOP (1000)
    1 + (ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) % 5),
    1 + (ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) % 3), 'Available', 'Test Variant', 'Black', 2000000
FROM sys.all_objects;

INSERT INTO #Vehicle_WithIndex
(model_id, branch_id, status, variant, colour, selling_price)
SELECT model_id, branch_id, status, variant, colour, selling_price
FROM #Vehicle_NoIndex;


-- INSERT OVERHEAD TEST - NO INDEXES
PRINT 'INSERT TEST - WITHOUT INDEXES';

INSERT INTO #Vehicle_NoIndex
(model_id, branch_id, status, variant, colour, selling_price)
SELECT TOP (500) 1, 1, 'Available', 'Benchmark', 'White', 2500000
FROM sys.all_objects;
GO


-- INSERT OVERHEAD TEST - WITH INDEXES
PRINT 'INSERT TEST - WITH INDEXES';

INSERT INTO #Vehicle_WithIndex
(model_id, branch_id, status, variant, colour, selling_price)
SELECT TOP (500) 1, 1, 'Available', 'Benchmark', 'White', 2500000
FROM sys.all_objects;
GO


-- UPDATE OVERHEAD TEST - NO INDEXES
PRINT 'UPDATE TEST - WITHOUT INDEXES';

UPDATE #Vehicle_NoIndex
SET selling_price = selling_price + 1000
WHERE status = 'Available';
GO


-- UPDATE OVERHEAD TEST - WITH INDEXES
PRINT 'UPDATE TEST - WITH INDEXES';

UPDATE #Vehicle_WithIndex
SET selling_price = selling_price + 1000
WHERE status = 'Available';
GO


-- SHOW TEST ROW COUNTS
SELECT 'Without Indexes' AS test_table, COUNT(*) AS total_rows
FROM #Vehicle_NoIndex

UNION ALL

SELECT 'With Indexes', COUNT(*)
FROM #Vehicle_WithIndex;
GO


SET STATISTICS TIME OFF;
SET STATISTICS IO OFF;
GO