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
    apiUrl: "http://localhost:1337/api",
    goApiUrl: "http://localhost:1357/api",
  } : process.env.NODE_ENV === "test" ? {
    env: process.env.NODE_ENV,
    apiUrl: "https://testapi.shipmehk.com/api",
    goApiUrl: "https://testcore.shipmehk.com/api",
  } : process.env.NODE_ENV === "production" ? {
    env: process.env.NODE_ENV,
    apiUrl: "https://api.shipmehk.com/api",
    goApiUrl: "https://core.shipmehk.com/api",
  } : process.env.NODE_ENV === "prod/kld" ? {
    env: process.env.NODE_ENV,
    apiUrl: "https://api.kldhk.com/api",
    goApiUrl: "https://core.kldhk.com/api",
  } : undefined,
}
