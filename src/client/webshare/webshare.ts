'use strict';

import axios from 'axios';

export default {
  listProxy,
}

async function listProxy() {
  const url = strapi.config.get('url.webshare.url', '');
  const resp = await axios.get(url, {
    headers: {
      'Authorization': `Token ${strapi.config.get('url.webshare.key', '')}`
    }
  })
  return resp.data.results || [];
}
