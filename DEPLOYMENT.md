# Deployment Guide

## Deployment Todo
### 20231016
1. Allow API to admin (assign, unassign, listAssigned) on strapi

### 20231116
1. Copy vendor, vendor_version -> partner, partner_version (credential, order)
```
UPDATE credentials SET partner = vendor, partner_version = vendor_version;
UPDATE shipment_orders SET partner = vendor, partner_version = vendor_version;
```
1. Environment Variable
```
KLD_OMS_URL=https://demo.i-oms.cn
KLD_OMS_DEVICE_ID=tester
```
