/**
 * discount-assignment controller
 */

export default {
  listAssigned,
  assign,
  unassign,
};

async function listAssigned(ctx, next) {
  try {
    const { query } = ctx.request.body
    const data = await strapi.entityService.findMany("api::dao.discount-assignment", {
      filters: query || {},
      sort: { createdAt: 'desc' },
    })
    ctx.body = { data: data };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function assign(ctx, next) {
  try {
    const { discount_type, discount, source_type, source_id, target_type, target_id, vendor } = ctx.request.body

    // validate discount type
    switch (discount_type) {
      case 'percentage':
        break;
      default:
        ctx.badRequest("invalid discount_type");
        return
    }

    // validate source_type
    switch (source_type) {
      case 'customer':
        // TODO : validate source_id
        break;
      default:
        ctx.badRequest("invalid source_type");
        return
    }

    // validate target_type
    switch (target_type) {
      case 'pss':
        // TODO : validate target_id
        break;
      case 'quotation':
        if (!(Number(discount) > 0)) {
          ctx.badRequest("quotation percentage must be greater than 0");
          return
        }
        break;
      default:
        ctx.badRequest("invalid source_type");
        return
    }

    // check if assignment already existed
    const existedFilters = {
      source_type: source_type,
      source_id: source_id,
      target_type: target_type,
      target_id: target_id,
    }
    if (target_type !== 'quotation') existedFilters["vendor"] = vendor
    const existed = await strapi.entityService.findMany("api::dao.discount-assignment", {
      filters: existedFilters,
      limit: 1,
    })
    if (!!existed && existed.length > 0) {
      ctx.badRequest("discount already assigned");
      return
    }

    // create discount assignment
    await strapi.entityService.create("api::dao.discount-assignment", {
      data: {
        discount_type: discount_type,
        source_type: source_type,
        source_id: source_id,
        target_type: target_type,
        target_id: target_id,
        vendor: vendor,
        discount: discount,
      }
    })

    ctx.body = { data: true, };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function unassign(ctx, next) {
  try {
    const { id } = ctx.request.body

    // TODO: validate params
   
    // check if assignment exists
    const assignment = await strapi.entityService.findOne("api::dao.discount-assignment", id)
    if (!assignment) {
      ctx.badRequest("assignment not exists");
      return
    }

    // delete discount assignment
    await strapi.entityService.delete("api::dao.discount-assignment", assignment.id)

    ctx.body = { data: true };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}