# Incident Report — Incorrect Invoice Freight Pricing (Rate Card Assignment)

**Prepared for:** Shipme client stakeholders  
**Prepared by:** Senxture / Shipme engineering  
**Date:** 13 November 2026  
**Status:** Root cause confirmed · Production data cleaned · Permanent fix implemented & verified (pending production deploy)

---

## 1. Summary

Some customer invoices were generated with **freight selling amounts that did not match** the rate card shown as assigned in the admin UI.

**Example observed**

| Item | Value |
|------|--------|
| Expected freight (assigned selling rate card) | **HKD 589.70** |
| Freight written on generated invoice | **HKD 550.36** |
| Related billing file | FedEx carrier CSV (e.g. shipments billed under account **00A425**) |

The admin UI correctly showed the customer under the intended rate card group (e.g. “2026 general rate card”). Invoice generation, however, could still apply a **different, unintended rate card** (or fall back to carrier cost behaviour) because of a second, hidden assignment store that had become out of sync.

---

## 2. Impact

- **Pricing:** Affected invoices could under- or over-charge freight relative to the commercial rate card intended for that customer.
- **Operations / trust:** UI assignment and invoice pricing could disagree, making investigation confusing.
- **Scope:** Not every customer was affected. Impact was concentrated where rate cards had been **imported / replaced** while other rate card groups **linked** those service tables, which incorrectly copied collection-level assignments across customers.

Misaligned (orphan) collection-level assignments were identified in production and **removed** as an immediate containment step.

---

## 3. Timeline (high level)

| Phase | What happened |
|-------|----------------|
| Detection | Client / ops reported invoice freight not matching the rate shown on the assigned rate card. |
| Investigation | Compared UI assignment, database assignment tables, FedEx CSV shipment details, and invoice generation logic. |
| Containment | Located misaligned collection-level assignments; deleted orphan rows so pricing would follow the intended group assignment again. |
| Fix | Removed dual assignment model; invoice + admin APIs now use **group assignment only**; import/replace no longer spills assignments via linked cards. |
| Verification | Unit tests, API end-to-end (including import-replace spillover path), and admin UI checks completed successfully in a local environment. |

---

## 4. Root cause

### 4.1 Two assignment systems were in use

The product maintained **two** ways of recording “which rates apply to a customer”:

1. **Group assignment** (what the Customer UI shows) — customer → rate card **group** → member service tables.  
2. **Collection assignment** (what invoice generation used) — customer → individual rate card **collection** rows, stored separately.

When these two stores disagreed, the UI looked correct while invoices priced from the wrong tables.

### 4.2 How they went out of sync (“spillover”)

When a rate card group was **imported or replaced**, the system inferred which customers should receive the new collections not only from customers **actually assigned to that group**, but also from customers on **other groups that merely linked** those collections.

That incorrectly wrote collection-level assignments for customers who only used the linked card as part of a different commercial package (e.g. general rate card). Over time this produced **orphan / misaligned** collection assignments (including cross-customer private cards).

### 4.3 Why the invoice amount looked wrong

Invoice generation indexed rates by service key. Extra unintended collections could:

- **Overwrite** the intended general-card rate for the same service key, or  
- Cause the engine to **miss** the intended selling rate and behave as if no matching selling rate was found (leaving carrier-side amounts visible on the invoice).

In the reported example, the invoice freight of **HKD 550.36** did **not** come from the intended **HKD 589.70** (Zone K / 5.5 kg) cell on the commercial rate card the UI showed for the customer.

---

## 5. Immediate actions taken

1. Confirmed UI vs invoice data sources were different tables.  
2. Produced detection SQL for misaligned collection assignments (assigned at collection level but not granted by the customer’s group membership).  
3. **Deleted orphan misaligned assignments** in production after review.  
4. Confirmed remaining customers should again price from their intended **group** assignment once invoices are regenerated with corrected data / fix.

> Note: Excel invoices already issued are static files. Correcting assignment data does not rewrite past Excel files; affected invoices should be **regenerated** if commercial correction is required.

---

## 6. Permanent fix

### Design change

**Single source of truth:** only **group assignments** define which rates a customer gets.

```
Customer → rate_card_group_assignments → rate_card_group_members → rate card collections → rates
```

### Engineering changes (Strapi + Go invoice service)

- Stop writing / reading the legacy collection-level assignment table for pricing.  
- Invoice generation resolves collections via **group assignment → group members**.  
- Rate card **import / replace** only considers customers **explicitly assigned to the target group** (no spillover through linked memberships).  
- Database migration to **drop** the legacy collection assignment table after cutover.  
- Admin assign / unassign / create / replace flows updated accordingly.

### Verification completed (pre-production)

| Check | Result |
|-------|--------|
| Existing group assignments continue to resolve | Pass |
| Assign / unassign customer ↔ group | Pass |
| Import-replace with linked groups (spillover regression) | Pass — linker customers not moved / not counted as target assignees |
| Create / replace / update rate card groups | Pass |
| Invoice generate via group-assignment path | Pass |
| Automated rate-card import / membership unit tests | Pass |

---

## 7. Residual risk & recommendations

1. **Deploy** the Strapi + Go changes and migration to production in a coordinated window.  
2. **Regenerate** any commercially disputed invoices after deploy (or after the orphan cleanup, if already sufficient for those accounts).  
3. Spot-check a sample of customers that share **linked** rate cards across groups.  
4. Optionally keep a one-off audit query after deploy to confirm no legacy collection-assignment table remains and group assignments match commercial intent.

---

## 8. Client-facing conclusion

This was **not** a random calculation bug on a single weight/zone cell. It was a **data consistency defect**: invoice pricing could follow a hidden, outdated assignment path created during rate card import/replace when cards were linked across groups.

We have:

- cleaned the incorrect production assignment rows,  
- redesigned the system so UI and invoice share one assignment model, and  
- verified the spillover path and related flows in testing.

After production deployment of the fix, newly generated invoices will follow the rate card group shown in the admin UI.

---

## 9. Contact

For follow-up on regeneration of specific invoices or deploy scheduling, please contact your Shipme / Senxture technical counterpart.
