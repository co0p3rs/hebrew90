// The 90-day plan. Topics are a curriculum outline only — a day becomes available
// only when a real lesson for it exists in the database.

export interface RoadmapTopic {
  month: 1 | 2 | 3;
  title: string;
  fromDay: number;
  toDay: number;
}

export const MONTHS = [
  { month: 1, title: 'Основы', subtitle: 'Приветствия, местоимения, настоящее время, род, числа, время' },
  {
    month: 2,
    title: 'Повседневный иврит',
    subtitle: 'Работа, семья, покупки, ресторан, транспорт, прошедшее и будущее время',
  },
  {
    month: 3,
    title: 'Разговорный иврит',
    subtitle: 'Small talk, мнения, планы, звонки, аудирование, реальные диалоги',
  },
] as const;

export const ROADMAP: RoadmapTopic[] = [
  { month: 1, title: 'Приветствия', fromDay: 1, toDay: 3 },
  { month: 1, title: 'Личные местоимения', fromDay: 4, toDay: 6 },
  { month: 1, title: 'Базовая лексика', fromDay: 7, toDay: 9 },
  { month: 1, title: 'Настоящее время', fromDay: 10, toDay: 13 },
  { month: 1, title: 'Род', fromDay: 14, toDay: 16 },
  { month: 1, title: 'Числа', fromDay: 17, toDay: 20 },
  { month: 1, title: 'Время', fromDay: 21, toDay: 23 },
  { month: 1, title: 'Базовые вопросы', fromDay: 24, toDay: 27 },
  { month: 1, title: 'Повседневные фразы', fromDay: 28, toDay: 30 },
  { month: 2, title: 'Общение на работе', fromDay: 31, toDay: 34 },
  { month: 2, title: 'Семья', fromDay: 35, toDay: 37 },
  { month: 2, title: 'Покупки', fromDay: 38, toDay: 41 },
  { month: 2, title: 'Рестораны', fromDay: 42, toDay: 44 },
  { month: 2, title: 'Транспорт', fromDay: 45, toDay: 47 },
  { month: 2, title: 'Прошедшее время', fromDay: 48, toDay: 52 },
  { month: 2, title: 'Будущее время', fromDay: 53, toDay: 57 },
  { month: 2, title: 'Повседневные разговоры', fromDay: 58, toDay: 60 },
  { month: 3, title: 'Small talk', fromDay: 61, toDay: 65 },
  { month: 3, title: 'Выражение мнения', fromDay: 66, toDay: 70 },
  { month: 3, title: 'Разговор о планах', fromDay: 71, toDay: 75 },
  { month: 3, title: 'Телефонные разговоры', fromDay: 76, toDay: 79 },
  { month: 3, title: 'Аудирование', fromDay: 80, toDay: 84 },
  { month: 3, title: 'Симуляции реальных диалогов', fromDay: 85, toDay: 90 },
];

export function topicForDay(day: number): RoadmapTopic | undefined {
  return ROADMAP.find((t) => day >= t.fromDay && day <= t.toDay);
}
