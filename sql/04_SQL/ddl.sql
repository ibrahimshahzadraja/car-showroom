CREATE DATABASE SmartShowroomDB;

GO

USE SmartShowroomDB;

GO

CREATE TABLE Permission (
    permission_id INT IDENTITY PRIMARY KEY,
    permission_name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(250)
);

CREATE TABLE Role (
    role_id INT IDENTITY PRIMARY KEY,
    role_name VARCHAR(60) NOT NULL UNIQUE,
    description VARCHAR(250)
);

CREATE TABLE Role_Permission (
    role_id INT NOT NULL,
    permission_id INT NOT NULL,
    CONSTRAINT PK_RolePermission PRIMARY KEY(role_id,permission_id),
    CONSTRAINT FK_RP_Role FOREIGN KEY(role_id) REFERENCES Role(role_id),
    CONSTRAINT FK_RP_Permission FOREIGN KEY(permission_id) REFERENCES Permission(permission_id)
);

CREATE TABLE Branch (
    branch_id INT IDENTITY PRIMARY KEY,
    branch_name VARCHAR(120) NOT NULL,
    city VARCHAR(80) NOT NULL,
    address VARCHAR(250),
    phone VARCHAR(30)
);

CREATE TABLE Customer (
    customer_id INT IDENTITY PRIMARY KEY,
    branch_id INT NULL,
    full_name VARCHAR(120) NOT NULL,
    cnic VARCHAR(20) UNIQUE,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(120),
    CONSTRAINT FK_Customer_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id)
);

CREATE TABLE App_User (
    user_id INT IDENTITY PRIMARY KEY,
    role_id INT NOT NULL,
    branch_id INT NULL,
    full_name VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(120),
    phone VARCHAR(30),
    is_active BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_User_Role FOREIGN KEY(role_id) REFERENCES Role(role_id),
    CONSTRAINT FK_User_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id)
);

CREATE TABLE Workshop (
    workshop_id INT IDENTITY PRIMARY KEY,
    branch_id INT NOT NULL,
    workshop_name VARCHAR(120) NOT NULL,
    capacity INT NOT NULL CHECK(capacity>0),
    CONSTRAINT FK_Workshop_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id)
);

CREATE TABLE Sales_Consultant (
    user_id INT PRIMARY KEY,
    specialization VARCHAR(80),
    availability_status VARCHAR(30) NOT NULL DEFAULT 'Available',
    sales_target DECIMAL(12,2) NOT NULL DEFAULT 0,
    CONSTRAINT FK_Consultant_User FOREIGN KEY(user_id) REFERENCES App_User(user_id)
);

CREATE TABLE Workshop_Manager (
    user_id INT PRIMARY KEY,
    workshop_id INT NOT NULL,
    CONSTRAINT FK_WM_User FOREIGN KEY(user_id) REFERENCES App_User(user_id),
    CONSTRAINT FK_WM_Workshop FOREIGN KEY(workshop_id) REFERENCES Workshop(workshop_id)
);

CREATE TABLE Audit_Log (
    audit_id INT IDENTITY PRIMARY KEY,
    user_id INT NULL,
    action VARCHAR(100) NOT NULL,
    entity_name VARCHAR(100) NOT NULL,
    record_id INT NULL,
    old_value VARCHAR(MAX),
    new_value VARCHAR(MAX),
    logged_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Audit_User FOREIGN KEY(user_id) REFERENCES App_User(user_id)
);

CREATE TABLE Vehicle_Model (
    model_id INT IDENTITY PRIMARY KEY,
    make VARCHAR(80) NOT NULL,
    model_name VARCHAR(100) NOT NULL,
    body_type VARCHAR(60)
);

CREATE TABLE Inquiry (
    inquiry_id INT IDENTITY PRIMARY KEY,
    customer_id INT NOT NULL,
    branch_id INT NOT NULL,
    model_id INT NOT NULL,
    consultant_id INT NULL,
    inquiry_type VARCHAR(40) NOT NULL,
    variant_interest VARCHAR(80),
    priority VARCHAR(20) NOT NULL DEFAULT 'Normal',
    status VARCHAR(30) NOT NULL DEFAULT 'New',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    first_contacted_at DATETIME2 NULL,
    CONSTRAINT FK_Inquiry_Customer FOREIGN KEY(customer_id) REFERENCES Customer(customer_id),
    CONSTRAINT FK_Inquiry_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id),
    CONSTRAINT FK_Inquiry_Model FOREIGN KEY(model_id) REFERENCES Vehicle_Model(model_id),
    CONSTRAINT FK_Inquiry_Consultant FOREIGN KEY(consultant_id) REFERENCES Sales_Consultant(user_id)
);

CREATE TABLE Inquiry_Status_History (
    inquiry_id INT NOT NULL,
    status_seq INT NOT NULL,
    old_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    changed_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT PK_InquiryHistory PRIMARY KEY(inquiry_id,status_seq),
    CONSTRAINT FK_IH_Inquiry FOREIGN KEY(inquiry_id) REFERENCES Inquiry(inquiry_id)
);

CREATE TABLE Vehicle (
    vehicle_id INT IDENTITY PRIMARY KEY,
    model_id INT NOT NULL,
    branch_id INT NOT NULL,
    chassis_no VARCHAR(40) NOT NULL UNIQUE,
    variant VARCHAR(80),
    colour VARCHAR(40),
    vehicle_condition VARCHAR(20) NOT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'Available',
    purchase_cost DECIMAL(12,2) NOT NULL CHECK(purchase_cost>=0),
    selling_price DECIMAL(12,2) NOT NULL CHECK(selling_price>=0),
    CONSTRAINT FK_Vehicle_Model FOREIGN KEY(model_id) REFERENCES Vehicle_Model(model_id),
    CONSTRAINT FK_Vehicle_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id),
    CONSTRAINT CK_Vehicle_Condition CHECK(vehicle_condition IN ('New','Used'))
);

CREATE TABLE New_Vehicle (
    vehicle_id INT PRIMARY KEY,
    warranty_months INT NOT NULL CHECK(warranty_months>=0),
    CONSTRAINT FK_NewVehicle_Vehicle FOREIGN KEY(vehicle_id) REFERENCES Vehicle(vehicle_id)
);

CREATE TABLE Used_Vehicle (
    vehicle_id INT PRIMARY KEY,
    odometer_km INT NOT NULL CHECK(odometer_km>=0),
    trade_in_value DECIMAL(12,2) NULL,
    trade_in_date DATE NULL,
    CONSTRAINT FK_UsedVehicle_Vehicle FOREIGN KEY(vehicle_id) REFERENCES Vehicle(vehicle_id)
);

CREATE TABLE Test_Drive (
    test_drive_id INT IDENTITY PRIMARY KEY,
    inquiry_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    scheduled_at DATETIME2 NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Scheduled',
    CONSTRAINT FK_TestDrive_Inquiry FOREIGN KEY(inquiry_id) REFERENCES Inquiry(inquiry_id),
    CONSTRAINT FK_TestDrive_Vehicle FOREIGN KEY(vehicle_id) REFERENCES Vehicle(vehicle_id)
);

CREATE TABLE Booking (
    booking_id INT IDENTITY PRIMARY KEY,
    customer_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    consultant_id INT NULL,
    inquiry_id INT NULL,
    booking_date DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    status VARCHAR(30) NOT NULL DEFAULT 'Pending',
    advance_amount DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK(advance_amount>=0),
    delivered_at DATETIME2 NULL,
    CONSTRAINT FK_Booking_Customer FOREIGN KEY(customer_id) REFERENCES Customer(customer_id),
    CONSTRAINT FK_Booking_Vehicle FOREIGN KEY(vehicle_id) REFERENCES Vehicle(vehicle_id),
    CONSTRAINT FK_Booking_Consultant FOREIGN KEY(consultant_id) REFERENCES Sales_Consultant(user_id),
    CONSTRAINT FK_Booking_Inquiry FOREIGN KEY(inquiry_id) REFERENCES Inquiry(inquiry_id)
);

CREATE TABLE Invoice (
    invoice_id INT IDENTITY PRIMARY KEY,
    booking_id INT NOT NULL UNIQUE,
    invoice_no VARCHAR(40) NOT NULL UNIQUE,
    invoice_date DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    total_amount DECIMAL(12,2) NOT NULL CHECK(total_amount>=0),
    CONSTRAINT FK_Invoice_Booking FOREIGN KEY(booking_id) REFERENCES Booking(booking_id)
);

CREATE TABLE Payment (
    payment_id INT IDENTITY PRIMARY KEY,
    booking_id INT NOT NULL,
    payment_method VARCHAR(40) NOT NULL,
    amount DECIMAL(12,2) NOT NULL CHECK(amount>0),
    payment_date DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Payment_Booking FOREIGN KEY(booking_id) REFERENCES Booking(booking_id)
);

CREATE TABLE Bank_Lease_Payment (
    payment_id INT PRIMARY KEY,
    bank_name VARCHAR(100) NOT NULL,
    lease_reference VARCHAR(100),
    lease_term_months INT CHECK(lease_term_months>0),
    CONSTRAINT FK_BLP_Payment FOREIGN KEY(payment_id) REFERENCES Payment(payment_id)
);

CREATE TABLE Installment_Payment (
    payment_id INT PRIMARY KEY,
    installment_no INT NOT NULL,
    due_date DATE NOT NULL,
    CONSTRAINT FK_IP_Payment FOREIGN KEY(payment_id) REFERENCES Payment(payment_id)
);

CREATE TABLE Inventory_Item (
    item_id INT IDENTITY PRIMARY KEY,
    sku VARCHAR(40) NOT NULL UNIQUE,
    item_name VARCHAR(120) NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL CHECK(unit_price>=0),
    item_type VARCHAR(30) NOT NULL
);

CREATE TABLE Part (
    item_id INT PRIMARY KEY,
    part_category VARCHAR(80),
    CONSTRAINT FK_Part_Item FOREIGN KEY(item_id) REFERENCES Inventory_Item(item_id)
);

CREATE TABLE Accessory (
    item_id INT PRIMARY KEY,
    accessory_category VARCHAR(80),
    CONSTRAINT FK_Acc_Item FOREIGN KEY(item_id) REFERENCES Inventory_Item(item_id)
);

CREATE TABLE Branch_Stock (
    branch_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity_on_hand INT NOT NULL DEFAULT 0 CHECK(quantity_on_hand>=0),
    reorder_level INT NOT NULL DEFAULT 0 CHECK(reorder_level>=0),
    CONSTRAINT PK_BranchStock PRIMARY KEY(branch_id,item_id),
    CONSTRAINT FK_BS_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id),
    CONSTRAINT FK_BS_Item FOREIGN KEY(item_id) REFERENCES Inventory_Item(item_id)
);

CREATE TABLE Service_Bay (
    workshop_id INT NOT NULL,
    bay_no INT NOT NULL,
    bay_code VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Available',
    CONSTRAINT PK_ServiceBay PRIMARY KEY(workshop_id,bay_no),
    CONSTRAINT FK_Bay_Workshop FOREIGN KEY(workshop_id) REFERENCES Workshop(workshop_id)
);

CREATE TABLE Service_Job (
    job_id INT IDENTITY PRIMARY KEY,
    customer_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    workshop_id INT NOT NULL,
    bay_no INT NULL,
    job_type VARCHAR(80) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'Normal',
    status VARCHAR(30) NOT NULL DEFAULT 'Open',
    is_warranty BIT NOT NULL DEFAULT 0,
    opened_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    due_date DATE NULL,
    labor_cost DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK(labor_cost>=0),
    CONSTRAINT FK_SJ_Customer FOREIGN KEY(customer_id) REFERENCES Customer(customer_id),
    CONSTRAINT FK_SJ_Vehicle FOREIGN KEY(vehicle_id) REFERENCES Vehicle(vehicle_id),
    CONSTRAINT FK_SJ_Workshop FOREIGN KEY(workshop_id) REFERENCES Workshop(workshop_id),
    CONSTRAINT FK_SJ_Bay FOREIGN KEY(workshop_id,bay_no) REFERENCES Service_Bay(workshop_id,bay_no)
);

CREATE TABLE Job_Part (
    job_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity_issued INT NOT NULL CHECK(quantity_issued>=0),
    quantity_consumed INT NOT NULL DEFAULT 0 CHECK(quantity_consumed>=0),
    unit_cost DECIMAL(12,2) NOT NULL CHECK(unit_cost>=0),
    CONSTRAINT PK_JobPart PRIMARY KEY(job_id,item_id),
    CONSTRAINT FK_JP_Job FOREIGN KEY(job_id) REFERENCES Service_Job(job_id),
    CONSTRAINT FK_JP_Item FOREIGN KEY(item_id) REFERENCES Part(item_id)
);

CREATE TABLE Vehicle_Transfer (
    transfer_id INT IDENTITY PRIMARY KEY,
    vehicle_id INT NOT NULL,
    from_branch_id INT NOT NULL,
    to_branch_id INT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Requested',
    requested_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    completed_at DATETIME2 NULL,
    CONSTRAINT FK_VT_Vehicle FOREIGN KEY(vehicle_id) REFERENCES Vehicle(vehicle_id),
    CONSTRAINT FK_VT_FromBranch FOREIGN KEY(from_branch_id) REFERENCES Branch(branch_id),
    CONSTRAINT FK_VT_ToBranch FOREIGN KEY(to_branch_id) REFERENCES Branch(branch_id),
    CONSTRAINT CK_VT_DifferentBranches CHECK(from_branch_id<>to_branch_id)
);

CREATE TABLE Approval_Request (
    approval_id INT IDENTITY PRIMARY KEY,
    requested_by INT NOT NULL,
    request_type VARCHAR(40) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    requested_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_AR_User FOREIGN KEY(requested_by) REFERENCES App_User(user_id)
);

CREATE TABLE Discount_Request (
    approval_id INT PRIMARY KEY,
    booking_id INT NOT NULL,
    requested_discount DECIMAL(12,2) NOT NULL CHECK(requested_discount>=0),
    CONSTRAINT FK_DR_Approval FOREIGN KEY(approval_id) REFERENCES Approval_Request(approval_id),
    CONSTRAINT FK_DR_Booking FOREIGN KEY(booking_id) REFERENCES Booking(booking_id)
);

CREATE TABLE Transfer_Request (
    approval_id INT PRIMARY KEY,
    transfer_id INT NOT NULL,
    remarks VARCHAR(500),
    CONSTRAINT FK_TR_Approval FOREIGN KEY(approval_id) REFERENCES Approval_Request(approval_id),
    CONSTRAINT FK_TR_Transfer FOREIGN KEY(transfer_id) REFERENCES Vehicle_Transfer(transfer_id)
);

CREATE TABLE Financial_Transaction (
    transaction_id INT IDENTITY PRIMARY KEY,
    branch_id INT NOT NULL,
    category VARCHAR(40) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    transaction_date DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    description VARCHAR(500),
    CONSTRAINT FK_FT_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id)
);

CREATE TABLE Financial_Request (
    approval_id INT PRIMARY KEY,
    transaction_id INT NOT NULL,
    request_amount DECIMAL(12,2) NOT NULL CHECK(request_amount>=0),
    CONSTRAINT FK_FR_Approval FOREIGN KEY(approval_id) REFERENCES Approval_Request(approval_id),
    CONSTRAINT FK_FR_Transaction FOREIGN KEY(transaction_id) REFERENCES Financial_Transaction(transaction_id)
);

CREATE TABLE Approval_History (
    approval_id INT NOT NULL,
    step_no INT NOT NULL,
    decided_by INT NOT NULL,
    decision VARCHAR(20) NOT NULL,
    decided_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    remarks VARCHAR(500),
    CONSTRAINT PK_ApprovalHistory PRIMARY KEY(approval_id,step_no),
    CONSTRAINT FK_AH_Approval FOREIGN KEY(approval_id) REFERENCES Approval_Request(approval_id),
    CONSTRAINT FK_AH_User FOREIGN KEY(decided_by) REFERENCES App_User(user_id)
);

CREATE TABLE Sale_Transaction (
    transaction_id INT PRIMARY KEY,
    payment_id INT NOT NULL,
    sale_reference VARCHAR(60) NOT NULL,
    CONSTRAINT FK_ST_Financial FOREIGN KEY(transaction_id) REFERENCES Financial_Transaction(transaction_id),
    CONSTRAINT FK_ST_Payment FOREIGN KEY(payment_id) REFERENCES Payment(payment_id)
);

CREATE TABLE Expense (
    transaction_id INT PRIMARY KEY,
    expense_type VARCHAR(80) NOT NULL,
    CONSTRAINT FK_Expense_FT FOREIGN KEY(transaction_id) REFERENCES Financial_Transaction(transaction_id)
);

CREATE TABLE Procurement_Transaction (
    transaction_id INT PRIMARY KEY,
    supplier_name VARCHAR(120) NOT NULL,
    order_ref VARCHAR(60),
    CONSTRAINT FK_Proc_FT FOREIGN KEY(transaction_id) REFERENCES Financial_Transaction(transaction_id)
);

CREATE TABLE Refund_Transaction (
    transaction_id INT PRIMARY KEY,
    booking_id INT NOT NULL,
    refund_reason VARCHAR(300) NOT NULL,
    CONSTRAINT FK_Refund_FT FOREIGN KEY(transaction_id) REFERENCES Financial_Transaction(transaction_id),
    CONSTRAINT FK_Refund_Booking FOREIGN KEY(booking_id) REFERENCES Booking(booking_id)
);

CREATE TABLE Branch_Budget (
    branch_id INT NOT NULL,
    fiscal_period VARCHAR(20) NOT NULL,
    budget_amount DECIMAL(14,2) NOT NULL CHECK(budget_amount>=0),
    CONSTRAINT PK_BranchBudget PRIMARY KEY(branch_id,fiscal_period),
    CONSTRAINT FK_BBudget_Branch FOREIGN KEY(branch_id) REFERENCES Branch(branch_id)
);

GO