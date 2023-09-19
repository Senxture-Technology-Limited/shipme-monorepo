import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const axios = require('axios');
const FormData = require('form-data');

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const fileService = {
  upload,
};

function upload(file, userType) {
  let url = `${baseUrl}/upload`

  let body = new FormData();
  body.append('files', file);
  body.append('fileInfo', '{"alternativeText":"","caption":"","name":null}');

  return axios.request({
    method: 'post',
    maxBodyLength: Infinity,
    url: url,
    headers: {
      ...restClient.authHeader(url, userType),
    },
    data: body
  })
}

function download() {
  
}

