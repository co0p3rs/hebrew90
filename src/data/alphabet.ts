import { deepLoc } from '@/i18n';

export interface HebrewLetter {
  id: string;
  letter: string;
  /** Russian name of the letter. */
  name: string;
  /** Hebrew name of the letter. */
  nameHebrew: string;
  /** Main sound(s) in Russian letters. */
  sounds: string[];
  pronunciation: string;
  example: { hebrew: string; transcription: string; translation: string };
  finalForm?: string;
  /** For final forms: the regular letter. */
  baseLetter?: string;
  isFinal: boolean;
  /** English overrides (name, sounds, pronunciation, example transcription/translation). */
  en?: {
    name?: string;
    sounds?: string[];
    pronunciation?: string;
    example?: { hebrew: string; transcription: string; translation: string };
  };
}

const RAW_LETTERS: HebrewLetter[] = [
  {
    id: 'alef',
    letter: 'א',
    name: 'алеф',
    nameHebrew: 'אָלֶף',
    sounds: ['—', 'а', 'э', 'о', 'и', 'у'],
    pronunciation: 'Сама по себе звука не имеет: служит опорой для гласной (а, э, о, и, у).',
    example: { hebrew: 'אבא', transcription: 'А́ба', translation: 'папа' },
    isFinal: false,
  },
  {
    id: 'bet',
    letter: 'ב',
    name: 'бет / вет',
    nameHebrew: 'בֵּית',
    sounds: ['б', 'в'],
    pronunciation: '«Б» (בּ, с точкой) или «В» (ב, без точки). В начале слова обычно «б».',
    example: { hebrew: 'בית', transcription: 'Ба́йт', translation: 'дом' },
    isFinal: false,
  },
  {
    id: 'gimel',
    letter: 'ג',
    name: 'гимел',
    nameHebrew: 'גִּימֶל',
    sounds: ['г', 'дж (ג׳)'],
    pronunciation: 'Твёрдое «г», как в слове «гора». С апострофом ג׳ — «дж» в заимствованиях.',
    example: { hebrew: 'גם', transcription: 'Гам', translation: 'тоже' },
    isFinal: false,
  },
  {
    id: 'dalet',
    letter: 'ד',
    name: 'далет',
    nameHebrew: 'דָּלֶת',
    sounds: ['д'],
    pronunciation: '«Д».',
    example: { hebrew: 'דג', transcription: 'Даг', translation: 'рыба' },
    isFinal: false,
  },
  {
    id: 'he',
    letter: 'ה',
    name: 'hэй',
    nameHebrew: 'הֵא',
    sounds: ['h', '— (в конце слова)'],
    pronunciation:
      'Лёгкий выдох «h», как украинское «г». В разговорной речи часто почти не слышен. В конце слова обычно не читается и указывает на гласную «а» или «э».',
    example: { hebrew: 'הוא', transcription: 'Ху', translation: 'он' },
    isFinal: false,
  },
  {
    id: 'vav',
    letter: 'ו',
    name: 'вав',
    nameHebrew: 'וָו',
    sounds: ['в', 'о', 'у'],
    pronunciation: 'Согласный «в» или гласные «о» (וֹ) и «у» (וּ).',
    example: { hebrew: 'ורד', transcription: 'Вэ́ред', translation: 'роза' },
    isFinal: false,
  },
  {
    id: 'zayin',
    letter: 'ז',
    name: 'заин',
    nameHebrew: 'זַיִן',
    sounds: ['з', 'ж (ז׳)'],
    pronunciation: '«З». С апострофом ז׳ — «ж» в заимствованиях.',
    example: { hebrew: 'זמן', transcription: 'Зман', translation: 'время' },
    isFinal: false,
  },
  {
    id: 'het',
    letter: 'ח',
    name: 'хет',
    nameHebrew: 'חֵית',
    sounds: ['х'],
    pronunciation: '«Х», в современном произношении как русское «х».',
    example: { hebrew: 'חלב', transcription: 'Хала́в', translation: 'молоко' },
    isFinal: false,
  },
  {
    id: 'tet',
    letter: 'ט',
    name: 'тет',
    nameHebrew: 'טֵית',
    sounds: ['т'],
    pronunciation: '«Т» (как ת — в современном иврите они звучат одинаково).',
    example: { hebrew: 'טוב', transcription: 'Тов', translation: 'хороший' },
    isFinal: false,
  },
  {
    id: 'yod',
    letter: 'י',
    name: 'юд',
    nameHebrew: 'יוֹד',
    sounds: ['й', 'и'],
    pronunciation: 'Согласный «й» или гласный «и». Самая маленькая буква алфавита.',
    example: { hebrew: 'ים', transcription: 'Ям', translation: 'море' },
    isFinal: false,
  },
  {
    id: 'kaf',
    letter: 'כ',
    name: 'каф / хаф',
    nameHebrew: 'כַּף',
    sounds: ['к', 'х'],
    pronunciation: '«К» (כּ, с точкой) или «Х» (כ, без точки).',
    example: { hebrew: 'כלב', transcription: 'Ке́лев', translation: 'собака' },
    finalForm: 'ך',
    isFinal: false,
  },
  {
    id: 'lamed',
    letter: 'ל',
    name: 'ламед',
    nameHebrew: 'לָמֶד',
    sounds: ['л'],
    pronunciation: 'Мягкое «л», как в слове «лето». Единственная буква, поднимающаяся над строкой.',
    example: { hebrew: 'לחם', transcription: 'Ле́хем', translation: 'хлеб' },
    isFinal: false,
  },
  {
    id: 'mem',
    letter: 'מ',
    name: 'мем',
    nameHebrew: 'מֵם',
    sounds: ['м'],
    pronunciation: '«М».',
    example: { hebrew: 'מים', transcription: 'Ма́им', translation: 'вода' },
    finalForm: 'ם',
    isFinal: false,
  },
  {
    id: 'nun',
    letter: 'נ',
    name: 'нун',
    nameHebrew: 'נוּן',
    sounds: ['н'],
    pronunciation: '«Н».',
    example: { hebrew: 'נר', transcription: 'Нэр', translation: 'свеча' },
    finalForm: 'ן',
    isFinal: false,
  },
  {
    id: 'samekh',
    letter: 'ס',
    name: 'самех',
    nameHebrew: 'סָמֶךְ',
    sounds: ['с'],
    pronunciation: '«С».',
    example: { hebrew: 'ספר', transcription: 'Сэ́фер', translation: 'книга' },
    isFinal: false,
  },
  {
    id: 'ayin',
    letter: 'ע',
    name: 'аин',
    nameHebrew: 'עַיִן',
    sounds: ['—', 'а', 'э', 'о', 'и', 'у'],
    pronunciation:
      'В современном произношении большинства израильтян звука не имеет, как א. Носитель гласной.',
    example: { hebrew: 'עין', transcription: 'А́ин', translation: 'глаз' },
    isFinal: false,
  },
  {
    id: 'pe',
    letter: 'פ',
    name: 'пэй / фэй',
    nameHebrew: 'פֵּא',
    sounds: ['п', 'ф'],
    pronunciation: '«П» (פּ, с точкой) или «Ф» (פ, без точки).',
    example: { hebrew: 'פה', transcription: 'Пэ', translation: 'рот' },
    finalForm: 'ף',
    isFinal: false,
  },
  {
    id: 'tsadi',
    letter: 'צ',
    name: 'цади',
    nameHebrew: 'צָדִי',
    sounds: ['ц', 'ч (צ׳)'],
    pronunciation: '«Ц». С апострофом צ׳ — «ч» в заимствованиях.',
    example: { hebrew: 'ציפור', transcription: 'Ципо́р', translation: 'птица' },
    finalForm: 'ץ',
    isFinal: false,
  },
  {
    id: 'qof',
    letter: 'ק',
    name: 'куф',
    nameHebrew: 'קוֹף',
    sounds: ['к'],
    pronunciation: '«К» (как כּ — в современном иврите звучат одинаково).',
    example: { hebrew: 'קפה', transcription: 'Кафэ́', translation: 'кофе' },
    isFinal: false,
  },
  {
    id: 'resh',
    letter: 'ר',
    name: 'рейш',
    nameHebrew: 'רֵישׁ',
    sounds: ['р'],
    pronunciation: 'Картавое (грассирующее) «р», произносится задней частью языка.',
    example: { hebrew: 'ראש', transcription: 'Рош', translation: 'голова' },
    isFinal: false,
  },
  {
    id: 'shin',
    letter: 'ש',
    name: 'шин / син',
    nameHebrew: 'שִׁין',
    sounds: ['ш', 'с'],
    pronunciation: '«Ш» (שׁ — точка справа) или «С» (שׂ — точка слева).',
    example: { hebrew: 'שלום', transcription: 'Шало́м', translation: 'привет, мир' },
    isFinal: false,
  },
  {
    id: 'tav',
    letter: 'ת',
    name: 'тав',
    nameHebrew: 'תָּו',
    sounds: ['т'],
    pronunciation: '«Т».',
    example: { hebrew: 'תודה', transcription: 'Тода́', translation: 'спасибо' },
    isFinal: false,
  },
  {
    id: 'kaf-sofit',
    letter: 'ך',
    name: 'хаф софит',
    nameHebrew: 'כַּף סוֹפִית',
    sounds: ['х', 'к (редко)'],
    pronunciation:
      'Конечная форма כ — пишется только в конце слова. Опускается ниже строки. Обычно читается «х».',
    example: { hebrew: 'מלך', transcription: 'Мэ́лех', translation: 'король' },
    baseLetter: 'כ',
    isFinal: true,
  },
  {
    id: 'mem-sofit',
    letter: 'ם',
    name: 'мем софит',
    nameHebrew: 'מֵם סוֹפִית',
    sounds: ['м'],
    pronunciation: 'Конечная форма מ — закрытый квадрат, пишется только в конце слова.',
    example: { hebrew: 'מים', transcription: 'Ма́им', translation: 'вода' },
    baseLetter: 'מ',
    isFinal: true,
  },
  {
    id: 'nun-sofit',
    letter: 'ן',
    name: 'нун софит',
    nameHebrew: 'נוּן סוֹפִית',
    sounds: ['н'],
    pronunciation: 'Конечная форма נ — длинная палочка ниже строки, только в конце слова.',
    example: { hebrew: 'בן', transcription: 'Бэн', translation: 'сын' },
    baseLetter: 'נ',
    isFinal: true,
  },
  {
    id: 'pe-sofit',
    letter: 'ף',
    name: 'фэй софит',
    nameHebrew: 'פֵּא סוֹפִית',
    sounds: ['ф'],
    pronunciation: 'Конечная форма פ — опускается ниже строки, читается «ф».',
    example: { hebrew: 'כסף', transcription: 'Ке́сеф', translation: 'деньги' },
    baseLetter: 'פ',
    isFinal: true,
  },
  {
    id: 'tsadi-sofit',
    letter: 'ץ',
    name: 'цади софит',
    nameHebrew: 'צָדִי סוֹפִית',
    sounds: ['ц'],
    pronunciation: 'Конечная форма צ — опускается ниже строки.',
    example: { hebrew: 'עץ', transcription: 'Эц', translation: 'дерево' },
    baseLetter: 'צ',
    isFinal: true,
  },
];

const LETTERS_EN: Record<
  string,
  [
    name: string,
    sounds: string[],
    pronunciation: string,
    exampleTranscription: string,
    exampleTranslation: string,
  ]
> = {
  alef: [
    'alef',
    ['—', 'a', 'e', 'o', 'i', 'u'],
    'Has no sound of its own: it carries a vowel (a, e, o, i, u).',
    'Ába',
    'dad',
  ],
  bet: [
    'bet / vet',
    ['b', 'v'],
    '“B” (בּ, with a dot) or “V” (ב, without a dot). At the start of a word it is usually “b”.',
    'Báyit',
    'house',
  ],
  gimel: [
    'gimel',
    ['g', 'j (ג׳)'],
    'A hard “g” as in “go”. With an apostrophe, ג׳ is “j” as in “jam” (in loanwords).',
    'Gam',
    'also',
  ],
  dalet: ['dalet', ['d'], '“D”.', 'Dag', 'fish'],
  he: [
    'he',
    ['h', '— (at the end of a word)'],
    'A light “h”, often barely heard in everyday speech. At the end of a word it is usually silent and marks an “a” or “e” vowel.',
    'Hu',
    'he',
  ],
  vav: ['vav', ['v', 'o', 'u'], 'The consonant “v” or the vowels “o” (וֹ) and “u” (וּ).', 'Véred', 'rose'],
  zayin: [
    'zayin',
    ['z', 'zh (ז׳)'],
    '“Z”. With an apostrophe, ז׳ is “zh” as in “measure” (in loanwords).',
    'Zman',
    'time',
  ],
  het: ['het', ['kh'], 'A throaty “kh”, like “ch” in Scottish “loch”.', 'Khaláv', 'milk'],
  tet: ['tet', ['t'], '“T” (sounds the same as ת in modern Hebrew).', 'Tov', 'good'],
  yod: [
    'yod',
    ['y', 'i'],
    'The consonant “y” or the vowel “i”. The smallest letter of the alphabet.',
    'Yam',
    'sea',
  ],
  kaf: ['kaf / khaf', ['k', 'kh'], '“K” (כּ, with a dot) or “kh” (כ, without a dot).', 'Kélev', 'dog'],
  lamed: ['lamed', ['l'], '“L”. The only letter that rises above the line.', 'Lékhem', 'bread'],
  mem: ['mem', ['m'], '“M”.', 'Máyim', 'water'],
  nun: ['nun', ['n'], '“N”.', 'Ner', 'candle'],
  samekh: ['samekh', ['s'], '“S”.', 'Séfer', 'book'],
  ayin: [
    'ayin',
    ['—', 'a', 'e', 'o', 'i', 'u'],
    'For most Israelis it has no sound, like א. It carries a vowel.',
    'Áyin',
    'eye',
  ],
  pe: ['pe / fe', ['p', 'f'], '“P” (פּ, with a dot) or “F” (פ, without a dot).', 'Pe', 'mouth'],
  tsadi: [
    'tsadi',
    ['ts', 'ch (צ׳)'],
    '“Ts” as in “cats”. With an apostrophe, צ׳ is “ch” as in “chair” (in loanwords).',
    'Tsipór',
    'bird',
  ],
  qof: ['qof', ['k'], '“K” (sounds the same as כּ in modern Hebrew).', 'Kafé', 'coffee'],
  resh: [
    'resh',
    ['r'],
    'A guttural “r”, pronounced at the back of the throat (like French “r”).',
    'Rosh',
    'head',
  ],
  shin: [
    'shin / sin',
    ['sh', 's'],
    '“Sh” (שׁ — dot on the right) or “s” (שׂ — dot on the left).',
    'Shalóm',
    'hello, peace',
  ],
  tav: ['tav', ['t'], '“T”.', 'Todá', 'thank you'],
  'kaf-sofit': [
    'final khaf',
    ['kh', 'k (rare)'],
    'The final form of כ — used only at the end of a word and goes below the line. Usually read “kh”.',
    'Mélekh',
    'king',
  ],
  'mem-sofit': [
    'final mem',
    ['m'],
    'The final form of מ — a closed square, used only at the end of a word.',
    'Máyim',
    'water',
  ],
  'nun-sofit': [
    'final nun',
    ['n'],
    'The final form of נ — a long stroke below the line, only at the end of a word.',
    'Ben',
    'son',
  ],
  'pe-sofit': [
    'final fe',
    ['f'],
    'The final form of פ — goes below the line and is read “f”.',
    'Késef',
    'money',
  ],
  'tsadi-sofit': ['final tsadi', ['ts'], 'The final form of צ — goes below the line.', 'Ets', 'tree'],
};

/** All letters, with English overrides attached. */
export const LETTERS: HebrewLetter[] = RAW_LETTERS.map((l) => {
  const e = LETTERS_EN[l.id];
  return e
    ? {
        ...l,
        en: {
          name: e[0],
          sounds: e[1],
          pronunciation: e[2],
          example: { ...l.example, transcription: e[3], translation: e[4] },
        },
      }
    : l;
});

export const REGULAR_LETTERS = LETTERS.filter((l) => !l.isFinal);
export const FINAL_FORMS = LETTERS.filter((l) => l.isFinal);

/** Letters with names/explanations in the active language. */
export function getLetters(): HebrewLetter[] {
  return deepLoc(LETTERS);
}
