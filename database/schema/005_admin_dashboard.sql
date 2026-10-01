-- One-time migration to support the admin dashboard.
-- Adds official display fields and queued broadcast records; it does not deliver messages.
USE barangay_reporting;

ALTER TABLE accounts
    ADD COLUMN IF NOT EXISTS display_name VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS position_title VARCHAR(100) NULL;

CREATE TABLE IF NOT EXISTS broadcasts (
    broadcast_id INT AUTO_INCREMENT PRIMARY KEY,
    kind VARCHAR(20) NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    zone_type VARCHAR(10) NOT NULL,
    zone_json TEXT NOT NULL,
    households INT NOT NULL DEFAULT 0,
    residents INT NOT NULL DEFAULT 0,
    area_km2 DOUBLE NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'Queued',
    created_by_account_id INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_broadcasts_created (created_at),
    CONSTRAINT fk_broadcasts_account FOREIGN KEY (created_by_account_id)
        REFERENCES accounts(account_id) ON DELETE SET NULL
);
