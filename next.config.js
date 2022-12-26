/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  publicRuntimeConfig: {
      apiUrl: process.env.NODE_ENV === 'development'
          ? 'http://localhost:1337/api' // development api
          : 'http://api.shipmehk.com/api' // production api
  }
}

module.exports = nextConfig
