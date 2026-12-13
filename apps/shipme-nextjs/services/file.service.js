import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const axios = require('axios');
const FormData = require('form-data');

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const fileService = {
  upload,
  download,
  downloadByUrl,
  downloadInBatch,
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

function downloadInBatch(idList, userType) {
  const url = `${baseUrl}/v1/${userType}/file/batch-download?${idList.map(id => `id=${id}`).join('&')}`

  return axios.request({
    method: 'get',
    maxBodyLength: Infinity,
    url: url,
    headers: {
      ...restClient.authHeader(url, userType),
    },
  })
}

function download(id, userType) {
  const url = `${baseUrl}/file/download?id=${id}`

  return axios.request({
    method: 'get',
    maxBodyLength: Infinity,
    url: url,
    headers: {
      ...restClient.authHeader(url, userType),
    },
  })
}

async function downloadByUrl(url) {
  const response = await axios.request({
    method: 'get',
    maxBodyLength: Infinity,
    url: url,
    responseType: 'arraybuffer'
  });
  return response.data;
}

