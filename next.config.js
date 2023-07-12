/** @type {import('next').NextConfig} */

const redirects = async () => {
  return [
    {
      source: '/dashboard',
      destination: '/dashboard/order',
      permanent: false,
    },
  ]
}

module.exports = {
  redirects,
  reactStrictMode: true,
  publicRuntimeConfig: process.env.NODE_ENV == "development" ? {
    env: process.env.NODE_ENV,
    apiUrl: process.env.URL_SCHEME + "://localhost:1337/api",
    goApiUrl: process.env.URL_SCHEME + "://localhost:1357/api",
  } : process.env.NODE_ENV === "test" ? {
    env: process.env.NODE_ENV,
    apiUrl: process.env.URL_SCHEME + "://testapi.shipmehk.com/api",
    goApiUrl: process.env.URL_SCHEME + "://testcore.shipmehk.com/api",
  } : process.env.NODE_ENV === "production" ? {
    env: process.env.NODE_ENV,
    urlScheme: process.env.URL_SCHEME,
    apiUrl: process.env.URL_SCHEME + "://api.shipmehk.com/api",
    goApiUrl: process.env.URL_SCHEME + "://core.shipmehk.com/api",
  } : undefined,
}
