# Deployment Guide

## Deployment Todo

## 20261124 (PSS versions)
1. Run `migration/pss-version.20261124.sql` before deploying. It creates `vendor_country_pss_versions`, adds `vendor_country_psses.version_id`, and turns the existing rows into version 1 of each (vendor, service, delivery type), effective since 1970-01-01. Confirm both validation queries at the end of the file return `0`.
2. (Shipme-strapi and shipme-go). Both now read only the PSS version in effect, so an older backend would mix versions once a second version is uploaded.
3. Grant the admin role `v0/vendor-country-pss`: `listVersions`, `getVersion`, `template`, `previewVersion`, `createVersion`, `cancelVersion`. Restarting Strapi also grants these to any non-public role that already has `vendor-country-pss.list`.
4. (Frontend). PSS is now managed from Admin → PSS; stop writing `migration/pss.*.sql` files, because their `DELETE ... WHERE vendor = ...` would wipe every version of that vendor.

## 20261113
1. Deploy the backend once so Strapi adds the `credentials.priority` column.
2. Run `migration/credential-priority.20261113.sql`. It backfills a priority (by id) for every credential that has none. 1 is the highest priority.
3. Grant the admin role `v1/admin/credential/priority` (`credentialPriorityUpdate`). Restarting Strapi also grants this to any non-public role that already has `credentialUpdate`.
4. Deploy the frontend. Admins set the order with drag and drop under Credentials > Edit Priority.

## 20260906
1. Stop rate-card import workers.
2. Run `migration/rate-card-group-member-link.20260906.sql`. It adds `membership` (`owned` | `linked`), backfills existing members as `owned`, and drops the global unique index on `rate_card_group_members.collection_id` so one service table can belong to multiple groups.
3. Grant the admin role:
   1. `v0/rate-card-collection/list-linkable` (`listLinkable`)
   2. `v0/rate-card-collection/link` (`link`)
   3. `v0/rate-card-collection/unlink` (`unlink`)
   Restarting Strapi also grants these to any non-public role that already has rate-card `list`, `merge`, or `updateGroup`.
4. Run `migration/rate-card-group-assignment.20260906.sql`. It creates `rate_card_group_assignments` (which group is assigned to a customer) and backfills from fully covered collection assignments. Linking a card into another group does not assign that card's owner group.
5. Deploy the backend and frontend and restart rate-card import workers.

## 20260904
1. Grant the admin role:
   1. `v0/rate-card-collection/create-group-from-csv` (`createGroupFromCsv`)
   Restarting Strapi also grants this to any non-public role that already has rate-card `list`, `merge`, or `updateGroup`.

## 20260823
1. Grant the admin role:
   1. `v0/rate-card-collection/delete-groups` (`deleteGroups`)
   2. `v0/rate-card-collection/delete-collection` (`deleteCollections`)
   3. `v0/rate-card-collection/add-collection` (`addCollection`)
   Restarting Strapi also grants these to any non-public role that already has rate-card `list`, `merge`, or `updateGroup`.

## 20260807
1. Grant the admin role `v0/rate-card-collection/groups/assignable` (`listAssignableGroups`) for the customer rate-card group assignment dropdown.

## 20260803
1. Stop rate-card import workers.
2. Check `rate_card_import_worksheets` for the `vendor`, `service`, and `direction` columns:
   ```sql
   SHOW COLUMNS FROM rate_card_import_worksheets;
   ```
3. If any of those columns are missing, run `migration/rate-card-import-worksheet-identity.20260803.sql` once.
4. Grant the admin role `v0/rate-card-import/worksheet/restart`.
5. Deploy the backend and restart rate-card import workers.

## 20260802
1. Run `migration/rate-card-group-backfill.20260802.sql` after the 20260801 migration. It creates one group and member for every ungrouped rate-card collection without changing existing merged or import groups.
2. Confirm both validation queries return `0`.
3. Deploy the backend and frontend.
4. Verify the admin Rate Cards table contains group rows only. Active imports should appear as `Drafting`; customer assignment and pricing lists must continue to exclude them.

## 20260801
1. Stop rate-card import workers.
2. Run `migration/rate-card-production-drafts.20260801.sql` after the 20260730 migration. Its conditional DDL is replay-safe; cleanup only removes legacy JSON-backed mappings and unfinished jobs whose `draft_group_id` is null. Normalized imports are preserved.
3. Deploy the backend and restart rate-card import workers.
4. Verify customer assignment and pricing lists do not return groups where `is_draft = 1`.

## 20260730
1. Run `migration/rate-card-import-review.20260730.sql`.
2. Grant the admin role:
   1. `v0/rate-card-import/draft/list`
   2. `v0/rate-card-import/draft/save`
   3. `v0/rate-card-import/draft/delete`
   4. `v0/rate-card-import/submit`

## 20260728
1. Run `migration/rate-card-group-collection-type.20260728.sql`.
2. Set `POE_API_KEY` and optionally `POE_RATE_CARD_MODEL`.
3. Grant the admin role:
   1. `v0/rate-card-import/start`
   2. `v0/rate-card-import/status`
   3. `v0/rate-card-import/retry`
   4. `v0/rate-card-import/cancel`
   5. `v0/rate-card-collection/update-group`

## 20260726
1. Grant API
   1. admin:
      1. v0/rate-card-collection/merge

## 20260408
1. Grant API Right
   1. user:
      1. fetchFuelSurchargeList
      2. fuelSurchargeList
   2. admin:
      1. fetchFuelSurchargeList
      2. fuelSurchargeList

## 20260120
1. Grant API Right
   1. user:
      1. v1.locationList

## 20251120
1. Grant API Right
   1. public:
      1. v1:
         1. shipmentOrderQuote

## 20250825
1. Environment Variable
   1. UPS_V2_OAUTH_TRACKING_URL=https://onlinetools.ups.com/api/track/v1/details

## 20250702
1. Environment Variable
   1. SENDGRID_API_KEY
   2. SENDGRID_FROM_EMAIL
   3. SENDGRID_TO_EMAIL
   4. WEBSHARE_PROXY_URL
   5. WEBSHARE_API_KEY

## 20250217
1. Grant API Right
   1. quotation list, save

## 20241126
1. Environment Variable
   1. K5_BASE_URL=https://szmlh.kingtrans.cn

## 20241203
1. pss.20241203.sql

## 20241202
1. pss.20241202.sql

## 20241130
1. Grant right v1: user.userUpdate

## 20241106
1. zone.20241106.sql

## 20241007
1. pss.20241007.sql

## 20240920
1. pss.20240920.sql

### 20240916
1. pss.20240916.sql

### 20240826
1. env
   1. FEDEX_ETD_LETTERHEAD_IMAGE_PATH=./assets/images/fedex-etd-transparent.png
   2. FEDEX_ETD_SIGNATURE_IMAGE_PATH=./assets/images/fedex-etd-transparent.png
2. grant api
   1. admin
      1. v1
         1. admin: credentialUpdate, credentialCreate

### 20240724
1. sql: `UPDATE rate_card_collections SET collection_type = 'freight';`
2. Grant API rights
   2. Admin
      1. v1
         1. admin: fileBatchDownload

### 20240715
1. fedex.icp.pss.sql

### 20240701
1. Grant API rights
   1. User
      1. v1
         1. user: shipmentBatchCreate, shipmentBatchGet, shipmentBatchList, shipmentList, fileBatchDownload
   2. Admin
      1. v1
         1. admin: shipmentList

### 20240625
1. Grant API rights
   1. Public
      1. v1
         1. public: ping

### 20240620
1. mysql: `ALTER TABLE files MODIFY COLUMN name VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;`

### 20240614
1. Set environment variable `UPS_V1_BASIC_SHIPPING_URL`, `UPS_V2_OAUTH_SHIPPING_URL`, `UPS_V1_BASIC_UPLOAD_URL`, `UPS_V2_OAUTH_UPLOAD_URL`

### 20240610
1. Set environment variable `OPENCAGE_API_KEY`, `OPENCAGE_BASE_URL`
2. Grant API rights
   1. Admin
      1. v1
         1. admin: addressSpCityList
   2. User
      1. v1
         1. user: addressSpCityList

### 20240522
1. Migrate database table ups_fuel_surcharges -> vendor_fuel_surcharges
   1. Remove duplicated records in ups_fuel_surcharges (if vendor_fuel_surcharges already synced the latest from vendor)
   2. `INSERT INTO vendor_fuel_surcharges (vendor, date, percentage, country_alpha_2) SELECT 'ups', date, percentage, country_alpha_2 FROM ups_fuel_surcharges;`

### 20240514
1. Grant API rights
   1. Admin
      1. v0
         1. credential-assignment: listAssigned, assign, unassign
         2. discount: listAssigned, assign, unassign
         3. file: downloadById
         4. rate-card: createOrUpdate, list
         5. rate-card-collection: assign, listAll, unassign, list, listAssigned
         6. rating: quote
         7. shipment-order: list, submitReview, get, update
         8. vendor-country-pss: list
         9. vendor-country-zone: list
      2.  v1
          1.  
   2. Shipment
      1. v0
         1. file: downloadById
         2. shipment-order: create, list, get, quote, update
      2. v1
         1. user: shipmentQuote

### 20240406
1. Add environment variable:
```
FEDEX_TEST_BASE_URL=https://apis-sandbox.fedex.com
FEDEX_IS_TEST=false // depends on environment
```

### 20240301
1. Database Migration:
   1. Add PSS for FedEx (migration/fedex.pss.sql)
   2. Add Zone for FedEx (migration/fedex.zone.sql)

### 20231214
1. Add Environment Variables, to support testnet to quote real rate
```
UPS_V1_BASIC_RATING_URL=https://onlinetools.ups.com/ship/v2205/rating/Rate
UPS_V2_OAUTH_RATING_URL=https://onlinetools.ups.com/api/rating/v1/Rate

DHL_V1_BASIC_RATING_URL=https://express.api.dhl.com/mydhlapi/rates?strictValidation=false

FEDEX_BASE_URL=https://apis-sandbox.fedex.com
FEDEX_DOC_BASE_URL=https://documentapi.prod.fedex.com
```
1. Set Vendor Zone for DHL (migration/dhl.zone.sql)
2. Set Vendor PSS (migration/dhl.pss.sql)


### 20231016
1. Allow API to admin (assign, unassign, listAssigned) on strapi

### 20231116
1. Copy vendor, vendor_version -> partner, partner_version (credential, order)
```
UPDATE credentials SET partner = vendor, partner_version = vendor_version;
```
1. Environment Variable
```
KLD_OMS_URL=https://www.i-oms.cn
KLD_OMS_DEVICE_ID=tester
KLD_OIS_BASE_URL=https://ois.intelink.net.cn
```

ITEM	DETAILS
Role
Full-Stack Engineer
Engagement
Independent contractor


Monthly base
480 USD / 30,000 PHP
Payment
13 months per year
Bonus
Performance-based, subject to company and individual performance
