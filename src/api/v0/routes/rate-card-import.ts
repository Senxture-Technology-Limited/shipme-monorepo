export default {
  routes: [
    {
      method: "POST",
      path: "/rate-card-import/start",
      handler: "rate-card-import.start",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/status",
      handler: "rate-card-import.status",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/draft/list",
      handler: "rate-card-import.draftList",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/draft/save",
      handler: "rate-card-import.draftSave",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/draft/delete",
      handler: "rate-card-import.draftDelete",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/submit",
      handler: "rate-card-import.submit",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/retry",
      handler: "rate-card-import.retry",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/worksheet/restart",
      handler: "rate-card-import.restartWorksheet",
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: "POST",
      path: "/rate-card-import/cancel",
      handler: "rate-card-import.cancel",
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
}
