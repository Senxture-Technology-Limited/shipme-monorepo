/**
 * rating service
 */

import axios from 'axios';

const SERVICE_PACKAGE = new Map<string, string>([
    ["65", "02"], // 65 UPS Saver, 02 Package
    ["08", "02"], // 08 UPS Expedited, 02 Package
    ["07", "02"], // 07 UPS Express, 02 Package
    ["96", "30"], // 96 UPS Worldwide Express Freight, 30 Pallet
]); 
 
const SURCHARGE_CODE = new Map<string, string>([
    ["100", "ADDITIONAL HANDLING"],
    ["110", "COD"],
    ["120", "DELIVERY CONFIRMATION"],
    ["121", "SHIP DELIVERY CONFIRMATION"],
    ["190", "EXTENDED AREA"],
    ["199", "HAZ MAT"],
    ["200", "DRY ICE"],
    ["201", "ISC SEEDS"],
    ["202", "ISC PERISHABLES"],
    ["203", "ISC TOBACCO"],
    ["204", "ISC PLANTS"],
    ["205", "ISC ALCOHOLIC BEVERAGES"],
    ["206", "ISC BIOLOGICAL SUBSTANCES"],
    ["207", "ISC SPECIAL EXCEPTIONS"],
    ["220", "HOLD FOR PICKUP"],
    ["240", "ORIGIN CERTIFICATE"],
    ["250", "PRINT RETURN LABEL"],
    ["258", "EXPORT LICENSE VERIFICATION"],
    ["260", "PRINT N MAIL"],
    ["270", "RESIDENTIAL ADDRESS"],
    ["280", "RETURN SERVICE 1ATTEMPT"],
    ["290", "RETURN SERVICE 3ATTEMPT"],
    ["300", "SATURDAY DELIVERY"],
    ["310", "SATURDAY INTERNATIONAL PROCESSING FEE 350 ELECTRONIC RETURN LABEL"],
    ["374", "UPS PREPARED SED FORM"],
    ["375", "FUEL SURCHARGE"],
    ["376", "DELIVERY AREA"],
    ["377", "LARGE PACKAGE"],
    ["378", "SHIPPER PAYS DUTY TAX"],
    ["379", "SHIPPER PAYS DUTY TAX UNPAID"],
    ["380", "EXPRESS PLUS SURCHARGE"],
    ["400", "INSURANCE"],
    ["401", "SHIP ADDITIONAL HANDLING"],
    ["402", "SHIPPER RELEASE"],
    ["403", "CHECK TO SHIPPER"],
    ["405", "GERMAN PICKUP"],
    ["406", "GERMAN ROAD TAX"],
    ["407", "EXTENDED AREA PICKUP"],
    ["410", "RETURN OF DOCUMENT"],
    ["430", "PEAK/DEMAND SEASON"],
    ["431", "ADDITIONAL HANDLING SEASONAL SURCHARGE"],
    ["440", "SHIP LARGE PACKAGE"],
    ["441", "CARBON NEUTRAL"],
    ["444", "IMPORT CONTROL"],
    ["445", "COMMERCIAL INVOICE REMOVAL"],
    ["446", "IMPORT CONTROL ELECTRONIC LABEL"],
    ["447", "IMPORT CONTROL PRINT LABEL"],
    ["448", "IMPORT CONTROL PRINT AND MAIL LABEL"],
    ["449", "IMPORT CONTROL ONE PICK UP ATTEMPT LABEL"],
    ["450", "IMPORT CONTROL THREE PICK UP ATTEMPT LABEL"],
    ["452", "REFRIGERATION"],
    ["464", "EXCHANGE PRINT RETURN LABEL"],
    ["470", "COMMITTED DELIVERY WINDOW"],
    ["480", "SECURITY SURCHARGE"],
    ["492", "CUSTOMER TRANSACTION FEE"],
    ["500", "SHIPMENT COD"],
    ["510", "LIFT GATE FOR PICKUP"],
    ["511", "LIFT GATE FOR DELIVERY"],
    ["512", "DROP OFF AT UPS FACILITY"],
    ["515", "UPS PREMIUM CARE"],
    ["520", "OVERSIZE PALLET"],
    ["530", "FREIGHT DELIVERY SURCHARGE"],
    ["531", "FREIGHT PICKUP SURCHARGE"],
    ["540", "DIRECT TO RETAIL"],
    ["541", "NO ACCESS POINT"],
    ["542", "DELIVER TO ADDRESSEE ONLY"],
    ["543", "DIRECT TO RETAIL COD"],
    ["544", "RETAIL ACCESS POINT"],
    ["546", "ELECTRONIC PACKAGE RELEASE AUTHENTICATION"],
    ["547", "PAY AT STORE"],
    ["549", "INSIDE DELIVERY"],
    ["550", "ITEM DISPOSAL"],
    ["551", "UK BORDER FEE"],
    ["555", "UPS PREMIER SILVER"],
    ["556", "UPS PREMIER GOLD"],
    ["557", "UPS PREMIER PLATINUM"],
    ["558", "DDU OVERSIZE"],
])

export default () => ({
    quote: async (ctx) => {
        try {
            // fetching data
            const credentialList = await strapi.entityService.findMany(
                "api::credential.credential",
                {
                    fields: ["id", "display_name", "vendor", "username", "password", "access_key", "account_no"],
                    publicationState: "live"
                },
            );
            
            return await Promise.all(credentialList.map((credential) => {
              return quoteRate(credential, ctx.request.body).catch(e => {
                console.log("QuoteRate with credential throws exception: ", e)
              });
            }));
        } catch (err) {
            console.log("QuoteRate throws exception: ", err)
            return err;
        }
    },
});

const quoteRate = async(credential, data): Promise<Object> => {
    switch (credential.vendor) {
      case "ups":
        return upsQuoteRate(credential, data);
    }

    return {}; // TODO : TBC
}

const upsQuoteRate = async (credential, data): Promise<Object> => {
    let url = strapi.config.get('url.ups.base', '') + "/ship/v2205/rating/Rate";

    // set content-type header and data as json in args parameter
    let config = {
        headers: {
            "Content-Type": "application/json",
            "AccessLicenseNumber": credential.access_key,
            "Username": credential.username,
            "Password": credential.password,
            "transId": `shipme.rate.${Date.now()}`, // TODO : TBC, An identifier unique to the request.
            "transactionSrc": "shipme.test", // TODO : TBC, Identifies the client/source application that is calling
        }
    }

    let packageCode = SERVICE_PACKAGE.has(data.service) ? SERVICE_PACKAGE.get(data.service) : "02"; // default 02 package
    let isHk = data.fromCountryCode == "HK";

    let reqBody = {
        "UPSSecurity": {
          "UsernameToken": {
            "Username": credential.username,
            "Password": credential.password,
          },
          "ServiceAccessToken": {
            "AccessLicenseNumber": credential.access_key,
          }
        },
        "RateRequest": {
          "Request": {
            "RequestOption": "Ratetimeintransit",
            "SubVersion": "1801"
          },
          "CustomerClassification": {
            "Code": "00"
          },
          "Shipment": {
            "Shipper": {
              "ShipperNumber": credential.account_no,
              "Address": {
                "CountryCode": "HK",
                "PostalCode": ""
              }
            },
            "ShipFrom": {
              "Address": {
                "CountryCode": data.fromCountryCode,
                "PostalCode": data.fromPostalCode,
                "StateProvinceCode": data.fromStateProvinceCode,
                "City": data.fromCity,
              }
            },
            "ShipTo": {
              "Address": {
                "CountryCode": data.toCountryCode,
                "PostalCode": data.toPostalCode,
                "StateProvinceCode": data.toStateProvinceCode,
                "City": data.toCity,
              }
            },
            "Package": data.packages.map(pkg => ({
                "PackagingType": {
                    "Code": `${packageCode}`
                },
                "Dimensions": {
                    "UnitOfMeasurement": {
                        "Code": `${isHk ? "CM" : "IN"}`,
                    },
                    "Length": `${pkg.length}`,
                    "Width": `${pkg.width}`,
                    "Height": `${pkg.height}`
                },
                "PackageWeight": {
                    "UnitOfMeasurement": {
                        "Code": `${isHk ? "KGS" : "LBS"}`,
                    },
                    "Weight": `${pkg.weight}`
                }
            })),
            "PaymentDetails": {
              "ShipmentCharge": [
                {
                  "Type": "01",
                  "BillShipper": {
                    "AccountNumber": credential.account_no
                  }
                },
              ]
            },
            "NumOfPieces": `${data.packages.length}`,
            "Service": {
              "Code": `${data.service}`,
            },
            "ShipmentRatingOptions": {
              "NegotiatedRatesIndicator": {}
            },
            "ShipmentTotalWeight": {
              "Weight": `${data.packages.reduce((accumulator, pkg) => {
                return accumulator + pkg.weight;
              }, 0)}`,
              "UnitOfMeasurement": {
                "Code": `${isHk ? "KGS" : "LBS"}`,
              }
            }
          }
        }
    }

    if (data.signatureType != "") {
        reqBody.RateRequest.Shipment["ShipmentServiceOptions"] = {
            "DeliveryConfirmation": {
                "DCISType": `${data.signatureType}`,
            }
        }
    }

    if (data.declaredValue > 0) {
        reqBody.RateRequest.Shipment.Package["PackageServiceOptions"] = {
            "DeclaredValue": {
                "CurrencyCode": "HKD",
                "MonetaryValue": `${data.declaredValue}`,
            }
        }
    }

    if (data.dutyAndTaxPayer == "shipper") {
      reqBody.RateRequest.Shipment.PaymentDetails.ShipmentCharge.push(
        {
          "Type": "02",
          "BillShipper": {
            "AccountNumber": credential.account_no
          }
        }
      )
    }

    console.log("req: ", JSON.stringify(reqBody));

    return axios.post(url, reqBody, config).then(resp => {   
        let rate = resp.data.RateResponse.RatedShipment;

        let totalCharges = rate.TotalCharges;
        let baseCharges = rate.BaseServiceCharge;
        let negotiatedCharges = rate.NegotiatedRateCharges;
        let transportation = rate.TransportationCharges;

        let itemizedCharges = rate.ItemizedCharges;
        itemizedCharges = itemizedCharges ? itemizedCharges : [];

        let items = []
        itemizedCharges.forEach((charge)=> {
            items.push({
                "code": charge.Code,
                "item": SURCHARGE_CODE.has(charge.Code) ? SURCHARGE_CODE.get(charge.Code) : charge.Code,
                "currency": charge.CurrencyCode,
                "amount": charge.MonetaryValue,
            })
        })

        let result = {
            "credential": {
                "vendor": credential.vendor,
                "displayName": credential.display_name,
                "username": credential.username,
            },
            "rate": {
                "total": {
                    "currency": totalCharges.CurrencyCode,
                    "amount": totalCharges.MonetaryValue,
                    "negotiatedAmount": -1,
                    "negotiatedCurrency": "",
                },
                "base": {
                    "currency": baseCharges.CurrencyCode,
                    "amount": baseCharges.MonetaryValue,
                    "negotiatedAmount": -1,
                    "negotiatedCurrency": "",
                },
                "transportation": {
                    "currency": transportation.CurrencyCode,
                    "amount": transportation.MonetaryValue,
                },
                "items": items,
            }
        }

        if (negotiatedCharges != null && negotiatedCharges != undefined) {
            result.rate.total.negotiatedAmount = negotiatedCharges.TotalCharge.MonetaryValue
            result.rate.total.negotiatedCurrency = negotiatedCharges.TotalCharge.CurrencyCode
            result.rate.base.negotiatedAmount = negotiatedCharges.BaseServiceCharge.MonetaryValue
            result.rate.base.negotiatedCurrency = negotiatedCharges.BaseServiceCharge.CurrencyCode
        }

        return result;
    })
}
