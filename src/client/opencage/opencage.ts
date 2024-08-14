import axios from 'axios';
import { SearchResp } from "./model";

export default {
  search,
}

async function search(addr: string) {
  const url = new URL(strapi.config.get('url.opencage.base', ''))
  url.pathname = "/geocode/v1/json";
  url.searchParams.set("key", strapi.config.get('url.opencage.key', ''))
  url.searchParams.set("q", addr)
  url.searchParams.set("pretty", "1")
  url.searchParams.set("no_annotations", "1")

  const resp = await axios.get(url.toString(), {})
  return resp?.data?.results || []
}