export default ({ env }) => ({
  apiKey: env("POE_API_KEY"),
  rateCardModel: env("POE_RATE_CARD_MODEL", "gpt-5.4-mini"),
  rateCardTimeoutMs: env.int("POE_RATE_CARD_TIMEOUT_MS", 300000),
  rateCardReasoningEffort: env("POE_RATE_CARD_REASONING_EFFORT", "none"),
  baseUrl: "https://api.poe.com/v1",
})
