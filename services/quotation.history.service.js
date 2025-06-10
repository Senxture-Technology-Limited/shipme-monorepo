'use strict';

import getConfig from 'next/config';
import { restClient } from "../helpers/rest-client";
import { USER_TYPE } from "./constants";

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export default {
  save,
  list,
}

async function save(req) {
  return restClient.post(`${baseUrl}/v1/user/quotation/save`, req, USER_TYPE.USER);
}

async function list(req) {
  return restClient.post(`${baseUrl}/v1/user/quotation/list`, req, USER_TYPE.USER);
}