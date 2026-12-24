import { deepLoc } from '@/i18n';

export interface AchievementStats {
  wordsLearned: number;
  currentStreak: number;
  longestStreak: number;
  perfectSessions: number;
  lessonsCompleted: number;
  totalXp: number;
  lettersMastered: number;
  totalLetters: number;
  conversationsCompleted: number;
  reviewSessions: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (s: AchievementStats) => boolean;
  en?: { title: string; description: string };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-word',
    en: { title: 'First word', description: 'Answer your first word correctly' },
    title: 'Первое слово',
    description: 'Правильно ответьте на первое слово',
    icon: 'Sprout',
    check: (s) => s.wordsLearned >= 1,
  },
  {
    id: 'words-10',
    en: { title: '10 words learned', description: 'Learn 10 words' },
    title: '10 выученных слов',
    description: 'Выучите 10 слов',
    icon: 'BookOpen',
    check: (s) => s.wordsLearned >= 10,
  },
  {
    id: 'words-50',
    en: { title: '50 words learned', description: 'Learn 50 words' },
    title: '50 выученных слов',
    description: 'Выучите 50 слов',
    icon: 'Library',
    check: (s) => s.wordsLearned >= 50,
  },
  {
    id: 'words-100',
    en: { title: '100 words learned', description: 'Learn 100 words' },
    title: '100 выученных слов',
    description: 'Выучите 100 слов',
    icon: 'GraduationCap',
    check: (s) => s.wordsLearned >= 100,
  },
  {
    id: 'streak-3',
    en: { title: '3-day streak', description: 'Study 3 days in a row' },
    title: '3 дня подряд',
    description: 'Занимайтесь 3 дня подряд',
    icon: 'Flame',
    check: (s) => s.longestStreak >= 3,
  },
  {
    id: 'streak-7',
    en: { title: '7-day streak', description: 'Study 7 days in a row' },
    title: '7 дней подряд',
    description: 'Занимайтесь 7 дней подряд',
    icon: 'Flame',
    check: (s) => s.longestStreak >= 7,
  },
  {
    id: 'streak-30',
    en: { title: '30-day streak', description: 'Study 30 days in a row' },
    title: '30 дней подряд',
    description: 'Занимайтесь 30 дней подряд',
    icon: 'Trophy',
    check: (s) => s.longestStreak >= 30,
  },
  {
    id: 'perfect-lesson',
    en: { title: 'First perfect lesson', description: 'Finish a session without a single mistake' },
    title: 'Первый идеальный урок',
    description: 'Пройдите занятие без единой ошибки',
    icon: 'Sparkles',
    check: (s) => s.perfectSessions >= 1,
  },
  {
    id: 'lesson-1',
    en: { title: 'First lesson', description: 'Complete your first lesson' },
    title: 'Первый урок',
    description: 'Завершите первый урок',
    icon: 'Flag',
    check: (s) => s.lessonsCompleted >= 1,
  },
  {
    id: 'xp-500',
    en: { title: '500 XP', description: 'Earn 500 XP' },
    title: '500 XP',
    description: 'Наберите 500 XP',
    icon: 'Zap',
    check: (s) => s.totalXp >= 500,
  },
  {
    id: 'xp-2000',
    en: { title: '2000 XP', description: 'Earn 2000 XP' },
    title: '2000 XP',
    description: 'Наберите 2000 XP',
    icon: 'Zap',
    check: (s) => s.totalXp >= 2000,
  },
  {
    id: 'alphabet-master',
    en: {
      title: 'Alphabet master',
      description: 'Recognise all 27 letters (including final forms) correctly at least 3 times each',
    },
    title: 'Мастер алфавита',
    description: 'Правильно узнайте все 27 букв (включая конечные формы) хотя бы по 3 раза',
    icon: 'Languages',
    check: (s) => s.totalLetters > 0 && s.lettersMastered >= s.totalLetters,
  },
  {
    id: 'first-dialogue',
    en: { title: 'First dialogue', description: 'Complete a conversation practice' },
    title: 'Первый диалог',
    description: 'Завершите разговорную практику',
    icon: 'MessagesSquare',
    check: (s) => s.conversationsCompleted >= 1,
  },
  {
    id: 'review-10',
    en: { title: 'Review regular', description: 'Complete 10 smart review sessions' },
    title: 'Верный повторению',
    description: 'Проведите 10 сессий умного повторения',
    icon: 'Repeat',
    check: (s) => s.reviewSessions >= 10,
  },
];

export function newlyUnlocked(
  stats: AchievementStats,
  alreadyUnlocked: ReadonlySet<string>,
): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !alreadyUnlocked.has(a.id) && a.check(stats));
}

/** Title/description in the active language. */
export function achievementText(a: AchievementDef): { title: string; description: string } {
  const l = deepLoc({ title: a.title, description: a.description, en: a.en });
  return { title: l.title, description: l.description };
}
