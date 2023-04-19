import * as CSV from 'csv-string';

export default {
  csvToJSON,
};

function csvToJSON(csv) {
  var table = CSV.parse(csv);
  var result = [];
  var headers;
  headers = table[0];

  for (var i = 1; i < table.length; i++) {    
    const row = table[i];
    var obj = {};

    if (row.length !== headers.length) {
      alert('Invalid CSV');
      throw new Error('Invalid CSV');
    }

    for (var j = 0; j < row.length; j++) {
      obj[headers[j].trim()] = row[j];
    }
    
    result.push(obj);
  }

  return result;
}