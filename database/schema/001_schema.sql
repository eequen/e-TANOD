-- Non-destructive schema initializer for a new development database.
-- Does not insert demo rows or remove existing tables/data.
CREATE DATABASE IF NOT EXISTS barangay_reporting;
USE barangay_reporting;

CREATE TABLE IF NOT EXISTS households (
    household_id INT PRIMARY KEY,
    address VARCHAR(255) NOT NULL,
    zone VARCHAR(50),
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    head_of_family_id INT,
    num_members INT,
    KEY idx_households_zone (zone),
    CONSTRAINT chk_households_latitude CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_households_longitude CHECK (longitude BETWEEN -180 AND 180)
);

CREATE TABLE IF NOT EXISTS members (
    member_id INT PRIMARY KEY,
    household_id INT NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    sex CHAR(1),
    age INT,
    birthdate DATE,
    contact_number VARCHAR(20),
    relationship_to_head VARCHAR(50),
    is_senior_citizen TINYINT(1) DEFAULT 0,
    is_pwd TINYINT(1) DEFAULT 0,
    KEY idx_members_household (household_id),
    CONSTRAINT fk_members_household FOREIGN KEY (household_id)
        REFERENCES households(household_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS accounts (
    account_id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NULL UNIQUE,
    username VARCHAR(100) UNIQUE,
    email VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255),
    is_verified TINYINT(1) DEFAULT 0,
    role VARCHAR(20) DEFAULT 'resident',
    CONSTRAINT fk_accounts_member FOREIGN KEY (member_id)
        REFERENCES members(member_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS casualty_reports (
    report_id INT AUTO_INCREMENT PRIMARY KEY,
    account_id INT NOT NULL,
    household_id INT NOT NULL,
    disaster_type VARCHAR(30),
    priority_tag ENUM('Red','Orange','Green') NOT NULL DEFAULT 'Green',
    description TEXT,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    photo_url VARCHAR(255),
    status ENUM('Submitted','Verified','Resolved','Rejected') NOT NULL DEFAULT 'Submitted',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_reports_account_created (account_id, created_at),
    KEY idx_reports_household_created (household_id, created_at),
    KEY idx_reports_status_created (status, created_at),
    KEY idx_reports_location (latitude, longitude),
    CONSTRAINT chk_reports_latitude CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_reports_longitude CHECK (longitude BETWEEN -180 AND 180),
    CONSTRAINT fk_reports_account FOREIGN KEY (account_id)
        REFERENCES accounts(account_id) ON DELETE RESTRICT,
    CONSTRAINT fk_reports_household FOREIGN KEY (household_id)
        REFERENCES households(household_id) ON DELETE RESTRICT
);