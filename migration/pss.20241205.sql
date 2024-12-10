DELETE FROM vendor_country_psses WHERE vendor = 'ups' AND country_alpha_2 = 'US' AND delivery_type = 'import';

INSERT INTO vendor_country_psses (country_alpha_2, vendor, service, pss, delivery_type) VALUES 
('US', 'ups', '65', 2.1, 'import'),	('US', 'ups', '08', 2.1, 'import'),	('US', 'ups', '07', 2.1, 'import'),	('US', 'ups', '96', 2.6, 'import')
;