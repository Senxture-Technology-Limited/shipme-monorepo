import * as CSV from 'csv-string';

export const PSS_CSV_HEADERS = ['country_alpha_2', 'country_name', 'pss'];

// rows: [{ country_alpha_2, country_name, pss }]; a null pss becomes an empty cell
export function buildPssCsv(rows) {
  return CSV.stringify([
    PSS_CSV_HEADERS,
    ...rows.map((row) => [row.country_alpha_2, row.country_name || '', row.pss ?? '']),
  ]);
}

// Returns [{ country_alpha_2, pss, line }] with line numbers of the file (header is line 1).
// Value checks (countries, numbers, completeness) are done by the server preview.
export function parsePssCsv(text) {
  const table = CSV.parse(String(text || '').replace(/^\uFEFF/, ''));
  if (!table.length) throw new Error('The CSV is empty');

  const header = table[0].map((cell) => String(cell || '').trim().toLowerCase());
  const countryIndex = header.indexOf('country_alpha_2');
  const pssIndex = header.indexOf('pss');
  if (countryIndex < 0 || pssIndex < 0) {
    throw new Error(`The first line must be the header: ${PSS_CSV_HEADERS.join(',')}`);
  }

  const rows = [];
  table.slice(1).forEach((cells, i) => {
    if (cells.every((cell) => !String(cell || '').trim())) return;
    rows.push({
      country_alpha_2: String(cells[countryIndex] || '').trim(),
      pss: String(cells[pssIndex] || '').trim(),
      line: i + 2,
    });
  });
  if (!rows.length) throw new Error('The CSV has no country rows');
  return rows;
}

export function downloadCsv(content, fileName) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

export function pssCsvFileName({ vendor, service, delivery_type }, suffix) {
  return `pss_${vendor}_${service}_${delivery_type}_${suffix}.csv`;
}
