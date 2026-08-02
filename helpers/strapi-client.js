import getConfig from 'next/config';

import { userService } from '../services/user.service';
import { message } from 'antd';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const strapiClient = {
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
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) }).catch(handleError);
}

function post(path, body, userType = 'user', options = {}) {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader(url, userType) },
    credentials: 'include',
    body: JSON.stringify(body)
  };
  return fetch(url, requestOptions)
    .then((resp) => { return handleResponse(resp, userType, options) })
    .catch((error) => handleError(error, options));
}

function put(path, body, userType = 'user') {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeader(url, userType) },
    body: JSON.stringify(body)
  };
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) }).catch(handleError);
}

// prefixed with underscored because delete is a reserved word in javascript
function _delete(path, userType = null) {
  const url = `${baseUrl}${path}`
  const requestOptions = {
    method: 'DELETE',
    headers: authHeader(url, userType)
  };
  return fetch(url, requestOptions).then((resp) => { return handleResponse(resp, userType) }).catch(handleError);
}

// helper functions

function authHeader(url, userType) {
  if (!userType) return {};

  // return auth header with jwt if user is logged in and request is to the api url
  const jwt = userService.getJwt(userType);
  const isLoggedIn = jwt;
  const isApiUrl = url.startsWith(publicRuntimeConfig.apiUrl);
  if (isLoggedIn && isApiUrl) {
    return { Authorization: `Bearer ${jwt}` };
  } else {
    return {};
  }
}

function handleResponse(response, userType, options = {}) {
  return response.text().then(text => {
    const data = text && JSON.parse(text);

    if (!response.ok) {
      if ([401].includes(response.status) && userService.getJwt(userType)) {
        userService.logout(userType);
      } else if ([400].includes(response.status)) {
        console.error(data)
        if (!options.inlineError) message.error(data.error.message);
      } else {
        console.error(data)
        if (!options.inlineError) message.error(`Please contact the administrator: ${response.status}`)
      }

      if (options.inlineError) {
        return Promise.reject(new Error(data?.error?.message || `Request failed with status ${response.status}`));
      }
      return Promise.reject(response);
    }

    return data;
  });
}

function handleError(err, options = {}) {
  console.log(err);
  if (options.inlineError) return Promise.reject(err);
}
