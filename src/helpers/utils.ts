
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

export async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
