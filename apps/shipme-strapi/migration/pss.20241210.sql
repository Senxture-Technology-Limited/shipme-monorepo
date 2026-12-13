DELETE FROM vendor_country_psses WHERE vendor = 'fedex' AND country_alpha_2 = 'IL' AND delivery_type = 'import';

INSERT INTO vendor_country_psses (country_alpha_2, vendor, service, pss, delivery_type) VALUES 
('IL', 'fedex', 'FEDEX_INTERNATIONAL_PRIORITY', 3.9, 'import'),	('IL', 'fedex', 'INTERNATIONAL_ECONOMY', 3.9, 'import'),	('IL', 'fedex', 'FEDEX_INTERNATIONAL_CONNECT_PLUS', 3.9, 'import'),	('IL', 'fedex', 'INTERNATIONAL_PRIORITY_FREIGHT', 3.9, 'import'),	('IL', 'fedex', 'INTERNATIONAL_ECONOMY_FREIGHT', 3.9, 'import')
;