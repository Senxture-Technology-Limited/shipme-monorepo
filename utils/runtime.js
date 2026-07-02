export const isTestnetEnv = (env) => !env || env === "development" || env === "local" || env === "test" || env === "testnet";

export const removeShipmeWording = (text) => {
  if (!text) return text;

  return text
    .replace(/Shipme HK Limited/gi, "")
    .replace(/Shipme HK\s*\|\s*/gi, "")
    .replace(/\bShipme\b\s*/gi, "")
    .trim();
};
