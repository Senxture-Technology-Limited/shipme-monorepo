# Deployment Guide

## Deployment Todo
### 20231214
1. Add Environment Variables, to support testnet to quote real rate
```
UPS_V1_BASIC_RATING_URL=https://onlinetools.ups.com/ship/v2205/rating/Rate
UPS_V2_OAUTH_RATING_URL=https://onlinetools.ups.com/api/rating/v1/Rate

DHL_V1_BASIC_RATING_URL=https://express.api.dhl.com/mydhlapi/rates?strictValidation=false
```

### 20231016
1. Allow API to admin (assign, unassign, listAssigned) on strapi

### 20231116
1. Copy vendor, vendor_version -> partner, partner_version (credential, order)
```
UPDATE credentials SET partner = vendor, partner_version = vendor_version;
```
1. Environment Variable
```
KLD_OMS_URL=https://demo.i-oms.cn
KLD_OMS_DEVICE_ID=tester
```
