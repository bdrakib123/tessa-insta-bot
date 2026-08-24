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
  'uncensored',
  'sexcam',
  'camgirl',
  'camshow',
  'adultcontent',
  'adultvideo',
  'xxxvideo',
  'pornvideo',
  'sexvideo',
  'sexualcontent',
  'adultchat',
  'sexchat',
  'nudesending',
  'chudi',
  'vhoda',
  'khankirpola',,
  'khankimagi',
  'chudmu',
  'cudmu',
  'cudi',
  'madarchud',
  'motherfucker',
  'fucker',


  // Body / sexual
  'boobs',
  'nipple',
  'nipples',
  'penis',

  // Adult content
  'pornhub',

  // Explicit labels
  'hardcore',
  'softcore',
  'adultonly',

  // Bangla
  'চুদি',
  'চোদা',
  'সেক্স',
  'যৌন',
  'নগ্ন',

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
  'desnudo',
  'desnuda',
  'pornografía',
  'erótico',

  // French
  'sexe',
  'pornographie',
  'érotique',

  // Russian
  'секс',
  'голый',
  'голая',
  'порно',
  // Indonesian
  'telanjang',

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



  // Ukrainian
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
];

function normalizeText(text = "") {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, " ");
}

function getDetectedWords(text = "") {
  const normalizedText = normalizeText(text);

  if (!normalizedText.trim())
    return [];

  return blockedWords.filter(word => {
    const normalizedWord = normalizeText(word).trim();

    if (!normalizedWord)
      return false;

    const escapedWord = normalizedWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    return new RegExp(
      `(^|[^\\p{L}\\p{N}])${escapedWord}([^\\p{L}\\p{N}]|$)`,
      "iu"
    ).test(normalizedText);
  });
}

function isAdultText(text = "") {
  return getDetectedWords(text).length > 0;
}

isAdultText.getDetectedWords = getDetectedWords;

module.exports = isAdultText;
