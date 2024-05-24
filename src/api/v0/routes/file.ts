export default {
  routes: [
    {
      method: 'GET',
      path: '/file/download',
      handler: 'file.downloadById',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
