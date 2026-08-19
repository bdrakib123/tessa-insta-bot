// ==================== ADULT FILTER ====================

const blockedWords = [
  'fuck',
  'fucking',
  'shit',
  'bitch',
  'bastard',
  'asshole',
  'idiot',
  'stupid',
  'dumbass',
  'motherfucker',
  'jerk',
  'loser',
  'moron',
  'fool',
  'scumbag',
  'prick',
  'damn',
  'crap',
  'bullshit',
  'sonofabitch',
  'gandu',
  'bal',
  'baler',
  'harami',
  'haramjada',
  'beyadob',
  'bodmaish',
  'shoytan',
  'gadha',
  'goru',
  'chagol',
  'shuar',
  'kutta',
  'janowar',
  'faltu',
  'luchcha',
  'batpar',
  'dhapbaz',
  'chitar',
  'beiman',
  'হারামি',
  'হারামজাদা',
  'বেয়াদব',
  'বদমাইশ',
  'শয়তান',
  'গাধা',
  'গরু',
  'ছাগল',
  'শুয়োর',
  'কুত্তা',
  'জানোয়ার',
  'ফালতু',
  'লুচ্চা',
  'বাটপার',
  'ধাপ্পাবাজ',
  'বেইমান',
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
  'lewd',
  'adult',
  '18plus',
  'explicit',
  'uncensored',
  'sexcam',
  'camgirl',
  'camshow',
  'webcam',
  'fetish',
  'orgasm',
  'masturbation',
  'masturbate',
  'genitals',
  'intimate',
  'intimacy',
  'adultcontent',
  'adultvideo',
  'xxxvideo',
  'pornvideo',
  'sexvideo',
  'sexualcontent',
  'adultchat',
  'sexchat',
  'nudesending',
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
