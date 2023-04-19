
export default {
  csvToJSON,
};

function csvToJSON(csv) {
  var lines = csv.split("\n");
  var result = [];
  var headers;
  headers = lines[0].split(",");
  console.log(headers)

  for (var i = 1; i < lines.length; i++) {
    var obj = {};

    if (lines[i] == undefined || lines[i].trim() == "") {
      continue;
    }

    var words = lines[i].split(",");
    if (words.length != headers.length) {
      alert("Invalid CSV file")
      console.log(words.length, headers.length)
      throw new Error("Invalid CSV file");
    }
    for (var j = 0; j < words.length; j++) {
      obj[headers[j].trim()] = words[j];
    }

    result.push(obj);
  }
  
  return result;
}