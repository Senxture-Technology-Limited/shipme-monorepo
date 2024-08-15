export default {
  routes: [
    {
      method: 'GET',
      path: '/v1/public/ping',
      handler: 'public.ping',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ]
}
