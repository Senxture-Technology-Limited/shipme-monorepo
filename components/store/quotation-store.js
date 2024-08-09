export default {
  set,
  get,
}

function set({ quotation, key }) {
  localStorage.setItem("quotation_key", key);
  localStorage.setItem("quotation", JSON.stringify(quotation));
}

function get({ key }) {
  if (key != localStorage.getItem("quotation_key")) {
    return null;
  }

  return JSON.parse(localStorage.getItem("quotation"));
}