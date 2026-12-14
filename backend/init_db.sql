CREATE DATABASE IF NOT EXISTS fakejob_alert
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE fakejob_alert;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS job_scans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_title VARCHAR(200) NOT NULL,
  company VARCHAR(200) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  recruiter_email VARCHAR(200) NOT NULL DEFAULT '',
  job_url VARCHAR(500) NOT NULL DEFAULT '',
  risk_score TINYINT UNSIGNED NOT NULL,
  risk_level ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL,
  scan_result_json JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_job_scans_risk_level (risk_level),
  INDEX idx_job_scans_company (company),
  INDEX idx_job_scans_created_at (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS scam_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_title VARCHAR(200) NOT NULL DEFAULT '',
  company_name VARCHAR(200) NOT NULL,
  normalized_company_name VARCHAR(200) NOT NULL,
  recruiter_email VARCHAR(200) NOT NULL DEFAULT '',
  job_url VARCHAR(500) NOT NULL DEFAULT '',
  domain VARCHAR(200) NOT NULL DEFAULT '',
  report_description TEXT NOT NULL,
  scam_category VARCHAR(80) NOT NULL,
  evidence_description TEXT,
  status ENUM('unverified', 'under_review', 'verified_concern', 'rejected') NOT NULL DEFAULT 'unverified',
  reporter_user_id INT NULL,
  admin_notes VARCHAR(500) NULL,
  reviewed_by INT NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_scam_reports_status (status),
  INDEX idx_scam_reports_category (scam_category),
  INDEX idx_scam_reports_norm_company (normalized_company_name),
  INDEX idx_scam_reports_domain (domain),
  INDEX idx_scam_reports_created_at (created_at),
  CONSTRAINT fk_scam_reports_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_scam_reports_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS company_intelligence (
  id INT AUTO_INCREMENT PRIMARY KEY,
  company_name VARCHAR(200) NOT NULL,
  normalized_company_name VARCHAR(200) NOT NULL UNIQUE,
  domain VARCHAR(200) NOT NULL DEFAULT '',
  report_count INT NOT NULL DEFAULT 0,
  confirmed_reports INT NOT NULL DEFAULT 0,
  risk_status ENUM('unverified', 'under_review', 'verified_concern', 'rejected') NOT NULL DEFAULT 'unverified',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_company_intel_status (risk_status),
  INDEX idx_company_intel_domain (domain)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS report_votes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  report_id INT NOT NULL,
  user_id INT NOT NULL,
  vote_type ENUM('confirm', 'dispute') NOT NULL DEFAULT 'confirm',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_report_user_vote (report_id, user_id),
  CONSTRAINT fk_report_votes_report FOREIGN KEY (report_id) REFERENCES scam_reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_report_votes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_user_id INT NOT NULL,
  report_id INT NOT NULL,
  action VARCHAR(60) NOT NULL,
  previous_status VARCHAR(40) NOT NULL,
  new_status VARCHAR(40) NOT NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_report (report_id),
  INDEX idx_audit_created (created_at),
  CONSTRAINT fk_audit_admin FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_audit_report FOREIGN KEY (report_id) REFERENCES scam_reports(id) ON DELETE CASCADE
) ENGINE=InnoDB;
