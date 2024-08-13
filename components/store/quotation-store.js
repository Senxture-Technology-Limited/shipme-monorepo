export default {
  set,
  get,
}

function set({ form, quotation, key }) {
  localStorage.setItem("quotation_key", key);
  localStorage.setItem("quotation_form", JSON.stringify(form));
  localStorage.setItem("quotation_values", JSON.stringify(quotation));
}

function get({ key }) {
  if (key != localStorage.getItem("quotation_key")) {
    return null;
  }

  return { 
    form: JSON.parse(localStorage.getItem("quotation_form")),
    quotation: JSON.parse(localStorage.getItem("quotation_values")),
  };
}