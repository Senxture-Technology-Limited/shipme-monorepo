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
  publicRuntimeConfig: {
    apiUrl: process.env.SHIPME_API_URL,
    goApiUrl: process.env.SHIPME_GO_API_URL,
  },
}
