
export function cutString(str: string, length: number) {
  return str.length > length ? str.slice(0, length) : str
}

export function splitStringByLength(str: string, length: number) {
  let result = []
  while (str.length > length) {
    result.push(str.slice(0, length))
    str = str.slice(length)
  }
  if (str.length > 0) result.push(str)
  return result
}

export function splitStringAtSpace(str: string, length: number) {
  const words = str.split(' ');
  const result = [];
  let currentLine = '';

  words.forEach(word => {
    if ((currentLine + word).length <= length) {
      currentLine += (currentLine ? ' ' : '') + word;
    } else {
      if (currentLine) result.push(currentLine);
      currentLine = word;
    }
  });

  if (currentLine) result.push(currentLine);
  return result;
}

export async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
