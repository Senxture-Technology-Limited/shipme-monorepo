/**
 * rating service
 */

import axios from 'axios';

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
            
            let credentialRatingList: Array<Object> = [];
            let credential;
            for (let i = 0; i < credentialList.length; i++) {
                credential = credentialList[i];
                try {
                    let rate = await quoteRate(credential, ctx.request.body);
                    credentialRatingList.push({
                        credential: {
                            vendor: credential.vendor,
                            displayName: credential.display_name,
                            username: credential.username,
                        },
                        rate: rate,
                    });
                } catch(e) {
                    console.log(e)
                }
            }

            // return the data
            return credentialRatingList;
        } catch (err) {
            return err;
        }
    },
});

const quoteRate = async(credential, data): Promise<Object> => {
    switch (credential.vendor) {
        case "ups":
            return await upsQuoteRate(credential, data);
    }

    return {}; // TODO : TBC
}

const upsQuoteRate = async (credential, data): Promise<Object> => {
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

    let reqBody = {
        "RateRequest": {
            "Request": {
                "SubVersion":"1703",
                "TransactionReference": {
                    "CustomerContext": ""
                }
            },
            "Shipment": {
                "ShipmentRatingOptions": {
                    "NegotiatedRatesIndicator": "TRUE",
                },
                "Shipper": {
                    "Name": "Billy Blanks",
                    "ShipperNumber": credential.account_no,
                    "Address": {
                        "PostalCode": data.fromPostalCode,
                        "CountryCode": data.fromCountryCode,
                    }
                },
                "ShipTo": {
                    "Name": "Sarita Lynn",
                    "Address": {
                        "PostalCode": data.toPostalCode,
                        "CountryCode": data.toCountryCode,
                    }
                },
                "ShipFrom": {
                    "Name": "Billy Blanks",
                    "Address": {
                        "PostalCode": data.fromPostalCode,
                        "CountryCode": data.fromCountryCode,
                    }
                },
                "NumOfPieces": `${data.pieces}`,
                "Service": {
                    "Code": data.service
                },
                "Package": {
                    "PackagingType": {
                        "Code": "02",
                        "Description": "Package"
                    },
                    "Dimensions": {
                        "UnitOfMeasurement": {
                            "Code": "CM"
                        },
                        "Length": `${data.length}`,
                        "Width": `${data.width}`,
                        "Height": `${data.height}`
                    },
                    "PackageWeight": {
                        "UnitOfMeasurement": {
                            "Code": "KGS"
                        },
                        "Weight": `${data.weight}`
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

    let resp = await axios.post("https://wwwcie.ups.com/ship/v2205/rating/Rate", reqBody, config);
    // let resp = await axios.post("https://onlinetools.ups.com/ship/v2205/rating/Rate", reqBody, config);
    let totalCharges = resp.data.RateResponse.RatedShipment.TotalCharges;
    let baseCharges = resp.data.RateResponse.RatedShipment.BaseServiceCharge;
    let itemizedCharges = resp.data.RateResponse.RatedShipment.ItemizedCharges;

    let items = []
    itemizedCharges.forEach((charge)=> {
        items.push({
            "code": charge.Code,
            "item": SURCHARGE_CODE.has(charge.Code) ? SURCHARGE_CODE.get(charge.Code) : charge.Code,
            "currency": charge.CurrencyCode,
            "amount": charge.MonetaryValue,
        })
    })

    return {
        "total": {
            "currency": totalCharges.CurrencyCode,
            "amount": totalCharges.MonetaryValue,
        },
        "base": {
            "currency": baseCharges.CurrencyCode,
            "amount": baseCharges.MonetaryValue,
        },
        "items": items
    }
}
