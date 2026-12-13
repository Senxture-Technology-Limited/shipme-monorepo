DELETE FROM vendor_country_psses WHERE vendor = 'ups' AND country_alpha_2 = 'US';

INSERT INTO vendor_country_psses (country_alpha_2, vendor, service, pss, delivery_type) VALUES 
('US', 'ups', '65', 18.7, 'export'),	('US', 'ups', '08', 18.7, 'export'),	('US', 'ups', '07', 18.7, 'export'),	('US', 'ups', '96', 18.7, 'export'),		('US', 'ups', '65', 3.4, 'import'),	('US', 'ups', '08', 3.4, 'import'),	('US', 'ups', '07', 3.4, 'import'),	('US', 'ups', '96', 3.4, 'import')
;