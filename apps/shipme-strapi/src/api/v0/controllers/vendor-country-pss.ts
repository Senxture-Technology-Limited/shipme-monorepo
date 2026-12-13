/**
 * vendor-country-pss controller
 */

import pssSvc, { PssValidationError } from "../../svc/services/pss-svc"

export default {
  list,
  listVersions,
  getVersion,
  template,
  previewVersion,
  createVersion,
  cancelVersion,
};

// PSS rows currently in effect, one version per (vendor, service, delivery_type).
async function list(ctx, next) {
  try {
    ctx.body = await pssSvc.listActiveRows();
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function listVersions(ctx) {
  try {
    const req = ctx.request.body || {}
    ctx.body = {
      data: await pssSvc.listVersions({ vendor: req.vendor, service: req.service, deliveryType: req.delivery_type }),
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function getVersion(ctx) {
  try {
    const req = ctx.request.body || {}
    ctx.body = { data: await pssSvc.getVersion({ versionId: req.version_id }) }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function template(ctx) {
  try {
    const req = ctx.request.body || {}
    ctx.body = {
      data: await pssSvc.getTemplate({ vendor: req.vendor, service: req.service, deliveryType: req.delivery_type }),
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function previewVersion(ctx) {
  try {
    ctx.body = { data: await pssSvc.previewVersion(parseVersionReq(ctx.request.body)) }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function createVersion(ctx) {
  try {
    ctx.body = {
      data: await pssSvc.createVersion({
        ...parseVersionReq(ctx.request.body),
        uploadedBy: getUserLabel(ctx.state.user),
      }),
    }
  } catch (err) {
    if (!(err instanceof PssValidationError)) console.log(err)
    ctx.badRequest(err.message || err, err instanceof PssValidationError ? { issues: err.issues } : undefined)
  }
}

async function cancelVersion(ctx) {
  try {
    const req = ctx.request.body || {}
    ctx.body = {
      data: await pssSvc.cancelVersion({ versionId: req.version_id, cancelledBy: getUserLabel(ctx.state.user) }),
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

function parseVersionReq(body) {
  const req = body || {}
  return {
    vendor: req.vendor,
    service: req.service,
    deliveryType: req.delivery_type,
    effectiveAt: req.effective_at,
    remarks: req.remarks,
    rows: req.rows,
  }
}

function getUserLabel(user) {
  if (!user) return null
  return user.email || user.username || `user:${user.id}`
}
