CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT DEFAULT 'super_admin' CHECK (role IN ('super_admin', 'event_admin', 'editor')),
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Workshop',
    poster_url TEXT DEFAULT NULL,
    event_date TEXT NOT NULL,
    event_time TEXT NOT NULL,
    venue TEXT NOT NULL,
    short_description TEXT NOT NULL,
    about_details TEXT DEFAULT NULL,
    learn_points TEXT DEFAULT NULL,
    eligibility TEXT DEFAULT 'Open to all college students',
    rules TEXT DEFAULT NULL,
    schedule TEXT DEFAULT NULL,
    speakers TEXT DEFAULT NULL,
    organizers TEXT DEFAULT NULL,
    reg_deadline TEXT DEFAULT NULL,
    max_seats INTEGER DEFAULT 100,
    status TEXT DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'ongoing', 'past', 'cancelled')),
    registration_mode TEXT DEFAULT 'internal' CHECK (registration_mode IN ('internal', 'external', 'closed')),
    external_reg_url TEXT DEFAULT NULL,
    participation_type TEXT DEFAULT 'individual' CHECK (participation_type IN ('individual', 'team')),
    team_min_size INTEGER DEFAULT 1,
    team_max_size INTEGER DEFAULT 1,
    is_paid INTEGER DEFAULT 0,
    fee_amount REAL NOT NULL DEFAULT 0,
    payment_qr_url TEXT DEFAULT NULL,
    is_featured INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_events_status ON events (status);
CREATE INDEX IF NOT EXISTS idx_events_date ON events (event_date);
CREATE INDEX IF NOT EXISTS idx_events_category ON events (category);

CREATE TABLE IF NOT EXISTS event_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reg_code TEXT NOT NULL UNIQUE,
    event_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    college TEXT NOT NULL,
    course TEXT NOT NULL,
    semester_year TEXT NOT NULL,
    student_id TEXT DEFAULT NULL,
    linkedin_url TEXT DEFAULT NULL,
    startup_idea TEXT DEFAULT NULL,
    team_name TEXT DEFAULT NULL,
    team_size INTEGER DEFAULT NULL,
    team_members_json TEXT DEFAULT NULL,
    payment_order_id TEXT DEFAULT NULL,
    payment_id TEXT DEFAULT NULL,
    payment_status TEXT DEFAULT NULL,
    status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'attended', 'cancelled')),
    registered_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reg_event ON event_registrations (event_id);
CREATE INDEX IF NOT EXISTS idx_reg_code ON event_registrations (reg_code);
CREATE INDEX IF NOT EXISTS idx_reg_email ON event_registrations (email);

CREATE TABLE IF NOT EXISTS team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    designation TEXT NOT NULL,
    department TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Core Team',
    is_leadership INTEGER DEFAULT 0,
    bio TEXT DEFAULT NULL,
    photo_url TEXT DEFAULT NULL,
    linkedin_url TEXT DEFAULT NULL,
    instagram_url TEXT DEFAULT NULL,
    email TEXT DEFAULT NULL,
    display_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_team_category ON team_members (category);
CREATE INDEX IF NOT EXISTS idx_team_leadership ON team_members (is_leadership);
CREATE INDEX IF NOT EXISTS idx_team_order ON team_members (display_order);

CREATE TABLE IF NOT EXISTS gallery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Events',
    image_url TEXT NOT NULL,
    event_name TEXT DEFAULT NULL,
    caption TEXT DEFAULT NULL,
    is_featured INTEGER DEFAULT 0,
    display_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_gallery_category ON gallery (category);
CREATE INDEX IF NOT EXISTS idx_gallery_featured ON gallery (is_featured);

CREATE TABLE IF NOT EXISTS achievements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    achievement_date TEXT NOT NULL,
    category TEXT DEFAULT 'Competition',
    image_url TEXT DEFAULT NULL,
    proof_link TEXT DEFAULT NULL,
    key_points TEXT DEFAULT NULL,
    is_featured INTEGER DEFAULT 0,
    display_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Entrepreneurship',
    resource_type TEXT DEFAULT 'Guide' CHECK (resource_type IN ('Article', 'PDF', 'Link', 'Video', 'Template', 'Guide')),
    file_url TEXT DEFAULT NULL,
    link_url TEXT DEFAULT NULL,
    description TEXT NOT NULL,
    tags TEXT DEFAULT NULL,
    is_featured INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_resources_category ON resources (category);

CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT DEFAULT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    replied INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_messages_read ON contact_messages (is_read);

CREATE TABLE IF NOT EXISTS site_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL,
    description TEXT DEFAULT NULL,
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS homepage_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stat_key TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    value_number TEXT NOT NULL,
    suffix TEXT DEFAULT '+',
    icon_name TEXT DEFAULT 'Users',
    display_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS social_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL UNIQUE,
    url TEXT NOT NULL,
    handle TEXT DEFAULT NULL,
    icon_name TEXT DEFAULT 'Globe',
    is_active INTEGER DEFAULT 1,
    display_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS member_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    college TEXT NOT NULL DEFAULT 'DAV College Jalandhar',
    course TEXT NOT NULL,
    semester_year TEXT NOT NULL,
    student_id TEXT DEFAULT NULL,
    department_interest TEXT NOT NULL,
    why_join TEXT NOT NULL,
    past_experience TEXT DEFAULT NULL,
    linkedin_url TEXT DEFAULT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'shortlisted', 'interview_scheduled', 'selected', 'rejected')),
    notes TEXT DEFAULT NULL,
    applied_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_app_code ON member_applications (app_code);
CREATE INDEX IF NOT EXISTS idx_app_status ON member_applications (status);
CREATE INDEX IF NOT EXISTS idx_app_email ON member_applications (email);

CREATE TABLE IF NOT EXISTS rate_limits (
    rate_key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    window_start INTEGER NOT NULL
);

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

INSERT OR IGNORE INTO admins (username, email, password_hash, full_name, role) VALUES
('admin', 'ecelldavjalandhar@gmail.com', '$2y$10$t0foTLl0nD1dcIxruCNtLOZPwpY3Bs8QCEkazw.zs39xX.fIQm1EO', 'E-Cell Administrator', 'super_admin');

INSERT OR IGNORE INTO site_settings (setting_key, setting_value, description) VALUES
('site_name', 'E-CELL DAV JALANDHAR', 'Organization Title'),
('site_tagline', 'Ideas Into Impact.', 'Main Tagline'),
('hero_subtext', 'Empowering students to think beyond classrooms, build meaningful ideas, and explore the world of entrepreneurship.', 'Hero supporting text'),
('contact_email', 'ecell@davjalandhar.ac.in', 'Primary Contact Email'),
('contact_phone', '+91 181 225 5641', 'Official Contact Number'),
('college_address', 'DAV College, Mahatma Hans Raj Marg, Dayanand Nagar, Jalandhar, Punjab 144008', 'College Campus Location'),
('instagram_handle', '@ecell_dav_jalandhar', 'Instagram Username'),
('instagram_url', 'https://instagram.com/ecell_dav_jalandhar', 'Instagram URL'),
('linkedin_url', 'https://linkedin.com/company/ecell-dav-jalandhar', 'LinkedIn Page URL'),
('youtube_url', 'https://youtube.com/@ecelldavjalandhar', 'YouTube Channel URL'),
('enable_registrations', '1', 'Global Registration Switch'),
('upi_id', '', 'Direct UPI ID'),
('upi_qr_url', '', 'Direct UPI QR Code URL'),
('upi_payee_name', 'E-Cell DAV Jalandhar', 'UPI Payee Name'),
('payments_enabled', '1', 'Direct UPI Payments Switch');

INSERT OR IGNORE INTO homepage_stats (stat_key, label, value_number, suffix, icon_name, display_order) VALUES
('events_conducted', 'Events Conducted', '20', '+', 'Calendar', 1),
('participants', 'Active Participants', '1500', '+', 'Users', 2),
('workshops', 'Workshops & Bootcamps', '15', '+', 'Lightbulb', 3),
('student_projects', 'Student Initiatives', '10', '+', 'Rocket', 4);

INSERT OR IGNORE INTO social_links (platform, url, handle, icon_name, display_order) VALUES
('Instagram', 'https://instagram.com/ecell_dav_jalandhar', '@ecell_dav_jalandhar', 'Instagram', 1),
('LinkedIn', 'https://linkedin.com/company/ecell-dav-jalandhar', 'E-Cell DAV Jalandhar', 'Linkedin', 2),
('YouTube', 'https://youtube.com/@ecelldavjalandhar', 'E-Cell DAV Media', 'Youtube', 3),
('Email', 'mailto:ecell@davjalandhar.ac.in', 'ecell@davjalandhar.ac.in', 'Mail', 4);

INSERT OR IGNORE INTO events (slug, title, category, poster_url, event_date, event_time, venue, short_description, about_details, learn_points, eligibility, rules, schedule, speakers, organizers, reg_deadline, max_seats, status, registration_mode, external_reg_url, is_featured) VALUES
(
    'innovate-x-pitch-2026',
    'Innovate-X: Annual Startup Pitch Challenge',
    'Competition',
    'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1200/v1797613544/ecell/seed/photo-1559136555-9303baea8ebd.jpg',
    '2026-10-15',
    '10:00 AM - 04:30 PM',
    'Auditorium Hall, DAV College Jalandhar',
    'Present your innovative startup idea to top angel investors and venture capitalists. Win incubation support and cash grants.',
    'Innovate-X is the flagship annual pitching competition hosted by E-Cell DAV Jalandhar. Whether your idea is on a paper napkin or already has an MVP, this platform gives you direct mentorship and access to funding partners.',
    '["How to craft an investor-ready pitch deck", "Financial modeling for seed-stage startups", "Customer discovery and product validation", "Networking with prominent regional founders"]',
    'Open to undergraduate and postgraduate students from all streams.',
    '1. Teams can comprise 1 to 4 members.' || char(10) || '2. Pitch deck must be submitted 24 hours prior.' || char(10) || '3. Each team gets 7 minutes to pitch followed by 3 minutes Q&A.' || char(10) || '4. Decisions of the jury are final.',
    '[{"time":"10:00 AM","title":"Inauguration & Keynote Address","speaker":"E-Cell Mentors"},{"time":"11:15 AM","title":"Round 1: Preliminary Pitches","speaker":"Jury Panel"},{"time":"01:30 PM","title":"Networking Lunch & Exhibition","speaker":"All Participants"},{"time":"02:30 PM","title":"Final Shark-Tank Style Pitch","speaker":"Top 6 Finalists"},{"time":"04:00 PM","title":"Award Ceremony & Winner Announcement","speaker":"Chief Guests"}]',
    '[{"name":"Harpreet Singh","role":"Angel Investor & Founder","company":"Punjab Angels Network","photo":"https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_400/v1797613538/ecell/seed/photo-1534528741775-53994a69daeb.jpg"},{"name":"Neha Sharma","role":"Product Lead","company":"NextGen Tech","photo":"https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_400/v1797613552/ecell/seed/photo-1573496359142-b8d87734a5a2.jpg"}]',
    'E-Cell DAV Core Committee',
    '2026-10-13 23:59:00',
    120,
    'upcoming',
    'internal',
    NULL,
    1
),
(
    'zero-to-one-founder-bootcamp',
    'Zero to One: 2-Day Founder Workshop',
    'Workshop',
    'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1200/v1797613531/ecell/seed/photo-1531482615713-2afd69097998.jpg',
    '2026-10-24',
    '11:00 AM - 03:30 PM',
    'Seminar Hall 2, Tech Block, DAV College',
    'An intensive, hands-on masterclass on turning raw ideas into scalable business ventures with real-world frameworks.',
    'A comprehensive bootcamp designed to take ambitious students through the rigorous journey of business ideation, market validation, MVP creation, and go-to-market strategies.',
    '["Identifying high-potential market gaps", "Building no-code MVPs in under 48 hours", "Unit economics and pricing strategy", "Navigating legal and trademark essentials"]',
    'Any student with a curious mind and passion for entrepreneurship.',
    '1. Bring your laptop for practical exercises.' || char(10) || '2. Certificate of completion awarded to 100% attendees.' || char(10) || '3. Pre-read material will be shared upon registration.',
    '[{"time":"Day 1 - 11:00 AM","title":"Ideation & Problem-Solution Fit","speaker":"Industry Mentors"},{"time":"Day 1 - 02:00 PM","title":"No-Code MVP Workshop","speaker":"Tech Head"},{"time":"Day 2 - 11:00 AM","title":"Growth Hacking & Marketing","speaker":"Marketing Lead"},{"time":"Day 2 - 02:00 PM","title":"Mock Pitching & Feedback","speaker":"Faculty Advisors"}]',
    '[{"name":"Aman Verma","role":"Growth Strategist","company":"ScaleUp Ventures","photo":"https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_400/v1797613513/ecell/seed/photo-1507003211169-0a1dd7228f2d.jpg"}]',
    'E-Cell Workshop & Learning Wing',
    '2026-10-22 18:00:00',
    80,
    'upcoming',
    'internal',
    NULL,
    1
),
(
    'fireside-chat-unicorn-journey',
    'Fireside Chat: Decoding Startup Resilience',
    'Talk',
    'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1200/v1797613502/ecell/seed/photo-1475721027785-f74eccf877e2.jpg',
    '2026-11-05',
    '02:00 PM - 04:00 PM',
    'College Conference Room & Live Stream',
    'A candid conversation with young entrepreneurs on tackling failures, building grit, and scaling sustainable businesses.',
    'Get inspired by the authentic stories behind high-growth ventures. Discover what happens behind the scenes when fundraising gets tough, markets shift, and teams build resilient cultures.',
    '["Overcoming early startup stagnation", "Team building and founder dynamics", "Personal branding for student founders"]',
    'All students and faculty members.',
    '1. Entry is strictly on first-come-first-serve basis.' || char(10) || '2. Open Q&A session in the last 30 minutes.',
    '[{"time":"02:00 PM","title":"Welcome & Introduction","speaker":"E-Cell President"},{"time":"02:15 PM","title":"Fireside Conversation","speaker":"Guest Founder & Moderator"},{"time":"03:15 PM","title":"Open Floor Audience Q&A","speaker":"Open Session"},{"time":"03:50 PM","title":"Felicitation & Closing Remarks","speaker":"Faculty Coordinator"}]',
    '[{"name":"Rohan Mehra","role":"Co-Founder & CEO","company":"AgriTech Innovations","photo":"https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_400/v1797613509/ecell/seed/photo-1500648767791-00dcc994a43e.jpg"}]',
    'E-Cell Public Relations Wing',
    '2026-11-04 12:00:00',
    150,
    'upcoming',
    'internal',
    NULL,
    0
),
(
    'e-summit-dav-2025',
    'DAV E-Summit 2025: Horizons of Innovation',
    'Seminar',
    'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1200/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg',
    '2025-11-18',
    '09:30 AM - 05:00 PM',
    'Main Auditorium, DAV College Jalandhar',
    'The grand annual entrepreneurship summit bringing together 500+ students, 12 keynote speakers, and 20 startup booths.',
    'The flagship gathering celebrating student innovation, entrepreneurship culture, and technological disruption across northern India.',
    '["Insights from 12+ tech and business pioneers", "Hands-on investor pitch arena", "Interactive startup expo"]',
    'Open to all colleges and universities.',
    'Event successfully concluded.',
    '[]',
    '[]',
    'E-Cell DAV Core Committee',
    '2025-11-15 23:59:00',
    500,
    'past',
    'closed',
    NULL,
    0
);

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Dr. Rajesh Sharma', 'Faculty Coordinator & Chief Mentor', 'Postgraduate Dept. of Commerce & Management', 'Faculty / Mentors', 1, 'Guiding student initiatives for over a decade with specialization in strategic entrepreneurship and financial governance.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613548/ecell/seed/photo-1560250097-0b93528c311a.jpg', 'https://linkedin.com', '', 'rajesh.sharma@davjalandhar.ac.in', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Dr. Rajesh Sharma');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Prof. Sunita Verma', 'Faculty Co-Coordinator', 'Dept. of Computer Science & IT', 'Faculty / Mentors', 1, 'Passionate educator driving technology innovation, incubation mentoring, and hackathons at DAV College.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613552/ecell/seed/photo-1573496359142-b8d87734a5a2.jpg', 'https://linkedin.com', '', 'sunita.verma@davjalandhar.ac.in', 2, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Prof. Sunita Verma');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Arjun Kapoor', 'President', 'B.Com Professional (Final Year)', 'Core Team', 1, 'Spearheading overall strategy, institutional partnerships, and flagship summit initiatives for E-Cell DAV.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613538/ecell/seed/photo-1534528741775-53994a69daeb.jpg', 'https://linkedin.com', 'https://instagram.com', 'president.ecell@davjalandhar.ac.in', 3, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Arjun Kapoor');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Simran Kaur', 'Vice President', 'BBA (Final Year)', 'Core Team', 1, 'Driving operations, student outreach, and internal cell coordination with a focus on startup community growth.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613553/ecell/seed/photo-1580489944761-15a19d654956.jpg', 'https://linkedin.com', 'https://instagram.com', 'vp.ecell@davjalandhar.ac.in', 4, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Simran Kaur');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Kabir Mehta', 'General Secretary', 'BCA (3rd Year)', 'Core Team', 1, 'Managing inter-departmental logistics, documentation, and executive task execution across all chapters.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613519/ecell/seed/photo-1519085360753-af0119f7cbe7.jpg', 'https://linkedin.com', '', 'secretary.ecell@davjalandhar.ac.in', 5, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Kabir Mehta');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Riya Joshi', 'Head of Events & Logistics', 'B.Com (3rd Year)', 'Event Team', 1, 'Curating impactful workshop experiences, bootcamps, speaker sessions, and competition logistics.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613538/ecell/seed/photo-1534528741775-53994a69daeb.jpg', 'https://linkedin.com', 'https://instagram.com', 'events.ecell@davjalandhar.ac.in', 6, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Riya Joshi');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Aditya Nair', 'Head of Marketing & PR', 'B.Sc Economics (3rd Year)', 'Marketing & PR', 1, 'Building brand visibility, sponsorship outreach, and strategic media alliances across northern India.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613513/ecell/seed/photo-1507003211169-0a1dd7228f2d.jpg', 'https://linkedin.com', 'https://instagram.com', 'marketing.ecell@davjalandhar.ac.in', 7, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Aditya Nair');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Tanya Malhotra', 'Head of Creative & Design', 'B.Voc Web Designing & Media (3rd Year)', 'Creative Team', 1, 'Crafting visual brand identity, UI/UX experiences, posters, and multimedia content for E-Cell.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613518/ecell/seed/photo-1517841905240-472988babdf9.jpg', 'https://linkedin.com', 'https://instagram.com', 'design.ecell@davjalandhar.ac.in', 8, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Tanya Malhotra');

INSERT INTO team_members (name, designation, department, category, is_leadership, bio, photo_url, linkedin_url, instagram_url, email, display_order, is_active)
SELECT 'Vikramaditya Rao', 'Technical Head', 'B.Sc Computer Science (3rd Year)', 'Technical Team', 1, 'Leading digital platforms, website architecture, automated registration systems, and tech infrastructure.', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_600/v1797613509/ecell/seed/photo-1500648767791-00dcc994a43e.jpg', 'https://linkedin.com', 'https://instagram.com', 'tech.ecell@davjalandhar.ac.in', 9, 1
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE name = 'Vikramaditya Rao');

INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order)
SELECT 'Grand Inauguration of E-Summit', 'Events', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg', 'E-Summit DAV', 'Dignitaries and faculty inaugurating the annual entrepreneurship summit.', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM gallery WHERE title = 'Grand Inauguration of E-Summit');

INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order)
SELECT 'Student Pitching in Front of Jury', 'Competitions', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613544/ecell/seed/photo-1559136555-9303baea8ebd.jpg', 'Innovate-X Challenge', 'Undergraduate team presenting their ed-tech prototype to angel investors.', 1, 2
WHERE NOT EXISTS (SELECT 1 FROM gallery WHERE title = 'Student Pitching in Front of Jury');

INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order)
SELECT 'Hands-on Business Model Workshop', 'Workshops', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613531/ecell/seed/photo-1531482615713-2afd69097998.jpg', 'Zero to One Bootcamp', 'Participants actively working on Business Model Canvas templates.', 1, 3
WHERE NOT EXISTS (SELECT 1 FROM gallery WHERE title = 'Hands-on Business Model Workshop');

INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order)
SELECT 'Core Team Strategy Meet', 'Team', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613523/ecell/seed/photo-1522071820081-009f0129c71c.jpg', 'E-Cell Planning Meet', 'Student leaders strategizing upcoming calendar events and outreach campaigns.', 0, 4
WHERE NOT EXISTS (SELECT 1 FROM gallery WHERE title = 'Core Team Strategy Meet');

INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order)
SELECT 'Interactive Audience Q&A', 'Campus', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613502/ecell/seed/photo-1475721027785-f74eccf877e2.jpg', 'Fireside Talk Series', 'Students engaging with guest startup founders during open Q&A.', 1, 5
WHERE NOT EXISTS (SELECT 1 FROM gallery WHERE title = 'Interactive Audience Q&A');

INSERT INTO gallery (title, category, image_url, event_name, caption, is_featured, display_order)
SELECT 'Behind The Scenes: Production Crew', 'Behind The Scenes', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613516/ecell/seed/photo-1517245386807-bb43f82c33c4.jpg', 'Annual E-Summit', 'Tech and creative team managing backstage audio-visuals and live streaming.', 0, 6
WHERE NOT EXISTS (SELECT 1 FROM gallery WHERE title = 'Behind The Scenes: Production Crew');

INSERT INTO achievements (title, description, achievement_date, category, image_url, proof_link, is_featured, display_order)
SELECT 'Best Student Entrepreneurship Cell Award (Regional)', 'Recognized for conducting 20+ high impact skill sessions and fostering startup mindset across Punjab colleges.', 'December 2025', 'Institutional Award', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613549/ecell/seed/photo-1567427017947-545c5f8d16ad.jpg', '', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM achievements WHERE title = 'Best Student Entrepreneurship Cell Award (Regional)');

INSERT INTO achievements (title, description, achievement_date, category, image_url, proof_link, is_featured, display_order)
SELECT 'Top 3 Finalist at National Smart India Ideathon', 'Student team mentored by E-Cell DAV secured top positions in the sustainable technology track.', 'November 2025', 'Student Innovation', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613529/ecell/seed/photo-1531403009284-440f080d1e12.jpg', '', 1, 2
WHERE NOT EXISTS (SELECT 1 FROM achievements WHERE title = 'Top 3 Finalist at National Smart India Ideathon');

INSERT INTO achievements (title, description, achievement_date, category, image_url, proof_link, is_featured, display_order)
SELECT 'Successful Incubation of 4 Campus Startups', 'Facilitated seed guidance and mentor connect resulting in 4 student-led ventures entering active pre-seed testing.', 'August 2025', 'Incubation Milestone', 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613521/ecell/seed/photo-1519389950473-47ba0277781c.jpg', '', 1, 3
WHERE NOT EXISTS (SELECT 1 FROM achievements WHERE title = 'Successful Incubation of 4 Campus Startups');

INSERT INTO resources (title, category, resource_type, file_url, link_url, description, tags, is_featured)
SELECT 'Startup Idea Validation Canvas (PDF Guide)', 'Startup', 'PDF', '#', '', 'A step-by-step framework to test customer demand, market size, and problem validity before writing code.', 'validation, startup, framework', 1
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE title = 'Startup Idea Validation Canvas (PDF Guide)');

INSERT INTO resources (title, category, resource_type, file_url, link_url, description, tags, is_featured)
SELECT 'Investor Pitch Deck Blueprint 2026', 'Entrepreneurship', 'Template', '#', '', 'The 10-slide standard pitch template utilized by leading venture accelerators worldwide.', 'pitch, funding, slides', 1
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE title = 'Investor Pitch Deck Blueprint 2026');

INSERT INTO resources (title, category, resource_type, file_url, link_url, description, tags, is_featured)
SELECT 'Essential Financial Modeling for College Founders', 'Finance', 'Guide', '#', '', 'Simple spreadsheet breakdown for unit economics, cash runway calculation, and pricing models.', 'finance, budgeting, runway', 1
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE title = 'Essential Financial Modeling for College Founders');

INSERT INTO resources (title, category, resource_type, file_url, link_url, description, tags, is_featured)
SELECT '100+ Curated Free Tools for Student Entrepreneurs', 'Useful Tools', 'Link', '#', 'https://startupsthisway.com', 'A comprehensive directory of free software, no-code builders, design resources, and student developer packs.', 'tools, nocode, productivity', 1
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE title = '100+ Curated Free Tools for Student Entrepreneurs');

INSERT INTO resources (title, category, resource_type, file_url, link_url, description, tags, is_featured)
SELECT 'Marketing & Growth Hacking Playbook', 'Marketing', 'Guide', '#', '', 'Actionable strategies for organic social reach, community building, and early user acquisition on zero budget.', 'marketing, growth, community', 0
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE title = 'Marketing & Growth Hacking Playbook');
