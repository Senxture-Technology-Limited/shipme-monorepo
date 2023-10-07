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
  publicRuntimeConfig: process.env.SHIPME_NEXTJS_ENV == "development" ? {
    env: process.env.SHIPME_NEXTJS_ENV,
    apiUrl: "http://localhost:1337/api",
    goApiUrl: "http://localhost:1357/api",
    defaultIsCompanyNameEditable: true,
  } : process.env.SHIPME_NEXTJS_ENV === "test" ? {
    env: process.env.SHIPME_NEXTJS_ENV,
    apiUrl: "https://testapi.shipmehk.com/api",
    goApiUrl: "https://testcore.shipmehk.com/api",
    defaultIsCompanyNameEditable: true,
  } : process.env.SHIPME_NEXTJS_ENV === "production" ? {
    env: process.env.SHIPME_NEXTJS_ENV,
    apiUrl: "https://api.shipmehk.com/api",
    goApiUrl: "https://core.shipmehk.com/api",
    defaultIsCompanyNameEditable: true,
  } : process.env.SHIPME_NEXTJS_ENV === "kld" ? {
    env: process.env.SHIPME_NEXTJS_ENV,
    apiUrl: "https://api.kldhk.com/api",
    goApiUrl: "https://core.kldhk.com/api",
    defaultIsCompanyNameEditable: false,
  } : undefined,
}
