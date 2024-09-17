import { DAO } from "./dao";
import { CredentialDO } from "./models";

class CredentialDAO extends DAO<CredentialDO> {
  constructor() {
    super("api::credential.credential")
  }
}

export default new CredentialDAO;