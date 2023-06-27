import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';
import { SP_CODE_MAP } from './constants';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const addressService = {
  batchCreate,
  validate,
  getSpCodeMap,
  getUserAddress,
  getUserAddressList,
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
function validate(req) {
  return restClient.post(`${baseUrl}/address/validate`, req, 'admin');
}

function getSpCodeMap() {
  console.log(SP_CODE_MAP);
  return { ...SP_CODE_MAP } // { "country alpha2" : { "sp code" : "state / province name" } }
}

function getUserAddress({ userId, addressId, userType }) {
  return restClient.get(`${baseUrl}/user-addresses?id=${addressId}&user_id=${userId}`, userType);
}

function getUserAddressList({ userId, userType, tag }) {
  let query = `filters[user_id][$eq]=${userId}&pagination[pageSize]=9999`
  if (tag) query += `&filters[tag][$eq]=${tag}`;
  return restClient.get(`${baseUrl}/user-addresses?${query}`, userType);
}

function batchCreate({ userId, addressList, userType }) {
  addressList.forEach(address => {
    address.user_id = `${userId}`
    restClient.post(`${baseUrl}/user-addresses`, { data: address }, userType);
  })
}