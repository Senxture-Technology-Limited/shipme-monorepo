/**
 * credential-assignment controller
 */

export default {
  listAssigned,
  assign,
  unassign,
};

async function listAssigned(ctx, next) {
  try {
    const { query } = ctx.request.body
    const data = await strapi.entityService.findMany("api::dao.credential-assignment", {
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
    const { source_type, source_id, credential_id } = ctx.request.body

    // TODO: validate params

    // check if assignment already existed
    const existed = await strapi.entityService.findMany("api::dao.credential-assignment", {
      filters: {
        source_type: source_type,
        source_id: source_id,
        credential_id: `${credential_id}`
      },
      limit: 1,
    })
    if (!!existed && existed.length > 0) {
      ctx.badRequest("credential already assigned");
      return
    }

    // create discount assignment
    await strapi.entityService.create("api::dao.credential-assignment", {
      data: {
        source_type: source_type,
        source_id: source_id,
        credential_id: `${credential_id}`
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
    const assignment = await strapi.entityService.findOne("api::dao.credential-assignment", id)
    if (!assignment) {
      ctx.badRequest("assignment not exists");
      return
    }

    // delete discount assignment
    await strapi.entityService.delete("api::dao.credential-assignment", assignment.id)

    ctx.body = { data: true };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}