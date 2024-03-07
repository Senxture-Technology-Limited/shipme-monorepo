import axios from 'axios';
import fs from 'fs';
import { v4 as uuid } from 'uuid';
import path from 'path';

const promisify = require('util').promisify
const mkdirAsync = promisify(fs.mkdir);

export default {
  async downloadPdf(url): Promise<string> {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });

    const filePath = `./.tmp/download/${uuid()}.pdf`;
    const dirPath = path.dirname(filePath);
    await mkdirAsync(dirPath, { recursive: true });
    const writer = fs.createWriteStream(filePath);
    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', () => resolve(filePath));
      writer.on('error', reject);
    });
  }
}
