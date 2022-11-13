/**
 * rating service
 */

import axios from 'axios';

export default () => ({
    quote: async (ctx) => {
        try {
            // fetching data
            const credentialList = await strapi.entityService.findMany(
                "api::credential.credential",
                {
                    fields: ["id", "display_name", "vendor", "username", "password", "access_key"],
                }   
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
                    "UserLevelDiscountIndicator": "TRUE"
                },
                "Shipper": {
                    "Name": "Billy Blanks",
                    "ShipperNumber": "",
                    "Address": {
                        "AddressLine": data.fromAddressLine,
                        "City": data.fromCity,
                        "StateProvinceCode": data.fromProvinceCode,
                        "PostalCode": data.fromPostalCode,
                        "CountryCode": data.fromCountryCode,
                    }
                },
                "ShipTo": {
                    "Name": "Sarita Lynn",
                    "Address": {
                        "AddressLine": data.toAddressLine,
                        "City": data.toCity,
                        "StateProvinceCode": data.toProvinceCode,
                        "PostalCode": data.toPostalCode,
                        "CountryCode": data.toCountryCode,
                    }
                },
                "ShipFrom": {
                    "Name": "Billy Blanks",
                    "Address": {
                        "AddressLine": data.fromAddressLine,
                        "City": data.fromCity,
                        "StateProvinceCode": data.fromProvinceCode,
                        "PostalCode": data.fromPostalCode,
                        "CountryCode": data.fromCountryCode,
                    }
                },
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
                            "Code": "IN"
                        },
                        "Length": `${data.length}`,
                        "Width": `${data.width}`,
                        "Height": `${data.height}`
                    },
                    "PackageWeight": {
                        "UnitOfMeasurement": {
                            "Code": "LBS"
                        },
                        "Weight": `${data.weight}`
                    }
                }
            }
        }
    }

    let resp = await axios.post("https://onlinetools.ups.com/ship/v2205/rating/Rate", reqBody, config);
    let totalCharges = resp.data.RateResponse.RatedShipment.TotalCharges;
    return {
        "currency": totalCharges.CurrencyCode,
        "amount": totalCharges.MonetaryValue,
    }
}
