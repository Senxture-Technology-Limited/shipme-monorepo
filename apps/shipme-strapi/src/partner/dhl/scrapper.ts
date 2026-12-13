import axios from "axios";
import { load } from "cheerio";
import { VendorFuelSurchargeVO } from "../../models/vo";
import { VENDOR } from "../../helpers/constants";
import moment from "moment";
import BigNumber from "bignumber.js";

export default {
  fetchFuelSurchargeList,
}

async function fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
  const url = 'https://mydhl.express.dhl/hk/en/ship/surcharges.html#/fuel_surcharge';
  const response = await axios.get(url);
  const $ = load(response.data);

  const tableResult = parseFuelSurchargeFromTable($);
  if (tableResult.length > 0) return tableResult;

  return parseFuelSurchargeFromText($.root().text());
}

function parseFuelSurchargeFromTable($: ReturnType<typeof load>): VendorFuelSurchargeVO[] {
  const fuelSurchargeList: VendorFuelSurchargeVO[] = [];

  $('#fuel_surcharge tr').each((index, element) => {
    if (index < 1 || index > 3) return;

    const columns = $(element).find('td');
    const month = $(columns[0]).text().trim();
    const surcharge = $(columns[1]).text().trim();
    const percentage = parsePercentage(surcharge);
    const date = Number(moment(`01 ${month}`, 'DD MMMM YYYY', true).format('YYYYMMDD'));

    if (percentage === null || Number.isNaN(date)) return;
    fuelSurchargeList.push(buildFuelSurcharge(date, percentage));
  });

  return fuelSurchargeList;
}

function parseFuelSurchargeFromText(rawText: string): VendorFuelSurchargeVO[] {
  const lines = rawText
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const startIndex = lines.findIndex(line => line.toLowerCase() === 'domestic and international time definite services');
  const endIndex = lines.findIndex(line => line.toLowerCase() === 'more about domestic and international time definite fuel surcharge');
  const section = lines.slice(startIndex >= 0 ? startIndex + 1 : 0, endIndex > startIndex ? endIndex : lines.length);

  const fuelSurchargeList: VendorFuelSurchargeVO[] = [];
  const uniqueDates = new Set<number>();

  for (let i = 0; i < section.length; i++) {
    const current = section[i];
    const date = parseDateLabel(current);
    if (date === null || uniqueDates.has(date)) continue;

    // Current DHL format puts the percentage in the next few lines after the date label.
    let percentage: number | null = null;
    for (let j = i + 1; j < Math.min(i + 5, section.length); j++) {
      percentage = parsePercentage(section[j]);
      if (percentage !== null) break;
    }
    if (percentage === null) continue;

    uniqueDates.add(date);
    fuelSurchargeList.push(buildFuelSurcharge(date, percentage));
  }

  return fuelSurchargeList.sort((a, b) => b.date - a.date);
}

function parseDateLabel(input: string): number | null {
  // e.g. "April 2026"
  const monthlyMatch = input.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthlyMatch) {
    const date = moment(`01 ${input}`, ['DD MMMM YYYY', 'DD MMM YYYY'], true);
    if (date.isValid()) return Number(date.format('YYYYMMDD'));
  }

  // e.g. "April 20-26, 2026" or "April 27-May 3, 2026"
  const weeklyMatch = input.match(/^([A-Za-z]+)\s+(\d{1,2})-(?:([A-Za-z]+)\s+)?(\d{1,2}),\s*(\d{4})$/);
  if (weeklyMatch) {
    const [, month, startDay, , , year] = weeklyMatch;
    const date = moment(`${startDay} ${month} ${year}`, ['D MMMM YYYY', 'D MMM YYYY'], true);
    if (date.isValid()) return Number(date.format('YYYYMMDD'));
  }

  return null;
}

function parsePercentage(input: string): number | null {
  const match = input.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;

  const percentage = (new BigNumber(match[1])).dividedBy(new BigNumber(100)).toNumber();
  if (percentage < 0 || percentage > 1) return null;
  return percentage;
}

function buildFuelSurcharge(date: number, percentage: number): VendorFuelSurchargeVO {
  return {
    vendor: VENDOR.DHL,
    date,
    percentage,
    country_alpha_2: 'HK',
  };
}