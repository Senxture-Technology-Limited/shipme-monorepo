import { ERRORS } from "../../../helpers/constants";

export default {
  all,
};

async function all(ctx, next) {
  ctx.body = { data: ERRORS }
}