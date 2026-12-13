import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const credentialService = {
  list,
  all,
  get,
  create,
  update,
  updatePriority,
  remove,
};

/**
 * @returns {{
 *  id: number,
 *  attributes: {
 *      vendor: string,
 *      username: string,
 *      password: string,
 *      access_key: string,
 *      account_no: string,
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }[]}
 */
function list(page, { partner }) {
  if (!page || page <= 0) page = 1

  let query = {}
  if (!!partner) query[`filters[partner]`] = partner

  // convert query to search params
  const searchParams = new URLSearchParams(query);
  return restClient.get(`${baseUrl}/credentials?publicationState=preview&sort[0]=priority:asc&sort[1]=id:asc&pagination[page]=${page}&${searchParams.toString()}`, 'admin');
}

function all({ partner }) {
  let query = {}
  if (!!partner) query[`filters[partner]`] = partner

  // convert query to search params
  const searchParams = new URLSearchParams(query);
  return restClient.get(`${baseUrl}/credentials?publicationState=preview&sort[0]=priority:asc&sort[1]=id:asc&${searchParams.toString()}&pagination[page]=1&pagination[pageSize]=999999`, 'admin');
}

/**
 * @returns {{
*  id: number,
*  attributes: {
*      vendor: string,
*      username: string,
*      password: string,
*      access_key: string,
*      account_no: string,
*      display_name: string,
*      createdAt: string,
*  }
* }[]}
*/
function get(id) {
  return restClient.get(`${baseUrl}/credentials/${id}`, 'admin');
}

/**
 * @param {
 *  vendor: string,
 *  display_name: string,
 *  username: string,
 *  password: string,
 *  access_key: string,
 *  account_no: string,
 * }
 * @returns {{
 *  id: number,
 *  attributes: {
 *      vendor: string,
 *      username: string,
 *      password: string,
 *      access_key: string,
 *      account_no: string,
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }}
 */
function create(req) {
  return restClient.post(`${baseUrl}/v1/admin/credential/create`, req?.data, 'admin').then((resp) => { return resp?.data });
}

/**
 * @param {
 *  vendor: string,
 *  display_name: string,
 *  username: string,
 *  password: string,
 *  access_key: string,
 *  account_no: string,
 * }
 * @returns {{
 *  id: number,
 *  attributes: {
 *      vendor: string,
 *      username: string,
 *      password: string,
 *      access_key: string,
 *      account_no: string,
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }}
 */
function update(id, req) {
  return restClient.post(`${baseUrl}/v1/admin/credential/update`, { id: id, params: req?.data }, 'admin').then((resp) => { return resp?.data });
}

/**
 * @param {number[]} idList credential ids, highest priority first
 */
function updatePriority(idList) {
  return restClient.post(`${baseUrl}/v1/admin/credential/priority`, { id_list: idList }, 'admin');
}

/**
 * 
 * @param {string} id 
 * @returns {{
 *  id: number,
 *  attributes: {
 *      vendor: string,
 *      username: string,
 *      password: string,
 *      access_key: string,
 *      account_no: string,
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }}
 */
function remove(id) {
  return restClient.delete(`${baseUrl}/credentials/${id}`, 'admin').then((resp) => { return resp?.data });
}