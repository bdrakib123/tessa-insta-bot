// ==================== ADULT FILTER ====================

const blockedWords = [
  // English — Core NSFW
  'fuck',
  'fucking',
  'motherfucker',
  'sex',
  'porn',
  'porno',
  'pornography',
  'xxx',
  'nsfw',
  'nude',
  'nudes',
  'naked',
  'nudity',
  'sexual',
  'sexually',
  'sexy',
  'erotic',
  'erotica',
  'hentai',
  'explicit',
  'uncensored',
  'sexcam',
  'camgirl',
  'camshow',
  'webcam',
  'adultcontent',
  'adultvideo',
  'xxxvideo',
  'pornvideo',
  'sexvideo',
  'sexualcontent',
  'adultchat',
  'sexchat',
  'nudesending',

  // Body / sexual
  'breast',
  'breasts',
  'boob',
  'boobs',
  'nipple',
  'nipples',
  'penis',
  'vagina',
  'genitals',
  'erection',

  // Adult content
  'pornhub',
  'onlyfans',

  // Nudity
  'topless',
  'bottomless',
  'undressed',
  'stripper',
  'nudist',

  // Fetish-related
  'fetish',
  'kink',
  'bdsm',
  'bondage',
  'dominatrix',

  // Explicit labels
  'hardcore',
  'softcore',
  'adultonly',
  '18+',

  // Bangla
  'চুদি',
  'চোদা',
  'সেক্স',
  'যৌন',
  'নগ্ন',
  'অশ্লীল',

  // Arabic
  'جنس',
  'عاري',
  'عارية',
  'إباحي',
  'عري',

  // Korean
  '섹스',
  '누드',
  '알몸',
  '성인',
  '음란',

  // Chinese
  '裸体',
  '色情',
  '性爱',
  '成人',
  '裸露',

  // Japanese
  'セックス',
  'ヌード',
  '成人',
  'アダルト',

  // Hindi
  'सेक्स',
  'नग्न',
  'अश्लील',
  'कामुक',

  // Urdu
  'سیکس',
  'ننگا',
  'فحش',
  'جنسی',

  // Persian
  'سکس',
  'برهنه',
  'پورنو',
  'جنسی',

  // Spanish
  'sexo',
  'desnudo',
  'desnuda',
  'pornografía',
  'erótico',

  // French
  'sexe',
  'nue',
  'pornographie',
  'érotique',

  // German
  'sex',
  'nackt',
  'nacktheit',
  'pornografie',
  'erotisch',

  // Russian
  'секс',
  'голый',
  'голая',
  'порно',
  'эротика',

  // Turkish
  'seks',
  'çıplak',
  'porno',
  'erotik',

  // Portuguese
  'sexo',
  'nua',
  'pornografia',
  'erótico',

  // Indonesian
  'seks',
  'telanjang',
  'porno',
  'dewasa',

  // Thai
  'เซ็กซ์',
  'เปลือย',
  'โป๊',
  'ผู้ใหญ่',

  // Vietnamese
  'tình dục',
  'khỏa thân',
  'khiêu dâm',

  // Greek
  'σεξ',
  'γυμνός',
  'γυμνή',
  'πορνό',

  // Dutch
  'seks',
  'naakt',
  'porno',

  // Swedish
  'sex',
  'naken',
  'porr',

  // Norwegian
  'sex',
  'naken',
  'porno',

  // Danish
  'sex',
  'nøgen',
  'porno',

  // Finnish
  'seksi',
  'alaston',
  'porno',

  // Polish
  'seks',
  'nagi',
  'porno',

  // Czech
  'sex',
  'nahý',
  'porno',

  // Hungarian
  'szex',
  'meztelen',
  'pornó',

  // Romanian
  'sex',
  'nud',
  'pornografie',

  // Ukrainian
  'секс',
  'оголений',
  'порно',

  // Hebrew
  'סקס',
  'עירום',
  'פורנו',

  // Marathi
  'सेक्स',
  'नग्न',
  'अश्लील',

  // Gujarati
  'સેક્સ',
  'નગ્ન',
  'પોર્ન',

  // Kannada
  'ಸೆಕ್ಸ್',
  'ನಗ್ನ',
  'ಅಶ್ಲೀಲ',

  // Punjabi
  'ਸੈਕਸ',
  'ਨੰਗਾ',
  'ਅਸ਼ਲੀਲ',

  // Nepali
  'सेक्स',
  'नग्न',
  'अश्लील',

  // Sinhala
  'ලිංගික',
  'නිරුවත්',
  'අසභ්‍ය',

  // Tamil
  'செக்ஸ்',
  'நிர்வாணம்',

  // Telugu
  'సెక్స్',
  'నగ్నం',

  // Malayalam
  'സെക്സ്',
  'നഗ്നം',

  // Other existing blocked words
  'moron',
  'haramjada',
];

function normalizeText(text = "") {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\s\-_.:,;'"`~!@#$%^&*()+=[\]{}|\\/<>?]+/g, "");
}

function isAdultText(text = "") {
  const normalizedText = normalizeText(text);

  if (!normalizedText) return false;

  return blockedWords.some(word => {
    const normalizedWord = normalizeText(word);

    return (
      normalizedWord.length > 0 &&
      normalizedText.includes(normalizedWord)
    );
  });
}

module.exports = isAdultText;
