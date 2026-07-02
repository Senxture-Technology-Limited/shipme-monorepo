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

const shipmeEnv = process.env.SHIPME_NEXTJS_ENV || "development";

module.exports = {
  redirects,
  reactStrictMode: true,
  publicRuntimeConfig: shipmeEnv == "development" ? {
    env: shipmeEnv,
    apiUrl: "http://localhost:1337/api",
    goApiUrl: "http://localhost:1357/api",
    defaultIsCompanyNameEditable: true,
  } : shipmeEnv === "test" ? {
    env: shipmeEnv,
    apiUrl: "https://testapi.shipmehk.com/api",
    goApiUrl: "https://testcore.shipmehk.com/api",
    defaultIsCompanyNameEditable: true,
  } : shipmeEnv === "production" ? {
    env: shipmeEnv,
    apiUrl: "https://api.shipmehk.com/api",
    goApiUrl: "https://core.shipmehk.com/api",
    defaultIsCompanyNameEditable: true,
  } : shipmeEnv === "kld" ? {
    env: shipmeEnv,
    apiUrl: "https://api.kldhk.com/api",
    goApiUrl: "https://core.kldhk.com/api",
    defaultIsCompanyNameEditable: false,
  } : undefined,
}
