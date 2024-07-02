import { DAO } from "./dao";
import { CredentialAssignmentDO } from "./models";

class CredentialAssignmentDAO extends DAO<CredentialAssignmentDO> {
  constructor() {
    super("api::dao.credential-assignment")
  }
}

export default new CredentialAssignmentDAO;