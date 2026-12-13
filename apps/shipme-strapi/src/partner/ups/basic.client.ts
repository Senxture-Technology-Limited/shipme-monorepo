import axios from 'axios';
import moment from 'moment';
import { AuthError } from '../../helpers/auth-error';

export default {
  async paperlessPushImage(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/rest/PaperlessDocumentAPI";
    return this.post(credential, reqBody, url);
  },
  async uploadPaperlessDocument(credential, reqBody) {
    let url = strapi.config.get('url.ups.upload.v1_basic', '')
    return this.post(credential, reqBody, url);
  },
  pickupUrl() {
    return strapi.config.get('url.ups.base', '') + "/ship/v1707/pickups";
  },
  async pickup(credential, reqBody) {
    return this.post(credential, reqBody, this.pickupUrl());;
  },
  async shipping(credential, reqBody) {
    let url = strapi.config.get('url.ups.shipping.v1_basic', '')
    return this.post(credential, reqBody, url);
  },
  async rating(credential, reqBody) {
    let url = strapi.config.get('url.ups.rating.v1_basic', '')
    return this.post(credential, reqBody, url);
  },
  async track(credential, upsOrderID) {
    let url = strapi.config.get('url.ups.base', '') + `/track/v1/details/${upsOrderID}`;
    return this.get(credential, url);
  },
  async tint(credential, reqBody) {
    let resp = {"emsResponse":{"shipDate":"2024-05-23","shipTime":"04:16:17","billType":"03","dutyType":"09","residentialIndicator":"02","destinationCityName":"MANCHESTER","destinationCountryName":"UNITED STATES","destinationCountryCode":"US","destinationPostalCode":"03104","destinationPostalCodeLow":"03104","destinationPostalCodeHigh":"03104","destinationStateProvince":"NH","originCityName":"BERLIN","originCountryName":"GERMANY","originCountryCode":"DE","originPostalCode":"10703","originStateProvince":"BERLIN","shipmentContentsCurrencyCode":"USD","weightUnitOfMeasure":"LBS","weight":"10.5","shipmentContentsValue":"10.5","guaranteeSuspended":false,"numberOfServices":6,"services":[{"serviceLevel":"01","serviceLevelDescription":"UPS Worldwide Express","businessTransitDays":3,"totalTransitDays":5,"deliveryDate":"2024-05-25","deliveryTime":"12:00:00","deliveryDayOfWeek":"SAT","nextDayPickupIndicator":"0","saturdayPickupIndicator":"0","saturdayDeliveryIndicator":"1","saturdayDeliveryDate":"2024-05-25","saturdayDeliveryTime":"12:00:00","guaranteeIndicator":"1","restDaysCount":2,"holidayCount":0,"delayCount":0,"commitTime":"12:00:00","serviceRemarksText":"SATURDAY DELIVERY EXTRA CHARGE10KG & 25KG BOX SRVC AVAIL                                                CNY / HOL :  US 27MAY24 MEMORIAL DAY","shipDate":"2024-05-23","pickupTime":"20:00:00","pickupDate":"2024-05-23","poddate":"2024-05-29","poddays":1,"cstccutoffTime":"18:00:00"},{"serviceLevel":"21","serviceLevelDescription":"UPS Express Plus®","businessTransitDays":3,"totalTransitDays":5,"deliveryDate":"2024-05-28","deliveryTime":"08:00:00","deliveryDayOfWeek":"TUE","nextDayPickupIndicator":"0","saturdayPickupIndicator":"0","saturdayDeliveryIndicator":"0","saturdayDeliveryTime":"00:00:00","guaranteeIndicator":"1","restDaysCount":2,"holidayCount":0,"delayCount":0,"commitTime":"08:00:00","serviceRemarksText":"CNY / HOL :  US 27MAY24 MEMORIAL DAY","shipDate":"2024-05-23","pickupTime":"20:00:00","pickupDate":"2024-05-23","poddate":"2024-05-29","poddays":1,"cstccutoffTime":"18:00:00"},{"serviceLevel":"01","serviceLevelDescription":"UPS Express®","businessTransitDays":3,"totalTransitDays":5,"deliveryDate":"2024-05-28","deliveryTime":"10:30:00","deliveryDayOfWeek":"TUE","nextDayPickupIndicator":"0","saturdayPickupIndicator":"0","saturdayDeliveryIndicator":"0","sundayDeliveryIndicator":"0","guaranteeIndicator":"1","restDaysCount":2,"holidayCount":0,"delayCount":0,"commitTime":"10:30:00","serviceRemarksText":"SATURDAY DELIVERY EXTRA CHARGE10KG & 25KG BOX SRVC AVAIL                                                CNY / HOL :  US 27MAY24 MEMORIAL DAY","shipDate":"2024-05-23","pickupTime":"20:00:00","pickupDate":"2024-05-23","poddate":"2024-05-29","poddays":1,"cstccutoffTime":"18:00:00"},{"serviceLevel":"28","serviceLevelDescription":"UPS Express Saver","businessTransitDays":3,"totalTransitDays":5,"deliveryDate":"2024-05-28","deliveryTime":"23:30:00","deliveryDayOfWeek":"TUE","nextDayPickupIndicator":"0","saturdayPickupIndicator":"0","saturdayDeliveryIndicator":"0","saturdayDeliveryTime":"00:00:00","guaranteeIndicator":"1","restDaysCount":2,"holidayCount":0,"delayCount":0,"commitTime":"23:30:00","serviceRemarksText":"10KG & 25KG BOX SRVC AVAIL                                                CNY / HOL :  US 27MAY24 MEMORIAL DAY","shipDate":"2024-05-23","pickupTime":"20:00:00","pickupDate":"2024-05-23","poddate":"2024-05-29","poddays":1,"cstccutoffTime":"18:00:00"},{"serviceLevel":"29","serviceLevelDescription":"UPS Worldwide Express Freight","businessTransitDays":3,"totalTransitDays":5,"deliveryDate":"2024-05-28","deliveryTime":"23:30:00","deliveryDayOfWeek":"TUE","nextDayPickupIndicator":"0","saturdayPickupIndicator":"0","saturdayDeliveryIndicator":"0","saturdayDeliveryTime":"00:00:00","guaranteeIndicator":"1","restDaysCount":2,"holidayCount":0,"delayCount":0,"commitTime":"23:30:00","serviceRemarksText":"CNY / HOL :  US 27MAY24 MEMORIAL DAY","shipDate":"2024-05-23","pickupTime":"17:00:00","pickupDate":"2024-05-23","poddate":"2024-05-29","poddays":1,"cstccutoffTime":"15:00:00"},{"serviceLevel":"05","serviceLevelDescription":"UPS Expedited","businessTransitDays":4,"totalTransitDays":6,"deliveryDate":"2024-05-29","deliveryTime":"23:30:00","deliveryDayOfWeek":"WED","nextDayPickupIndicator":"0","saturdayPickupIndicator":"0","saturdayDeliveryIndicator":"0","saturdayDeliveryTime":"00:00:00","guaranteeIndicator":"0","restDaysCount":2,"holidayCount":0,"delayCount":0,"commitTime":"23:30:00","serviceRemarksText":"IF GUARANTEE IS NO, THEN GUARANTEE WILL APPLY FOR US PAYERS ONLY          ","shipDate":"2024-05-23","pickupTime":"20:00:00","pickupDate":"2024-05-23","poddate":"2024-05-30","poddays":1,"cstccutoffTime":"18:00:00"}]}}
    resp.emsResponse.services = resp.emsResponse.services.map(service => {
      service.businessTransitDays = 3
      service.totalTransitDays = 4
      service.deliveryDate = moment().add(4, 'days').format('YYYY-MM-DD')
      return service;
    })
    return ;
  },

  async get(credential, url) {
    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "AccessLicenseNumber": credential?.access_key,
        "Username": credential?.username,
        "Password": credential?.password,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    try {
      return await axios.get(url, config)
    } catch (e) {
      // basic auth 401/403 is an invalid secret.
      if (e?.response?.status === 401 || e?.response?.status === 403) {
        throw new AuthError("invalid_secret", "Credential details are invalid", e)
      }
      throw e
    }
  },
  async post(credential, reqBody, url) {
    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "AccessLicenseNumber": credential.access_key,
        "Username": credential.username,
        "Password": credential.password,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    try {
      return await axios.post(url, reqBody, config)
    } catch (e) {
      // basic auth 401/403 is an invalid secret.
      if (e?.response?.status === 401 || e?.response?.status === 403) {
        throw new AuthError("invalid_secret", "Credential details are invalid", e)
      }
      throw e
    }
  },
}