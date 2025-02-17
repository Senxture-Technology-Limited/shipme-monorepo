'use strict';

import uploader from "../../../helpers/uploader";
import { BatchQuotationReq } from "../../../models/requests";
import { ServiceQuotationVO } from "../../../models/vo";
import { CanvasRenderingContext2D, createCanvas, loadImage } from 'canvas';
import quotationHistoryDao from "../../dao/services/quotation-history-dao";
import { QuotationHistoryDO } from "../../dao/services/models";
import path from 'path';
import { Canva } from "../../../helpers/canva";
import { PARTNER_MAP, VENDOR_SERVICE_CHARGE_MAP } from "../../../helpers/constants";
import BigNumber from 'bignumber.js';
import { PageParams } from "../../dao/services/dao";

export default {
  saveQuotation,
  generatePngByQuotation,
  listQuotation,
}

async function saveQuotation(params: { req: BatchQuotationReq, serviceQuotationList: ServiceQuotationVO[] }) {
  const { req, serviceQuotationList } = params

  let quotationHistoryDO = await quotationHistoryDao.create({
    data: {
      date: new Date().toISOString(),
      customer_no: req.customer_no,
      request: req,
      result: serviceQuotationList,
    }
  })
  const uploaedFile = await generatePngByQuotation({ quotation: quotationHistoryDO });
  if (!!uploaedFile) {
    // missing service quotation
    quotationHistoryDO = await quotationHistoryDao.updateById({ id: quotationHistoryDO.id, data: { png_file_id: uploaedFile?.id } })
  }

  return quotationHistoryDO
}

async function generatePngByQuotation(params: { quotation: QuotationHistoryDO }) {
  const { quotation } = params;
  const { result: serviceQuotationList } = quotation;

  if (!serviceQuotationList || serviceQuotationList.length === 0) {
    return null;
  }

  // prepare canvas
  const width = 940;
  let height = 0; // TODO: OMG confirm if service charge may cause longer
  for (const serviceQuotation of serviceQuotationList) {
    const { service: vendorService, breakdown, additional, error } = serviceQuotation;
    if (!!error) continue;
    const { service_list } = breakdown;
    height += 230;
    let exceededServiceCount = service_list.length + 2 - 4;
    if (vendorService.vendor == 'fedex' && additional.tax_and_duty?.type == "shipper") exceededServiceCount + 1;
    if (exceededServiceCount > 0) height += (25 * exceededServiceCount);
  }

  const canva = new Canva(width, height);
  canva.fillBackground('#ffffff');

  let top = 0;
  const logoMap = {}
  for (let i = 0; i < serviceQuotationList.length; i++) {
    const { service: vendorService, weight, price, breakdown, unit, additional, tint, error } = serviceQuotationList[i];
    if (!!error) continue;
    const { vendor, service } = vendorService;
    const { billable, actual, dimension } = weight;
    const { base, pss, fuel, service_list } = breakdown;
    const { weight: weightUnit, currency } = unit;
    const { tax_and_duty, from_country_a2, to_country_a2, zone, delivery_type } = additional;

    let partnerMeta = PARTNER_MAP[vendor];
    let logo = logoMap[vendor];
    if (!logo) {
      logo = await loadImage(partnerMeta.logo);
      logoMap[vendor] = logo;
    }
    canva.context.drawImage(logo, 40, top + 80);

    // right
    canva.drawRow(top + 40, true,
      { type: 'text', params: { text: 'Estimated Delivery Date:', font: `bold 21px Helvetica`, color: '#152c5b' } },
      { type: 'space', params: { space: 20 } },
    )
    let estimatedDeliveryDate = 'Peak Season Unable To Estimate'
    if (!!tint) {
      const { date, daysFrom, daysTo } = tint;
      estimatedDeliveryDate = `${date} (${daysFrom == daysTo ? daysFrom : `${daysFrom}-${daysTo}`} days)`
    }
    canva.drawRow(top + 70, true,
      { type: 'text', params: { text: estimatedDeliveryDate, font: 'bold 21px Helvetica', bold: true, color: '#152c5b' } },
      { type: 'space', params: { space: 20 } },
    )
    canva.drawRow(top + 120, true,
      { type: 'text', params: { text: `${currency} ${price}`, font: 'bold 21px Helvetica', bold: true, color: '#152c5b' } },
      { type: 'space', params: { space: 20 } },
    )
    canva.drawRow(top + 150, true,
      { type: 'circle', params: { radius: 5, color: '#51BB25' } },
      { type: 'space', params: { space: 5 } },
      { type: 'text', params: { text: `Billable: ${billable} KG`, font: '16px Helvetica', color: '#62759d' } },
      { type: 'space', params: { space: 20 } },
    )
    canva.drawRow(top + 175, true,
      { type: 'circle', params: { radius: 5, color: '#51BB25' } },
      { type: 'space', params: { space: 5 } },
      { type: 'text', params: { text: `${from_country_a2} -> ${to_country_a2}`, font: '16px Helvetica', color: '#62759d' } },
      { type: 'space', params: { space: 20 } },
    )
    canva.drawRow(top + 200, true,
      { type: 'circle', params: { radius: 5, color: '#51BB25' } },
      { type: 'space', params: { space: 5 } },
      { type: 'text', params: { text: `Zone ${zone} (${delivery_type})`, font: '16px Helvetica', color: '#62759d' } },
      { type: 'space', params: { space: 20 } },
    )

    // left
    canva.context.font = 'bold 21px Helvetica';
    canva.context.fillStyle = '#152c5b';
    canva.context.fillText(`${partnerMeta.name} - ${partnerMeta.service_map[service]?.name}`, 160, top + 40); // header

    const freight = new BigNumber(base).plus(pss).toNumber()
    canva.drawRow(top + 120, false,
      { type: 'space', params: { space: 160 } },
      { type: 'text', params: { text: `${currency} ${freight}`, font: '16px Helvetica', color: '#152c5b' } },
      { type: 'text', params: { text: ' - FREIGHT', font: '16px Helvetica', color: '#62759d' } },
    )
    canva.drawRow(top + 145, false,
      { type: 'space', params: { space: 160 } },
      { type: 'text', params: { text: `${currency} ${fuel}`, font: '16px Helvetica', color: '#152c5b' } },
      { type: 'text', params: { text: ' - FUEL SURCHARGE', font: '16px Helvetica', color: '#62759d' } },
    )
    let count = 2;
    if (vendor == 'fedex' && tax_and_duty?.type == "shipper") {
      canva.drawRow(top + 170, false,
        { type: 'space', params: { space: 160 } },
        { type: 'text', params: { text: `Depends on FedEx`, font: '16px Helvetica', color: '#152c5b' } },
        { type: 'text', params: { text: ' - DUTY & TAX SURCHARGES', font: '16px Helvetica', color: '#62759d' } },
      )
      count += 1
    }
    for (const vendor_service of service_list) {
      const vendorMap = VENDOR_SERVICE_CHARGE_MAP[vendor] || {}
      const name = vendorMap[vendor_service.code] || vendor_service.name.toUpperCase()
      canva.drawRow(top + 170 + (count - 2) * 25, false,
        { type: 'space', params: { space: 160 } },
        { type: 'text', params: { text: `${vendor_service.currency} ${vendor_service.price}`, font: '16px Helvetica', color: '#152c5b' } },
        { type: 'text', params: { text: ` - ${name}`, font: '16px Helvetica', color: '#62759d' } },
      )
      count += 1
    }

    // prepare for next quotation
    if (count > 4) top += (count - 4) * 25;
    top += 230;
  }

  // 将画布转换为 PNG Buffer
  const pngBuffer = canva.canvas.toBuffer('image/png');

  // save to s3
  const uploadedFile = await uploader.uploadBuffer(pngBuffer, 'png');
  return uploadedFile;
}

async function listQuotation(params: { filter: any, page: PageParams }) {
  const { filter, page } = params;
  const result = await quotationHistoryDao.list({ filter, page: page });
  return result;
}