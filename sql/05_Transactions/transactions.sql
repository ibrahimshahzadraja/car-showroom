-- Scenario A: Reserve vehicle + create booking atomically. Demo uses a fresh Available vehicle.

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @VehicleID INT = 2,
            @CustomerID INT = 2,
            @ConsultantID INT = 2,
            @InquiryID INT = 2;

    IF NOT EXISTS (
        SELECT 1
        FROM Vehicle WITH (UPDLOCK, HOLDLOCK)
        WHERE vehicle_id = @VehicleID
        AND status = 'Available'
    )
        THROW 51001, 'Vehicle is not available for booking.', 1;

    INSERT INTO Booking (customer_id, vehicle_id, consultant_id, inquiry_id, status, advance_amount)
    VALUES (@CustomerID, @VehicleID, @ConsultantID, @InquiryID, 'Confirmed', 100000);

    UPDATE Vehicle
    SET status = 'Reserved'
    WHERE vehicle_id = @VehicleID
    AND status = 'Available';

    IF @@ROWCOUNT <> 1
        THROW 51002, 'Vehicle reservation update failed.', 1;

    COMMIT TRANSACTION;

    PRINT 'Scenario A committed: booking created and vehicle reserved.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;

    PRINT CONCAT('Scenario A rolled back: ', ERROR_MESSAGE());
END CATCH;

GO

-- Scenario B: Assign consultant and mark unavailable; rollback if assignment fails.

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @InquiryID2 INT = 4,
            @ConsultantID2 INT = 3;

    IF NOT EXISTS (
        SELECT 1
        FROM Sales_Consultant WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @ConsultantID2
        AND availability_status = 'Available'
    )
        THROW 51003, 'Consultant is not available.', 1;

    UPDATE Inquiry
    SET consultant_id = @ConsultantID2,
        status = 'Contacted',
        first_contacted_at = SYSDATETIME()
    WHERE inquiry_id = @InquiryID2;

    UPDATE Sales_Consultant
    SET availability_status = 'Assigned'
    WHERE user_id = @ConsultantID2;

    COMMIT TRANSACTION;

    PRINT 'Scenario B committed: inquiry assigned and consultant availability changed.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;

    PRINT CONCAT('Scenario B rolled back: ', ERROR_MESSAGE());
END CATCH;

GO

-- Scenario C: Payment + invoice creation. Demonstrates atomicity and a rollback branch.

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @BookingID3 INT = 1,
            @PaymentAmount DECIMAL(12,2) = 500000,
            @InvoiceTotal DECIMAL(12,2) = 7350000;

    INSERT INTO Payment (booking_id, payment_method, amount)
    VALUES (@BookingID3, 'Bank Transfer', @PaymentAmount);

    IF NOT EXISTS (
        SELECT 1
        FROM Invoice
        WHERE booking_id = @BookingID3
    )
        INSERT INTO Invoice (booking_id, invoice_no, total_amount)
        VALUES (@BookingID3, 'INV-TRANSACTION-DEMO', @InvoiceTotal);

    COMMIT;

    PRINT 'Scenario C committed: payment recorded and invoice ensured.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK;

    PRINT CONCAT('Scenario C rolled back: ', ERROR_MESSAGE());
END CATCH;

GO

-- Explicit rollback proof

BEGIN TRANSACTION;

INSERT INTO Payment (booking_id, payment_method, amount)
VALUES (1, 'Test Rollback', 1.00);

SELECT 'Inside transaction - test row exists' AS message, *
FROM Payment
WHERE payment_method = 'Test Rollback';

ROLLBACK;

SELECT 'After rollback - test row should be gone' AS message, *
FROM Payment
WHERE payment_method = 'Test Rollback';

GO

-- Isolation setting demonstration

SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

SELECT @@TRANCOUNT AS open_transactions,
       'READ COMMITTED' AS isolation_level;

GO

-- Race condition test

BEGIN TRY
    BEGIN TRAN;

    DECLARE @RaceVehicleID INT = 3;

    IF NOT EXISTS (
        SELECT 1
        FROM Vehicle WITH (UPDLOCK, HOLDLOCK)
        WHERE vehicle_id = @RaceVehicleID
        AND status = 'Available'
    )
        THROW 51004, 'Race test: vehicle already reserved.', 1;

    WAITFOR DELAY '00:00:05';

    INSERT INTO Booking (customer_id, vehicle_id, status, advance_amount)
    VALUES (3, @RaceVehicleID, 'Confirmed', 50000);

    UPDATE Vehicle
    SET status = 'Reserved'
    WHERE vehicle_id = @RaceVehicleID
    AND status = 'Available';

    COMMIT;

    PRINT 'Race test: reservation succeeded in this session.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK;

    PRINT CONCAT('Race test: blocked/failed as expected: ', ERROR_MESSAGE());
END CATCH;

GO