ALTER TABLE events ADD COLUMN participation_type TEXT DEFAULT 'individual';
ALTER TABLE events ADD COLUMN team_min_size INTEGER DEFAULT 1;
ALTER TABLE events ADD COLUMN team_max_size INTEGER DEFAULT 1;
ALTER TABLE events ADD COLUMN is_paid INTEGER DEFAULT 0;
ALTER TABLE events ADD COLUMN fee_amount REAL NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN payment_qr_url TEXT DEFAULT NULL;

ALTER TABLE event_registrations ADD COLUMN team_name TEXT DEFAULT NULL;
ALTER TABLE event_registrations ADD COLUMN team_size INTEGER DEFAULT NULL;
ALTER TABLE event_registrations ADD COLUMN team_members_json TEXT DEFAULT NULL;
ALTER TABLE event_registrations ADD COLUMN payment_order_id TEXT DEFAULT NULL;
ALTER TABLE event_registrations ADD COLUMN payment_id TEXT DEFAULT NULL;
ALTER TABLE event_registrations ADD COLUMN payment_status TEXT DEFAULT NULL;

CREATE TABLE IF NOT EXISTS upi_payment_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    college TEXT DEFAULT NULL,
    course TEXT DEFAULT NULL,
    semester_year TEXT DEFAULT NULL,
    team_name TEXT DEFAULT NULL,
    team_size INTEGER DEFAULT NULL,
    team_members_json TEXT DEFAULT NULL,
    utr TEXT NOT NULL,
    screenshot_url TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_note TEXT DEFAULT NULL,
    submitted_at TEXT DEFAULT (datetime('now')),
    reviewed_at TEXT DEFAULT NULL,
    FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_upi_event ON upi_payment_submissions (event_id);
CREATE INDEX IF NOT EXISTS idx_upi_status ON upi_payment_submissions (status);

INSERT OR IGNORE INTO site_settings (setting_key, setting_value, description) VALUES
('upi_id', '', 'Direct UPI ID'),
('upi_qr_url', '', 'Direct UPI QR Code URL'),
('upi_payee_name', 'E-Cell DAV Jalandhar', 'UPI Payee Name'),
('payments_enabled', '1', 'Direct UPI Payments Switch');
