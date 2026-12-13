import { DAO } from "./dao";
import { UserDO } from "./models";

class UserDAO extends DAO<UserDO> {
  constructor() {
    super("plugin::users-permissions.user")
  }
}

export default new UserDAO;