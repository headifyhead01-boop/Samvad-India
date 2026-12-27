// Samvad India's editorial preference: which stories are placed higher.
// This changes only the order. Headlines, sources and links stay as published,
// and stories that do not match are ranked as usual, never removed.
const BOOST = 7;  // how far a matching story moves up (each extra publisher is worth 3)
const LIMIT = 4;  // at most this many stories are moved up per day

const ABOUT = /कांग्रेस|राहुल गांधी|प्रियंका गांधी|खरगे|खड़गे|Rahul Gandhi|Congress/i;
// Congress or its leaders making their case, or good news for the party.
const VOICE = /आरोप|सवाल|बोले|बोली|बोलीं|कहा|मांग|दो टूक|मिले|मुलाकात|वादा|गारंटी|जीत|बढ़त|यात्रा|रैली|प्रदर्शन|उम्मीदवार|प्रत्याशी|घोषित|इस्तीफा दें|आवाज|समर्थन|निशाना/;
// Criticism of the party or rows about it: ranked as usual.
const AGAINST = /नसीहत|नाराज|दरार|तंज|घेरा|OPINION|(?<![\p{L}\p{M}])हार(?![\p{L}\p{M}])|सिमटी|आहत|मतभेद|चेताया|विवाद|लांछन|हिरासत|गिरफ्तार|आईना|जिद|BJP बोली|भाजपा बोली|BJP का आरोप|(?:BJP|भाजपा) की (?:बड़ी )?जीत|कांग्रेस पर|राहुल गांधी पर|राहुल पर|निधन|अनुपम खेर|गद्दार|ग़द्दार/iu;

const favoured = s => {
  const t = s.title.normalize('NFC');
  const has = re => new RegExp(re.source.normalize('NFC'), re.flags).test(t);
  return ['india', 'business'].includes(s.section) && has(ABOUT) && has(VOICE) && !has(AGAINST);
};

module.exports = { favoured, BOOST, LIMIT };
