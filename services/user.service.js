import { BehaviorSubject } from 'rxjs';
import getConfig from 'next/config';
import Router from 'next/router';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;
const userSubject = new BehaviorSubject(process.browser && JSON.parse(localStorage.getItem('user')));

export const userService = {
    get userValue () { return userSubject.value },
    login,
    logout,

    list,
    create,
};

function login(identifier, password, userType) {
    return restClient.post(`${baseUrl}/auth/local`, { identifier, password })
      .then(user => {
        if (userType && user?.user?.user_type != userType) {
          throw new Error('Invalid User Type')
        }

        // publish user to subscribers and store in local storage to stay logged in between page refreshes
        userSubject.next(user);
        localStorage.setItem('user', JSON.stringify(user));

        return user;
      });
}

function logout(defaultLoginUrl) {
    // remove user from local storage, publish null to user subscribers and redirect to login page
    localStorage.removeItem('user');
    userSubject.next(null);
    Router.push(defaultLoginUrl);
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
   return restClient.post(`${baseUrl}/users`, req).then((resp) => {return resp.data});
}