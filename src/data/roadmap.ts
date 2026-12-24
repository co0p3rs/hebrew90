import { deepLoc } from '@/i18n';

// The 90-day plan. Topics are a curriculum outline only — a day becomes available
// only when a real lesson for it exists in the database.

export interface RoadmapTopic {
  month: 1 | 2 | 3;
  title: string;
  fromDay: number;
  toDay: number;
  en?: { title: string };
}

export const MONTHS = [
  {
    month: 1,
    title: 'Основы',
    subtitle: 'Приветствия, местоимения, настоящее время, род, числа, время',
    en: { title: 'Foundations', subtitle: 'Greetings, pronouns, present tense, gender, numbers, time' },
  },
  {
    month: 2,
    title: 'Повседневный иврит',
    subtitle: 'Работа, семья, покупки, ресторан, транспорт, прошедшее и будущее время',
    en: {
      title: 'Everyday Hebrew',
      subtitle: 'Work, family, shopping, restaurants, transport, past and future tense',
    },
  },
  {
    month: 3,
    title: 'Разговорный иврит',
    subtitle: 'Small talk, мнения, планы, звонки, аудирование, реальные диалоги',
    en: {
      title: 'Conversational Hebrew',
      subtitle: 'Small talk, opinions, plans, phone calls, listening, real-life dialogues',
    },
  },
] as const;

export const ROADMAP: RoadmapTopic[] = [
  { month: 1, title: 'Приветствия', en: { title: 'Greetings' }, fromDay: 1, toDay: 3 },
  { month: 1, title: 'Личные местоимения', en: { title: 'Personal pronouns' }, fromDay: 4, toDay: 6 },
  { month: 1, title: 'Базовая лексика', en: { title: 'Basic vocabulary' }, fromDay: 7, toDay: 9 },
  { month: 1, title: 'Настоящее время', en: { title: 'Present tense' }, fromDay: 10, toDay: 13 },
  { month: 1, title: 'Род', en: { title: 'Gender' }, fromDay: 14, toDay: 16 },
  { month: 1, title: 'Числа', en: { title: 'Numbers' }, fromDay: 17, toDay: 20 },
  { month: 1, title: 'Время', en: { title: 'Time' }, fromDay: 21, toDay: 23 },
  { month: 1, title: 'Базовые вопросы', en: { title: 'Basic questions' }, fromDay: 24, toDay: 27 },
  { month: 1, title: 'Повседневные фразы', en: { title: 'Everyday sentences' }, fromDay: 28, toDay: 30 },
  { month: 2, title: 'Общение на работе', en: { title: 'Workplace communication' }, fromDay: 31, toDay: 34 },
  { month: 2, title: 'Семья', en: { title: 'Family' }, fromDay: 35, toDay: 37 },
  { month: 2, title: 'Покупки', en: { title: 'Shopping' }, fromDay: 38, toDay: 41 },
  { month: 2, title: 'Рестораны', en: { title: 'Restaurants' }, fromDay: 42, toDay: 44 },
  { month: 2, title: 'Транспорт', en: { title: 'Transportation' }, fromDay: 45, toDay: 47 },
  { month: 2, title: 'Прошедшее время', en: { title: 'Past tense' }, fromDay: 48, toDay: 52 },
  { month: 2, title: 'Будущее время', en: { title: 'Future tense' }, fromDay: 53, toDay: 57 },
  {
    month: 2,
    title: 'Повседневные разговоры',
    en: { title: 'Everyday conversations' },
    fromDay: 58,
    toDay: 60,
  },
  { month: 3, title: 'Small talk', en: { title: 'Small talk' }, fromDay: 61, toDay: 65 },
  { month: 3, title: 'Выражение мнения', en: { title: 'Expressing opinions' }, fromDay: 66, toDay: 70 },
  { month: 3, title: 'Разговор о планах', en: { title: 'Talking about plans' }, fromDay: 71, toDay: 75 },
  { month: 3, title: 'Телефонные разговоры', en: { title: 'Phone conversations' }, fromDay: 76, toDay: 79 },
  { month: 3, title: 'Аудирование', en: { title: 'Listening comprehension' }, fromDay: 80, toDay: 84 },
  {
    month: 3,
    title: 'Симуляции реальных диалогов',
    en: { title: 'Real-life dialogue simulations' },
    fromDay: 85,
    toDay: 90,
  },
];

export function topicForDay(day: number): RoadmapTopic | undefined {
  return ROADMAP.find((t) => day >= t.fromDay && day <= t.toDay);
}

export function getRoadmap(): RoadmapTopic[] {
  return deepLoc(ROADMAP);
}

export function getMonths() {
  return deepLoc(
    MONTHS as unknown as {
      month: number;
      title: string;
      subtitle: string;
      en?: { title: string; subtitle: string };
    }[],
  );
}
