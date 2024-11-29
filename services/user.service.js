import { BehaviorSubject } from 'rxjs';
import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;
const jwtValue = new BehaviorSubject(process.browser && localStorage.getItem('jwt'));
const userJwtValue = new BehaviorSubject(process.browser && localStorage.getItem('user-jwt'));

export const userService = {
  getJwt,
  getThisUser,
  login,
  logout,

  getById,
  list,
  count,
  create,
  update,

  updateTintWarning,
};

function getJwt(userType = null) {
  switch (userType) {
    case 'admin':
      return jwtValue.value
    case 'user':
    default:
      return userJwtValue.value
  }
}

function getThisUser(userType = 'user') {
  return restClient.get(`${baseUrl}/users/me`, userType)
}

function login(identifier, password, userType) {
  return restClient.post(`${baseUrl}/auth/local`, { identifier, password }, userType)
    .then(resp => {
      console.log(resp)
      console.log(userType, resp?.user?.user_type)
      if (userType && resp?.user?.user_type != userType) {
        throw new Error('Invalid User Type')
      }

      // publish user to subscribers and store in local storage to stay logged in between page refreshes
      switch (userType) {
        case 'admin':
          jwtValue.next(resp.jwt);
          localStorage.setItem('jwt', resp.jwt);
          break;
        case 'user':
        default:
          userJwtValue.next(resp.jwt);
          localStorage.setItem('user-jwt', resp.jwt);
          break;
      }

      return resp;
    });
}

function logout(userType) {
  console.log(userType)
  // remove user from local storage, publish null to user subscribers and redirect to login page
  switch (userType) {
    case 'admin':
      localStorage.removeItem('jwt');
      jwtValue.next(null);
      break;
    case 'user':
    default:
      localStorage.removeItem('user-jwt');
      userJwtValue.next(null);
      break;
  }
}

function getById({userId, userType}) {
  return restClient.get(`${baseUrl}/users/${userId}`, userType);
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
function list(page, limit) {
  if (!limit || limit <= 0) limit = 0;

  if (!page || page <= 0) page = 1
  page = (page - 1) * limit

  return restClient.get(`${baseUrl}/users?start=${page}&limit=${limit}`, 'admin');
}

function count() {
  return restClient.get(`${baseUrl}/users/count`, 'admin');
}

/**
 * @param {
 *  "username": "1234",
 *  "password": "1234!1234",
 *  "email": "1234@gmail.com",
 *  "user_type": "user"
 * }
 * @returns {{
 *  id: number,
 *  ...
 * }}
 */
function create(req) {
  return restClient.post(`${baseUrl}/users`, req, 'admin').then((resp) => { return resp?.data });
}

/**
 * @param {...}
 * @returns {...}
 */
function update(id, req) {
  return restClient.put(`${baseUrl}/users/${id}`, req, 'admin').then((resp) => { return resp?.data });
}

function updateTintWarning(id, tintWarning) {
  return restClient.post(`${baseUrl}/v1/user/user/update`, { id: id, tint_warning: tintWarning }, 'user').then((resp) => { return resp?.data });
}