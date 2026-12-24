// English versions of the built-in dialogues (transcription, translation, feedback).
// Keys: dialogue id → node id → response id. Hebrew text is shared with the Russian version.

type R = [transcription: string, translation: string, feedback: string];
type N = { speaker: string; t: string; tr: string; r: Record<string, R> };
export interface DialogueEn {
  title: string;
  description: string;
  setting: string;
  nodes: Record<string, N>;
}

export const DIALOGUES_EN: Record<string, DialogueEn> = {
  'dlg-day': {
    title: 'How was your day',
    description: 'In the evening your friend Avi asks how your day went.',
    setting: 'Evening. Your friend Avi calls you.',
    nodes: {
      n1: {
        speaker: 'Avi',
        t: 'Hay! Eykh hayá hayóm?',
        tr: 'Hi! How was your day?',
        r: {
          r1: [
            "Hayá beséder, avál aní ayéf me'ód",
            "It was OK, but I'm very tired",
            'Excellent! היה means “was” — the past tense of “to be”.',
          ],
          r2: ['Hayá yom tov, todá!', 'It was a good day, thanks!', 'Great! יום טוב means “a good day”.'],
          r3: [
            'Aní hayóm',
            'I today',
            'The sentence is unfinished. Say how the day was: היה בסדר — “it was OK”.',
          ],
        },
      },
      n2: {
        speaker: 'Avi',
        t: 'Láma? Avádta harbé?',
        tr: 'Why? Did you work a lot?',
        r: {
          r1: [
            'Ken, avádti mehabóker. Aní tsaríkh lanúakh',
            'Yes, I worked since the morning. I need to rest',
            'Excellent! עבדתי — “I worked”, לנוח — “to rest”.',
          ],
          r2: ['Ken, avádti harbé', 'Yes, I worked a lot', 'Correct! הרבה means “a lot”.'],
          r3: [
            'Lo, aní ovédet',
            "No, I'm working (feminine)",
            'עובדת is the feminine form. Also, Avi is asking about the past: עבדתי — “I worked”.',
          ],
        },
      },
      n2b: {
        speaker: 'Avi',
        t: 'Yófi! Ma asíta?',
        tr: 'Nice! What did you do?',
        r: {
          r1: [
            'Avádti babáyit ve-akhár kakh shatíti kafé im khavér',
            'I worked from home and then had coffee with a friend',
            'Wonderful! אחר כך — “then”, עם חבר — “with a friend”.',
          ],
          r2: ['Avádti babáyit', 'I worked from home', 'Correct and to the point.'],
          r3: ["Aní ra'év", "I'm hungry", 'Avi asked what you did. Try: עבדתי בבית — “I worked from home”.'],
        },
      },
      n3: {
        speaker: 'Avi',
        t: 'Tov, tanúakh ktsat. Nedabér makhár!',
        tr: "OK, get some rest. We'll talk tomorrow!",
        r: {
          r1: [
            'Todá, bay! Nedabér makhár',
            "Thanks, bye! We'll talk tomorrow",
            'A great way to end the conversation!',
          ],
          r2: ['Láyla tov!', 'Good night!', 'Good! לילה טוב means “good night”.'],
        },
      },
    },
  },
  'dlg-coffee': {
    title: 'Ordering coffee',
    description: 'Order a coffee at a café.',
    setting: 'A café in Tel Aviv. You walk up to the counter.',
    nodes: {
      n1: {
        speaker: 'Barista',
        t: 'Shalóm! Ma tirtsé?',
        tr: 'Hello! What would you like?',
        r: {
          r1: [
            'Aní rotsé kafé hafúkh, bevakashá',
            "I'd like a cappuccino, please",
            'Excellent! קפה הפוך (kafé hafúkh) is the Israeli cappuccino, בבקשה means “please”.',
          ],
          r2: ['Kafé, bevakashá', 'Coffee, please', 'Clear and polite!'],
          r3: ['Aní kafé', 'I am coffee', 'The verb is missing: אני רוצה קפה — “I want coffee”.'],
        },
      },
      n2: {
        speaker: 'Barista',
        t: 'Gadól o katán?',
        tr: 'Large or small?',
        r: {
          r1: ['Gadól, bevakashá', 'Large, please', 'Excellent! גדול means “large”.'],
          r2: ['Katán, bevakashá', 'Small, please', 'Excellent! קטן means “small”.'],
          r3: ['Ken', 'Yes', 'It is an “or” question (או) — pick one: גדול or קטן.'],
        },
      },
      n3: {
        speaker: 'Barista',
        t: 'Lashévet kan o lakákhat?',
        tr: 'For here or to go?',
        r: {
          r1: ['Lakákhat, bevakashá', 'To go, please', 'Correct! לקחת literally means “to take”.'],
          r2: ['Kan, todá', 'For here, thanks', 'Correct! כאן means “here”.'],
        },
      },
      n4: {
        speaker: 'Barista',
        t: 'Bevakashá. Esrím shkalím',
        tr: 'Here you go. Twenty shekels',
        r: {
          r1: ['Todá rabá!', 'Thank you very much!', 'Excellent! תודה רבה means “thank you very much”.'],
          r2: [
            "Yakár me'ód!",
            'Very expensive!',
            'Grammatically correct, but not very polite :) יקר means “expensive”.',
          ],
        },
      },
    },
  },
  'dlg-shopping': {
    title: 'At the shop',
    description: 'Find the bread and pay at the checkout.',
    setting: 'A small supermarket near your home.',
    nodes: {
      n1: {
        speaker: 'Shop assistant',
        t: "Shalóm, efshár la'azór?",
        tr: 'Hello, can I help you?',
        r: {
          r1: [
            'Ken, aní mekhapés lékhem',
            "Yes, I'm looking for bread",
            'Excellent! מחפש — “looking for”, לחם — “bread”.',
          ],
          r2: [
            'Lo, todá. Aní rak mistakél',
            "No, thanks. I'm just looking",
            'A polite “no”. רק means “only, just”.',
          ],
          r3: [
            'Aní mekhapéset lékhem',
            "I'm looking for bread (feminine)",
            'מחפשת is the feminine form. A man says: אני מחפש (mekhapés).',
          ],
        },
      },
      n2: {
        speaker: 'Shop assistant',
        t: 'Halékhem sham, le-yád hekhaláv',
        tr: 'The bread is over there, next to the milk',
        r: {
          r1: [
            'Todá! Káma ze olé?',
            'Thanks! How much is it?',
            'Excellent! כמה זה עולה — “how much does it cost?”.',
          ],
          r2: ['Todá rabá!', 'Thank you very much!', 'Polite! The cashier will tell you the price.'],
        },
      },
      n3: {
        speaker: 'Cashier',
        t: 'Shmoná shkalím',
        tr: 'Eight shekels',
        r: {
          r1: [
            'Efshár leshalém bekartís?',
            'Can I pay by card?',
            'Excellent! אפשר — “is it possible / can I”, כרטיס — “card”.',
          ],
          r2: ['Hiné, bevakashá', 'Here you go', 'Correct! הנה means “here (it is)”.'],
        },
      },
      n4: {
        speaker: 'Cashier',
        t: 'Ken, bétakh. Todá ve-yom tov!',
        tr: 'Yes, of course. Thanks and have a nice day!',
        r: {
          r1: [
            'Todá, gam lekhá!',
            'Thanks, you too!',
            'Excellent! גם לך — “you too” (to a man: lekhá, to a woman: lakh).',
          ],
        },
      },
      n5: {
        speaker: 'Shop assistant',
        t: 'Beséder. Im tsaríkh máshehu, aní kan',
        tr: "OK. If you need anything, I'm here",
        r: {
          r1: ['Todá!', 'Thanks!', 'Conversation complete!'],
        },
      },
    },
  },
  'dlg-introduce': {
    title: 'Introductions',
    description: 'Meet your new neighbour Noa. The answers use the name Alex — use your own.',
    setting: 'The stairwell. Your new neighbour says hello.',
    nodes: {
      n1: {
        speaker: 'Noa',
        t: 'Hay, aní Nóa. Eykh korím lekhá?',
        tr: "Hi, I'm Noa. What's your name?",
        r: {
          r1: [
            "Na'ím me'ód! Korím li Áleks",
            'Nice to meet you! My name is Alex',
            'Excellent! קוראים לי — “my name is”, נעים מאוד — “nice to meet you”.',
          ],
          r2: ['Aní Áleks', "I'm Alex", 'Correct! You can also add נעים מאוד — “nice to meet you”.'],
          r3: ['Aní Nóa', "I'm Noa", "That's her name :) Say yours: קוראים לי ..."],
        },
      },
      n2: {
        speaker: 'Noa',
        t: "Na'ím me'ód! Me-éyfo atá?",
        tr: 'Nice to meet you! Where are you from?',
        r: {
          r1: [
            'Aní me-Rúsya, avál aní gar be-Israél',
            "I'm from Russia, but I live in Israel",
            'Excellent! מ־ — “from”, גר — “(I) live”.',
          ],
          r2: ['Aní me-Ukráina', "I'm from Ukraine", 'Excellent! מ־ means “from”.'],
          r3: [
            'Aní gará be-Tel Avív',
            'I live in Tel Aviv (feminine)',
            'גרה is the feminine form; a man says אני גר. Also, Noa asked where you are from.',
          ],
        },
      },
      n3: {
        speaker: 'Noa',
        t: 'U-ma atá osé?',
        tr: 'And what do you do?',
        r: {
          r1: ['Aní ovéd ba-háytek', 'I work in high-tech', 'Excellent! הייטק means “high-tech”.'],
          r2: [
            'Aní ovéd babáyit hayóm',
            "I'm working from home today",
            'Grammatically correct, but Noa asked about your job.',
          ],
        },
      },
      n4: {
        speaker: 'Noa',
        t: 'Magnív! Smekhá lehakír',
        tr: 'Cool! Nice to meet you',
        r: {
          r1: [
            'Gam aní saméakh lehakír!',
            'Nice to meet you too!',
            'Excellent! You chose the masculine form שמח correctly.',
          ],
          r2: [
            'Gam aní smekhá',
            "I'm glad too (feminine)",
            'Noa is a woman, so she said שמחה. A man says שמח (saméakh).',
          ],
        },
      },
    },
  },
  'dlg-family': {
    title: 'About family',
    description: 'Your colleague Yossi asks about your family.',
    setting: 'Lunch break at work.',
    nodes: {
      n1: {
        speaker: 'Yossi',
        t: 'Yesh lekhá mishpakhá be-Israél?',
        tr: 'Do you have family in Israel?',
        r: {
          r1: [
            'Ken, yesh li ishá u-shnéy yeladím',
            'Yes, I have a wife and two children',
            'Excellent! יש לי — “I have”.',
          ],
          r2: [
            'Ken, ha-horím shelí garím po',
            'Yes, my parents live here',
            'Excellent! הורים — “parents”, פה — “here”.',
          ],
          r3: ['Lo, aní gar levád', 'No, I live alone', 'Correct! לבד means “alone”.'],
        },
      },
      n2: {
        speaker: 'Yossi',
        t: 'Bnéy káma ha-yeladím?',
        tr: 'How old are the children?',
        r: {
          r1: [
            'Ha-bén ben khamésh ve-ha-bát bat shmoné',
            'My son is five and my daughter is eight',
            'Excellent! Age: בן חמש — “he is five”, בת שמונה — “she is eight”.',
          ],
          r2: ['Hem ktaním', "They're little", 'Correct! קטנים means “small” (plural).'],
        },
      },
      n2b: {
        speaker: 'Yossi',
        t: 'Yófi! Atá roé otám harbé?',
        tr: 'Nice! Do you see them often?',
        r: {
          r1: [
            'Ken, kol Shabát',
            'Yes, every Saturday',
            'Excellent! כל שבת means “every Saturday (Shabbat)”.',
          ],
          r2: ["Lo maspík, aní asúk me'ód", "Not enough, I'm very busy", 'Correct! מספיק means “enough”.'],
        },
      },
      n3: {
        speaker: 'Yossi',
        t: 'Mishpakhá ze hakhí khashúv',
        tr: 'Family is the most important thing',
        r: {
          r1: ["Nakhón me'ód!", 'Absolutely right!', 'Excellent! נכון means “right, true”.'],
          r2: ['Ken, atá tsodék', "Yes, you're right", 'Excellent! צודק means “right” (about a person).'],
        },
      },
    },
  },
  'dlg-directions': {
    title: 'Asking for directions',
    description: 'Ask a passer-by for directions.',
    setting: 'A street in an unfamiliar neighbourhood. You stop a woman passing by.',
    nodes: {
      n1: {
        speaker: 'Passer-by',
        t: "Ken? Efshár la'azór?",
        tr: 'Yes? Can I help?',
        r: {
          r1: [
            'Slikhá, éyfo ha-takhaná ha-merkazít?',
            'Excuse me, where is the central bus station?',
            'Excellent! סליחה — “excuse me”, איפה — “where”.',
          ],
          r2: ['Slikhá, éyfo ha-bánk?', 'Excuse me, where is the bank?', 'Excellent! איפה means “where”.'],
          r3: [
            'Éyfo at?',
            'Where are you?',
            'That means “where are you?”. Ask where the place is: איפה הבנק?',
          ],
        },
      },
      n2: {
        speaker: 'Passer-by',
        t: 'Yashár, ve-áz yemína ba-ramzór',
        tr: 'Straight ahead, then right at the traffic light',
        r: {
          r1: ['Ze rakhók?', 'Is it far?', 'Excellent! רחוק means “far”.'],
          r2: ['Todá rabá!', 'Thank you very much!', 'Polite! Conversation complete.'],
        },
      },
      n2b: {
        speaker: 'Passer-by',
        t: 'Ha-bánk mámash kan, mi-smól',
        tr: 'The bank is right here, on the left',
        r: {
          r1: ['Todá rabá!', 'Thank you very much!', 'Conversation complete!'],
        },
      },
      n3: {
        speaker: 'Passer-by',
        t: 'Lo, khamésh dakót ba-régel',
        tr: "No, it's a five-minute walk",
        r: {
          r1: ["Me'ulé, todá rabá!", 'Great, thank you very much!', 'Conversation complete — well done!'],
        },
      },
    },
  },
};
