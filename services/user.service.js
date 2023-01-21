import { BehaviorSubject } from 'rxjs';
import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;
const jwtValue = new BehaviorSubject(process.browser && localStorage.getItem('jwt'));

export const userService = {
    get jwt () { return jwtValue.value },
    getThisUser,
    login,
    logout,

    list,
    create,
    update,
};

function getThisUser() {
  if (!jwtValue.value) return null;
  return restClient.get(`${baseUrl}/users/me`) 
}

function login(identifier, password, userType) {
    return restClient.post(`${baseUrl}/auth/local`, { identifier, password })
      .then(user => {
        if (userType && user?.user?.user_type != userType) {
          throw new Error('Invalid User Type')
        }

        // publish user to subscribers and store in local storage to stay logged in between page refreshes
        jwtValue.next(user.jwt);
        localStorage.setItem('jwt', user.jwt);

        return user;
      });
}

function logout() {
    // remove user from local storage, publish null to user subscribers and redirect to login page
    localStorage.removeItem('jwt');
    jwtValue.next(null);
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
function list() {
   return restClient.get(`${baseUrl}/users`);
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
   return restClient.post(`${baseUrl}/users`, req).then((resp) => {return resp.data});
}

/**
 * @param {...}
 * @returns {...}
 */
function update(id, req) {
   return restClient.put(`${baseUrl}/users/${id}`, req).then((resp) => {return resp.data});
}