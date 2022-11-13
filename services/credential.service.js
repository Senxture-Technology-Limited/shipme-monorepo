import { BehaviorSubject } from 'rxjs';
import getConfig from 'next/config';
import Router from 'next/router';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;
const userSubject = new BehaviorSubject(process.browser && JSON.parse(localStorage.getItem('user')));

export const credentialService = {
    list,
    create,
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
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }[]}
 */
function list() {
    return restClient.get(`${baseUrl}/api/credentials`);
}

/**
 * @param {
 *  vendor: string,
 *  display_name: string,
 *  username: string,
 *  password: string,
 *  access_key: string,
 * }
 * @returns {{
 *  id: number,
 *  attributes: {
 *      vendor: string,
 *      username: string,
 *      password: string,
 *      access_key: string,
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }}
 */
function create(req) {
    return restClient.post(`${baseUrl}/api/credentials`, req).then((resp) => {return resp.data});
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
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }}
 */
function remove(id) {
    return restClient.delete(`${baseUrl}/api/credentials/${id}`).then((resp) => {return resp.data});
}