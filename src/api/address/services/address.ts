/**
 * rating service
 */

import axios from 'axios';

export default () => ({
    validate: async (ctx) => {
        try {
            // TODO : consider different vendor
            // fetching data
            const credentialList = await strapi.entityService.findMany(
                "api::credential.credential",
                {
                    fields: ["id", "display_name", "vendor", "username", "password", "access_key", "account_no"],
                    filters: {
                      vendor: "ups"
                    },
                    limit: 1,
                },
            );
            
            return validateAddress(credentialList[0], ctx.request.body)
        } catch (err) {
            console.log("QuoteRate throws exception: ", err)
            return err;
        }
    },
});

const validateAddress = async(credential, data): Promise<Object> => {
    switch (credential.vendor) {
      case "ups":
        return upsValidateAddress(credential, data);
    }

    return {}; // TODO : TBC
}

const upsValidateAddress = async (credential, data): Promise<Object> => {
    let url = strapi.config.get('url.ups.base', '') + "/rest/AV";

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
      "AccessRequest": {
        "AccessLicenseNumber": credential.access_key,
        "UserId": credential.username,
        "Password": credential.password
      },
      "AddressValidationRequest": {
        "Request": {
          "RequestAction": "AV"
        },
        "Address": {
          "CountryCode": data.countryCode,
          "PostalCode": data.postalCode,
          "StateProvinceCode": data.stateProvinceCode,
          "City": data.city,
        }
      }
    }

    return axios.post(url, reqBody, config).then(resp => {   
      let respBody = resp.data.AddressValidationResponse;
      let respStatusCode = respBody.Response.ResponseStatusCode;
      if (respStatusCode != 1) {
        return {
          "error": respBody.Response.Error.ErrorDescription
        }
      }

      let respResult = respBody.AddressValidationResult;
      return {
        "result": (Array.isArray(respResult) ? respResult : [respResult]).map(r => {
          return {
            "stateProvinceCode": r.Address.StateProvinceCode,
            "city": r.Address.City,
          }
        })
      }
    })
}
