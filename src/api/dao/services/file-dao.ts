import { DAO } from "./dao";
import { FileDO } from "./models";

class FileDAO extends DAO<FileDO> {
  constructor() {
    super("plugin::upload.file")
  }
}

export default new FileDAO;