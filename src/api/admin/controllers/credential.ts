import { ERRORS } from "../../../helpers/constants";
import oisClient from "../../../partner/kld/ois.client";
import CredentialDAO from "../../dao/services/CredentialDAO";
import CredentialSvc from "../../svc/services/CredentialSvc";


export default {
  listChannel,
};

async function listChannel(ctx, next) {
  try {
    const credentialId = ctx.request.body?.query?.credential_id
    if (!credentialId || isNaN(credentialId)) throw new Error("Invalid Credential ID")
    const credential = await CredentialDAO.getById({ id: credentialId })
    if (!credential) throw new Error(ERRORS.CREDENTIAL_NOT_FOUND.message);

    await oisClient().listOptions({ credential: credential, tableNameList: ["bas_good_type", "bas_cocustom_type"] })

    const channelList = await CredentialSvc.listChannel({ credential: credential })
    ctx.body = { data: channelList };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}
