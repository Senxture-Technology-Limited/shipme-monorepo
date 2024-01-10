import base64 from 'base64-js';

export default {
  strToBase64: (str: string) => {
    const textEncoder = new TextEncoder();
    const composedTokenUint8Array = textEncoder.encode(str);
    return base64.fromByteArray(composedTokenUint8Array)
  }
}

