ALTER TABLE rate_card_import_jobs
  MODIFY COLUMN status enum(
    'queued',
    'parsing',
    'validating',
    'reviewing',
    'creating',
    'completed',
    'failed',
    'cancelled'
  ) NOT NULL DEFAULT 'queued';

CREATE TABLE IF NOT EXISTS rate_card_import_worksheets (
  id int unsigned NOT NULL AUTO_INCREMENT,
  worksheet_id varchar(255) NOT NULL,
  job_id varchar(255) NOT NULL,
  sheet_name varchar(255) NOT NULL,
  vendor varchar(255) NULL,
  service varchar(255) NULL,
  direction enum('import', 'export') NULL,
  position int NULL,
  status enum('queued', 'analyzing', 'completed', 'error') NOT NULL DEFAULT 'queued',
  error text NULL,
  rate_card_count int NOT NULL DEFAULT 0,
  created_at datetime(6) NULL,
  updated_at datetime(6) NULL,
  created_by_id int unsigned NULL,
  updated_by_id int unsigned NULL,
  PRIMARY KEY (id),
  UNIQUE KEY rate_card_import_worksheets_worksheet_id_unique (worksheet_id),
  UNIQUE KEY rate_card_import_worksheets_job_sheet_unique (job_id, sheet_name),
  KEY rate_card_import_worksheets_job_position_index (job_id, position)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_card_import_drafts (
  id int unsigned NOT NULL AUTO_INCREMENT,
  draft_id varchar(255) NOT NULL,
  job_id varchar(255) NOT NULL,
  source enum('ai', 'manual') NOT NULL,
  source_sheet varchar(255) NULL,
  position int NULL,
  table_data json NOT NULL,
  created_at datetime(6) NULL,
  updated_at datetime(6) NULL,
  created_by_id int unsigned NULL,
  updated_by_id int unsigned NULL,
  PRIMARY KEY (id),
  UNIQUE KEY rate_card_import_drafts_draft_id_unique (draft_id),
  KEY rate_card_import_drafts_job_position_index (job_id, position),
  KEY rate_card_import_drafts_job_source_sheet_index (job_id, source, source_sheet)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
