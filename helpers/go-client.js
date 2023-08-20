import getConfig from 'next/config';

import { userService } from '../services/user.service';
import { message } from 'antd';
import { GO_RESP_CODE } from '../services/constants';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.goApiUrl}`;

export const goClient = {
  get,
  post,
  put,
  delete: _delete,

  authHeader,
};

function get(path, userType = 'user') {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'GET',
    headers: authHeader(url, userType)
  };
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) });
}

function post(path, body, userType = 'user') {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader(url, userType) },
    body: JSON.stringify(body)
  };
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) });
}

function put(path, body, userType = 'user') {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeader(url, userType) },
    body: JSON.stringify(body)
  };
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) });
}

// prefixed with underscored because delete is a reserved word in javascript
function _delete(path, userType = null) {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'DELETE',
    headers: authHeader(url, userType)
  };
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) });
}

// helper functions

function authHeader(url, userType) {
  if (!userType) return {};

  // return auth header with jwt if user is logged in and request is to the api url
  const jwt = userService.getJwt(userType);
  const isLoggedIn = jwt;
  if (isLoggedIn) {
    return { Authorization: `Bearer ${jwt}` };
  }

  return {};
}

function handleResponse(response, userType) {
  return response.text().then(text => {
    const data = text && JSON.parse(text);
    if ([401].includes(response.status) && userService.getJwt(userType)) {
      userService.logout(userType);
      return Promise.reject("Not Authenticated");
    }

    if (!data) {
      console.log("empty data", response);
      return Promise.reject("Unexpected Error");
    }

    if (data.code != GO_RESP_CODE.SUCCESS) {
      if (data.code === GO_RESP_CODE.UNAUTHED) userService.logout(userType);
      return Promise.reject(data);
    }

    return data;
  });
}
