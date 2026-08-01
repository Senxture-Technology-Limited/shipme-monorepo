export default ({ env }) => ({
  apiKey: env("POE_API_KEY"),
  rateCardModel: env("POE_RATE_CARD_MODEL", "kimi-k2.7-code-n"),
  rateCardTimeoutMs: env.int("POE_RATE_CARD_TIMEOUT_MS", 300000),
  baseUrl: "https://api.poe.com/v1",
})
