import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const credentialService = {
    list,
    create,
    update,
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
function list() {
    return restClient.get(`${baseUrl}/credentials`);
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
    return restClient.post(`${baseUrl}/credentials`, req).then((resp) => {return resp.data});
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
    return restClient.put(`${baseUrl}/credentials/${id}`, req).then((resp) => {return resp.data});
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
    return restClient.delete(`${baseUrl}/credentials/${id}`).then((resp) => {return resp.data});
}