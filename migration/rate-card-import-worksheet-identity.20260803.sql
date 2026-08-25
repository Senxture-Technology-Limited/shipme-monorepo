ALTER TABLE rate_card_import_worksheets
  ADD COLUMN vendor varchar(255) NULL AFTER sheet_name,
  ADD COLUMN service varchar(255) NULL AFTER vendor,
  ADD COLUMN direction enum('import', 'export') NULL AFTER service;
