DELETE FROM vendor_country_psses WHERE vendor = 'ups' AND delivery_type = 'import' AND country_alpha_2 = 'IL';

INSERT INTO vendor_country_psses (country_alpha_2, vendor, service, pss, delivery_type) VALUES 
('IL', 'ups', '65', 4.85, 'import'),	('IL', 'ups', '08', 4.85, 'import'),	('IL', 'ups', '07', 4.85, 'import'),	('IL', 'ups', '96', 4.85, 'import')
;