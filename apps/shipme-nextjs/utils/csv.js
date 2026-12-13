import { message } from 'antd';
import * as CSV from 'csv-string';

export default {
  csvToJSON,
};

// headers: [header] => column index
// result: [{}]
function csvToJSON({ csv, headers }) {
  var table = CSV.parse(csv);
  var result = [];
  var start = headers ? 0 : 1;
  headers = headers || parseCsvHeaderRowToHeader(table[0]);

  for (var i = start; i < table.length; i++) {
    const row = table[i];
    var obj = {};

    if (row.length < headers.length) {
      message.error('Invalid CSV');
      throw new Error('Invalid CSV');
    }

    Object.entries(headers).forEach(([header, j]) => {
      obj[header.trim()] = row[j];
    })

    result.push(obj);
  }

  return result;
}

function parseCsvHeaderRowToHeader(row) {
  let headers = {}
  row.forEach((item, i) => {
    headers[`${item}`] = i
  });

  return headers
}