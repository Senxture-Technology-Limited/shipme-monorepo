import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';
import { SP_CODE_MAP } from './constants';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const addressService = {
  batchCreate,
  validate,
  listSpCity,
  getSpCodeMap,
  getUserAddress,
  getUserAddressList,
  removeUserAddress,
  listLocation,
};

/**
 * @param {{
 *  countryCode: string,
 *  postalCode: string,
 *  stateProvinceCode: string, // optional
 *  city: string // optional
 * }}
 * 
 * @returns {{
 *  error: "Error", // only appear when error exists
 *  result: [{
 *      stateProvinceCode: string,
 *      city: string
 *  }]
 * }}
 */
async function validate(req, userType) {
  return await restClient.post(`${baseUrl}/address/validate`, req, userType);
}

async function listSpCity(req, userType) {
  return await restClient.post(`${baseUrl}/v1/${userType}/address/spcity/list`, req, userType);
}

function getSpCodeMap() {
  return { ...SP_CODE_MAP } // { "country alpha2" : { "sp code" : "state / province name" } }
}

function getUserAddress({ userId, addressId, userType }) {
  return restClient.get(`${baseUrl}/user-addresses?id=${addressId}&user_id=${userId}`, userType);
}

function getUserAddressList({ userId, userType, tag }) {
  let query = `publicationState=preview&filters[user_id][$eq]=${userId}&pagination[pageSize]=9999&sort=id:desc`
  if (tag) query += `&filters[tag][$eq]=${tag}`;
  return restClient.get(`${baseUrl}/user-addresses?${query}`, userType);
}

function removeUserAddress({ id, userType }) {
  return restClient.delete(`${baseUrl}/user-addresses/${id}`, userType);
}

function batchCreate({ userId, addressList, userType }) {
  addressList.forEach(address => {
    address.user_id = `${userId}`
    restClient.post(`${baseUrl}/user-addresses`, { data: address }, userType);
  })
}

async function listLocation(req, userType) {
  return await restClient.post(`${baseUrl}/v1/${userType}/location/list`, req, userType);
}