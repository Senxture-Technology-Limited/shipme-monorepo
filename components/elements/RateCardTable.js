import React from 'react';
import countries from "countries-list";

const RateCardTable = ({ rateCard }) => {
  return (
    <>
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              <th>Weight/Country</th>
              {
                rateCard.countryAlpha2List.map((countryAlpha2) => {
                  <th>{countryAlpha2} - {countries.countries[countryAlpha2]}</th>
                })
              }
            </tr>
          </thead>
          <tbody>
            {rateCard.rateList.map(({ weightFrom, weightTill, priceAmtList }) => (
              <>
                <tr>
                  <td>{weightFrom} - {weightTill}</td>
                  {
                    priceAmtList.map((priceAmt) => {
                      <td>{priceAmt}</td>
                    })
                  }
                </tr>
              </>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default RateCardTable;