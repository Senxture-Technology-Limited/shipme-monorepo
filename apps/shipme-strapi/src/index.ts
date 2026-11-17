const RATE_CARD_COLLECTION_GRANT_ACTIONS = [
  "api::v0.rate-card-collection.deleteGroups",
  "api::v0.rate-card-collection.deleteCollections",
  "api::v0.rate-card-collection.createGroupFromCsv",
  "api::v0.rate-card-collection.addCollection",
  "api::v0.rate-card-collection.listLinkable",
  "api::v0.rate-card-collection.link",
  "api::v0.rate-card-collection.unlink",
  "api::v0.rate-card-collection.copyGroup",
  "api::v0.rate-card-collection.replaceGroup",
  "api::v0.rate-card-collection.updateCollection",
]

const RATE_CARD_COLLECTION_SIBLING_ACTIONS = [
  "api::v0.rate-card-collection.merge",
  "api::v0.rate-card-collection.updateGroup",
  "api::v0.rate-card-collection.list",
]

const SHIPMENT_REVIEW_ACTION = "api::v0.shipment-order.submitReview"
const SHIPMENT_PICKUP_ACTIONS = [
  "api::v0.shipment-order.cancelPickup",
  "api::v0.shipment-order.reschedulePickup",
]

const SHIPMENT_DRAFT_QUOTE_ACTION = "api::v1.user.shipmentDraftQuote"
const SHIPMENT_DRAFT_SAVE_ACTION = "api::v1.user.shipmentDraftSave"
const SHIPMENT_QUOTE_ACTION = "api::v1.user.shipmentQuote"

const CREDENTIAL_UPDATE_ACTION = "api::v1.admin.credentialUpdate"
const CREDENTIAL_PRIORITY_UPDATE_ACTION = "api::v1.admin.credentialPriorityUpdate"

async function grantRateCardCollectionPermissions(strapi) {
  const publicRole = await strapi.query("plugin::users-permissions.role").findOne({
    where: { type: "public" },
  })
  const publicRoleId = publicRole?.id
  const siblingPermissions = await strapi.query("plugin::users-permissions.permission").findMany({
    where: { action: { $in: RATE_CARD_COLLECTION_SIBLING_ACTIONS } },
    populate: ["role"],
  })

  const roleIds = new Set()
  for (const permission of siblingPermissions) {
    const roleId = permission.role?.id ?? permission.role
    if (!roleId || roleId === publicRoleId) continue
    roleIds.add(roleId)
  }

  for (const roleId of roleIds) {
    for (const action of RATE_CARD_COLLECTION_GRANT_ACTIONS) {
      const existing = await strapi.query("plugin::users-permissions.permission").findOne({
        where: { action, role: roleId },
      })
      if (existing) continue
      await strapi.query("plugin::users-permissions.permission").create({
        data: { action, role: roleId },
      })
    }
  }
}

async function grantShipmentDraftQuotePermission(strapi) {
  const publicRole = await strapi.query("plugin::users-permissions.role").findOne({
    where: { type: "public" },
  })
  const permissions = await strapi.query("plugin::users-permissions.permission").findMany({
    where: { action: SHIPMENT_QUOTE_ACTION },
    populate: ["role"],
  })

  for (const permission of permissions) {
    const roleId = permission.role?.id ?? permission.role
    if (!roleId || roleId === publicRole?.id) continue
    for (const action of [SHIPMENT_DRAFT_QUOTE_ACTION, SHIPMENT_DRAFT_SAVE_ACTION]) {
      const existing = await strapi.query("plugin::users-permissions.permission").findOne({
        where: { action, role: roleId },
      })
      if (existing) continue
      await strapi.query("plugin::users-permissions.permission").create({
        data: { action, role: roleId },
      })
    }
  }
}

async function grantCredentialPriorityPermission(strapi) {
  const publicRole = await strapi.query("plugin::users-permissions.role").findOne({
    where: { type: "public" },
  })
  const permissions = await strapi.query("plugin::users-permissions.permission").findMany({
    where: { action: CREDENTIAL_UPDATE_ACTION },
    populate: ["role"],
  })

  for (const permission of permissions) {
    const roleId = permission.role?.id ?? permission.role
    if (!roleId || roleId === publicRole?.id) continue
    const existing = await strapi.query("plugin::users-permissions.permission").findOne({
      where: { action: CREDENTIAL_PRIORITY_UPDATE_ACTION, role: roleId },
    })
    if (existing) continue
    await strapi.query("plugin::users-permissions.permission").create({
      data: { action: CREDENTIAL_PRIORITY_UPDATE_ACTION, role: roleId },
    })
  }
}

// admin permission
async function grantShipmentPickupPermissions(strapi) {
  const publicRole = await strapi.query("plugin::users-permissions.role").findOne({
    where: { type: "public" },
  })
  const permissions = await strapi.query("plugin::users-permissions.permission").findMany({
    where: { action: SHIPMENT_REVIEW_ACTION },
    populate: ["role"],
  })

  for (const permission of permissions) {
    const roleId = permission.role?.id ?? permission.role
    if (!roleId || roleId === publicRole?.id) continue
    for (const action of SHIPMENT_PICKUP_ACTIONS) {
      const existing = await strapi.query("plugin::users-permissions.permission").findOne({
        where: { action, role: roleId },
      })
      if (existing) continue
      await strapi.query("plugin::users-permissions.permission").create({
        data: { action, role: roleId },
      })
    }
  }
}

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register(/*{ strapi }*/) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }) {
    try {
      await grantRateCardCollectionPermissions(strapi)
    } catch (err) {
      strapi.log.warn(`Unable to grant rate-card collection permissions: ${err?.message || err}`)
    }
    try {
      await grantShipmentDraftQuotePermission(strapi)
    } catch (err) {
      strapi.log.warn(`Unable to grant shipment draft quote permission: ${err?.message || err}`)
    }
    try {
      await grantCredentialPriorityPermission(strapi)
    } catch (err) {
      strapi.log.warn(`Unable to grant credential priority permission: ${err?.message || err}`)
    }
    try {
      await grantShipmentPickupPermissions(strapi)
    } catch (err) {
      strapi.log.warn(`Unable to grant shipment pickup permissions: ${err?.message || err}`)
    }
  },
};
