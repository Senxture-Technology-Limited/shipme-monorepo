'use strict';

export default {
  downloadBase64,
}

function downloadBase64(base64, fileName) {
  const link = document.createElement('a');
  link.href = `data:image/png;base64,${base64}`;
  link.download = fileName;
  link.click();
}
