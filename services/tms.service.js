import translation from './tms.json';

export const tmsService = {
    translate,
};

function translate(key, lang) {
  const content = translation[lang] || translation['en']
  return content[key]
}
