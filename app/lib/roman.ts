// Roman-script guard: CuteBot chat is shown ONLY in Roman Hinglish/Urdu
// (Latin script) or proper English. If the model or speech recognition
// produces Devanagari (Hindi) or Arabic/Urdu script, transliterate it to
// Roman here so the user never sees those scripts (unless explicitly asked).

const COMMON: Record<string, string> = {
  "अस्सलाम": "Assalam", "अस्सलामु": "Assalamu", "वालेकुम": "walaikum", "वालेकोम": "walaikum",
  "मुदस्सिर": "Mudasir", "मुदास्सिर": "Mudasir", "मुदसिर": "Mudasir", "साहब": "sahab",
  "मैं": "Main", "हूँ": "hoon", "हूं": "hoon", "है": "hai", "हैं": "hain", "नहीं": "nahi",
  "आप": "aap", "कैसे": "kaise", "कैसी": "kaisi", "क्या": "kya", "क्यों": "kyun",
  "मेरी": "meri", "मेरा": "mera", "मुझे": "mujhe", "तबियत": "tabiyat", "तबीयत": "tabiyat",
  "थोड़ा": "thoda", "थोड़ी": "thodi", "ठीक": "theek", "पेट": "pet", "में": "mein",
  "हाजमा": "hazma", "खराब": "kharab", "अरे": "Are", "तो": "toh", "हल्का": "halka",
  "खाना": "khana", "खाइएगा": "khaiyega", "खाइयेगा": "khaiyega", "और": "aur",
  "पानी": "paani", "खूब": "khoob", "पीजिएगा": "pijiyega", "पीजियेगा": "pijiyega", "किया": "kiya",
  "डॉक्टर": "doctor", "को": "ko", "दिखाया": "dikhaya", "या": "ya", "भी": "bhi",
  "दिखाई": "dikhai", "बिना": "bina", "दिखाए": "dikhaye", "लापरवाही": "laparwahi",
  "मत": "mat", "कीजिए": "kijiye", "कीजिये": "kijiye", "ज़्यादा": "zyada", "ज्यादा": "zyada",
  "बिगड़": "bigad", "सकती": "sakti", "सकता": "sakta", "किसी": "kisi", "अच्छे": "achhe",
  "के": "ke", "पास": "paas", "जाकर": "jakar", "दवा": "dawa", "ले": "le", "लीजिए": "lijiye",
  "लीजिये": "lijiye", "बिल्कुल": "bilkul", "शुक्रिया": "shukriya", "धन्यवाद": "dhanyavaad",
  "ज़ैद": "Zaid", "जैद": "Zaid", "बनाया": "banaya", "इज़्ज़त": "izzat", "इज्जत": "izzat",
  "बात": "baat", "करना": "karna", "जानता": "janta", "जी": "ji", "हाँ": "haan", "हां": "haan",
  "उन्हीं": "Unhi", "उनहीं": "Unhi", "ने": "ne", "ही": "hi", "इसलिए": "isliye",
  "सब": "sab", "से": "se", "दोस्त": "dost", "भाई": "bhai", "आज": "aaj", "कल": "kal",
  "अब": "ab", "फिर": "phir", "बताओ": "batao", "बता": "bata", "समझ": "samajh",
  "गया": "gaya", "गयी": "gayee", "गई": "gayee", "रहा": "raha", "रही": "rahi", "रहे": "rahe",
  "होगा": "hoga", "होगी": "hogi", "चाहिए": "chahiye", "करो": "karo", "कर": "kar",
  "देखो": "dekho", "सुनो": "suno", "बोलो": "bolo", "चलो": "chalo", "अच्छा": "achha",
  "अच्छी": "achhi", "बहुत": "bahut", "कुछ": "kuchh", "कौन": "kaun", "कहाँ": "kahan",
  "कब": "kab", "कितना": "kitna", "ये": "ye", "यह": "yeh", "वो": "wo", "वह": "woh",
  "इस": "is", "उस": "us", "एक": "ek", "दो": "do", "तीन": "teen", "चार": "chaar",
  "घर": "ghar", "काम": "kaam", "दिन": "din", "रात": "raat", "सुबह": "subah",
  "शाम": "shaam", "पीना": "peena", "सोना": "sona",
};

const VOWEL: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e",
};
const MATRA: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};
const CONS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng", "च": "ch", "छ": "chh",
  "ज": "j", "झ": "jh", "ञ": "ny", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh",
  "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n", "प": "p",
  "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l",
  "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h", "क़": "q", "ख़": "kh",
  "ग़": "gh", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f", "य़": "y",
};
const DIGITS: Record<string, string> = { "०":"0","१":"1","२":"2","३":"3","४":"4","५":"5","६":"6","७":"7","८":"8","९":"9" };

function devWord(word: string): string {
  if (COMMON[word]) return COMMON[word];
  const chars = [...word];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const pair = c + (chars[i + 1] ?? "");
    if (CONS[pair]) { // nukta consonant
      const next = chars[i + 2] ?? "";
      if (MATRA[next]) { out += CONS[pair] + MATRA[next]; i += 2; }
      else if (next === "्") { out += CONS[pair]; i += 2; }
      else { out += CONS[pair] + "a"; i += 1; }
      continue;
    }
    if (CONS[c]) {
      const next = chars[i + 1] ?? "";
      if (MATRA[next]) { out += CONS[c] + MATRA[next]; i += 1; }
      else if (next === "्") { out += CONS[c]; i += 1; }
      else if (i === chars.length - 1 && out.length > 0) out += CONS[c]; // final schwa drop
      else out += CONS[c] + "a";
    } else if (VOWEL[c]) out += VOWEL[c];
    else if (MATRA[c]) out += MATRA[c];
    else if (c === "ं" || c === "ँ") out += "n";
    else if (c === "ः") out += "h";
    else if (c === "़" || c === "्") { /* handled */ }
    else if (DIGITS[c]) out += DIGITS[c];
    else if (c === "।") out += ".";
    else out += c;
  }
  return out;
}

// Basic Urdu/Arabic-script -> Roman phonetic map (display guard only).
const ARABIC: Record<string, string> = {
  "ا":"a","آ":"aa","ب":"b","پ":"p","ت":"t","ٹ":"t","ث":"s","ج":"j","چ":"ch","ح":"h",
  "خ":"kh","د":"d","ڈ":"d","ذ":"z","ر":"r","ڑ":"d","ز":"z","ژ":"zh","س":"s","ش":"sh",
  "ص":"s","ض":"z","ط":"t","ظ":"z","ع":"a","غ":"gh","ف":"f","ق":"q","ک":"k","ك":"k",
  "گ":"g","ل":"l","م":"m","ن":"n","ں":"n","و":"o","ہ":"h","ھ":"h","ة":"a","ی":"i",
  "ي":"i","ے":"e","ئ":"i","ء":"","ؤ":"o","َ":"a","ِ":"i","ُ":"u","ّ":"","ْ":"",
  "۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9",
  "۔":".","،":",","؟":"?",
};

export function toRoman(text: string): string {
  if (!text) return text;
  // Preserve fenced code blocks exactly (indentation/spacing matter there).
  if (text.includes("```")) {
    return text.split(/(```[\s\S]*?(?:```|$))/g)
      .map(part => part.startsWith("```") ? part : toRoman(part)).join("");
  }
  let s = text;
  if (/[\u0900-\u097F]/.test(s)) {
    s = s.replace(/[\u0900-\u097F]+/g, (w) => devWord(w));
  }
  if (/[\u0600-\u06FF]/.test(s)) {
    s = s.replace(/[\u0600-\u06FF]+/g, (w) => [...w].map((c) => ARABIC[c] ?? "").join(""));
  }
  return s.replace(/[ \t]{2,}/g, " ").replace(/ ([,.!?;:])/g, "$1");
}

export function hasNonRomanScript(text: string): boolean {
  return /[\u0900-\u097F\u0600-\u06FF]/.test(text);
}
