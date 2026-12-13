# Deployment Guide

## Deployment Todo
20240126
1. Allow admin API, error all.

20231027
1. Allow API to user (address.validate) on strapi

20231031
1. Remove duplicated user addresses
```sql
CREATE TABLE temp_table AS SELECT country_a_2, line_1, line_2, line_3, postcode, spcode, city, street, company, name, phone, phone_country, email, is_residential, user_id, tag FROM user_addresses GROUP BY country_a_2, line_1, line_2, line_3, postcode, spcode, city, street, company, name, phone, phone_country, email, is_residential, user_id, tag;

SELECT COUNT(id) FROM temp_table;

SELECT COUNT(id) FROM user_addresses;

TRUNCATE TABLE user_addresses;

SELECT COUNT(id) FROM user_addresses;

INSERT INTO user_addresses (country_a_2, line_1, line_2, line_3, postcode, spcode, city, street, company, name, phone, phone_country, email, is_residential, user_id, tag) SELECT country_a_2, line_1, line_2, line_3, postcode, spcode, city, street, company, name, phone, phone_country, email, is_residential, user_id, tag FROM temp_table;

DROP TABLE temp_table;
```