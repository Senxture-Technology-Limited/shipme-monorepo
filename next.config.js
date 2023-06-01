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
    apiUrl: process.env.NODE_ENV === 'development'
      ? 'http://localhost:1337/api' // development api
      : 'http://cjp.ovr.mybluehost.me:1337/api', // production api
    goApiUrl: process.env.NODE_ENV === 'development'
      ? 'http://localhost:8080/api' // development api
      : 'http://cjp.ovr.mybluehost.me:8080/api', // production api
  },
}
