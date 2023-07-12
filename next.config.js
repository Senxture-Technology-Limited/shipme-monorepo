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
    apiUrl: "https://localhost:1337/api",
    goApiUrl: "https://localhost:1357/api",
  } : process.env.NODE_ENV === "test" ? {
    env: process.env.NODE_ENV,
    apiUrl: "https://testapi.shipmehk.com/api",
    goApiUrl: "https://testcore.shipmehk.com/api",
  } : process.env.NODE_ENV === "production" ? {
    env: process.env.NODE_ENV,
    apiUrl: "https://api.shipmehk.com/api",
    goApiUrl: "https://core.shipmehk.com/api",
  } : undefined,
}
