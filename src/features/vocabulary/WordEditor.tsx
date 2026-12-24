import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { HebrewInput } from '@/components/HebrewInput';
import { Modal } from '@/components/ui';
import { addWord, findByHebrew, updateWord } from '@/db/vocabulary';
import { useSettings } from '@/hooks/useSettings';
import { PART_OF_SPEECH } from '@/services/lessonSchema';
import type { ExampleSentence, PartOfSpeech, VocabularyItem, WordForm } from '@/types';
import { containsHebrew } from '@/utils/hebrew';
import { getLang, loc, tr } from '@/i18n';

/** Localized part-of-speech label (call at render time). */
export function posLabel(p: PartOfSpeech): string {
  switch (p) {
    case 'noun':
      return tr('Существительное', 'Noun');
    case 'verb':
      return tr('Глагол', 'Verb');
    case 'adjective':
      return tr('Прилагательное', 'Adjective');
    case 'adverb':
      return tr('Наречие', 'Adverb');
    case 'pronoun':
      return tr('Местоимение', 'Pronoun');
    case 'conjunction':
      return tr('Союз', 'Conjunction');
    case 'preposition':
      return tr('Предлог', 'Preposition');
    case 'particle':
      return tr('Частица', 'Particle');
    case 'interjection':
      return tr('Междометие', 'Interjection');
    case 'numeral':
      return tr('Числительное', 'Numeral');
    case 'phrase':
      return tr('Фраза', 'Phrase');
    default:
      return tr('Другое', 'Other');
  }
}

type FormKey = 'masculine' | 'feminine' | 'masculinePlural' | 'femininePlural';
const FORM_KEYS: FormKey[] = ['masculine', 'feminine', 'masculinePlural', 'femininePlural'];
function formLabel(k: FormKey): string {
  switch (k) {
    case 'masculine':
      return tr('Мужской род', 'Masculine');
    case 'feminine':
      return tr('Женский род', 'Feminine');
    case 'masculinePlural':
      return tr('Мн. ч., мужской', 'Plural, masculine');
    case 'femininePlural':
      return tr('Мн. ч., женский', 'Plural, feminine');
  }
}

interface Draft {
  hebrew: string;
  hebrewNikud: string;
  transcription: string;
  translation: string;
  accepted: string;
  partOfSpeech: PartOfSpeech;
  category: string;
  notes: string;
  forms: Record<FormKey, WordForm>;
  examples: ExampleSentence[];
}

const emptyForm = (): WordForm => ({ hebrew: '', transcription: '' });

const defaultCategory = () => tr('Мои слова', 'My words');

/**
 * The draft holds the learner-language fields of the active language. In Russian mode these are the base
 * fields; in English mode they are the `en` overrides (the Russian base stays untouched). Forms and examples
 * stay raw objects; their learner-language fields are read/written through the helpers below.
 */
function toDraft(w: VocabularyItem | undefined, isEn: boolean): Draft {
  return {
    hebrew: w?.hebrew ?? '',
    hebrewNikud: w?.hebrewNikud ?? '',
    transcription: (isEn ? w?.en?.transcription : w?.transcription) ?? '',
    translation: (isEn ? w?.en?.translation : w?.translation) ?? '',
    accepted: (isEn ? w?.en?.acceptedTranslations : w?.acceptedTranslations)?.join(', ') ?? '',
    partOfSpeech: w?.partOfSpeech ?? 'noun',
    // English mode, existing word without an English category: leave empty (falls back to the base category).
    category: (isEn && w ? (w.en?.category ?? '') : w?.category) ?? defaultCategory(),
    notes: (isEn ? w?.en?.notes : w?.notes) ?? '',
    forms: {
      masculine: w?.forms?.masculine ?? emptyForm(),
      feminine: w?.forms?.feminine ?? emptyForm(),
      masculinePlural: w?.forms?.masculinePlural ?? emptyForm(),
      femininePlural: w?.forms?.femininePlural ?? emptyForm(),
    },
    examples: w?.examples ?? [],
  };
}

export function WordEditor({
  word,
  open,
  onClose,
  categories,
  onSaved,
}: {
  word?: VocabularyItem;
  open: boolean;
  onClose: () => void;
  categories: string[];
  onSaved: (msg: string) => void;
}) {
  const settings = useSettings();
  const isEn = getLang() === 'en';
  const [d, setD] = useState<Draft>(() => toDraft(word, isEn));
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const exTranslation = (e: ExampleSentence) => (isEn ? (e.en?.translation ?? '') : e.translation);
  const exTranscription = (e: ExampleSentence) => (isEn ? (e.en?.transcription ?? '') : e.transcription);
  const setExField = (
    e: ExampleSentence,
    field: 'translation' | 'transcription',
    v: string,
  ): ExampleSentence => (isEn ? { ...e, en: { ...e.en, [field]: v } } : { ...e, [field]: v });

  const save = async () => {
    const errs: string[] = [];
    if (!containsHebrew(d.hebrew)) errs.push(tr('Укажите слово на иврите.', 'Enter the Hebrew word.'));
    if (!d.translation.trim()) errs.push(tr('Укажите перевод.', 'Enter a translation.'));
    if (!d.transcription.trim()) errs.push(tr('Укажите транскрипцию.', 'Enter a transcription.'));
    const dup = d.hebrew.trim() ? await findByHebrew(d.hebrew, word?.id) : undefined;
    if (dup)
      errs.push(
        tr(
          `Такое слово уже есть в словаре: ${dup.hebrew} — ${dup.translation}.`,
          `This word is already in your vocabulary: ${dup.hebrew} — ${loc(dup).translation}.`,
        ),
      );
    setErrors(errs);
    if (errs.length) return;

    const forms: VocabularyItem['forms'] = {};
    FORM_KEYS.forEach((k) => {
      const f = d.forms[k];
      if (!f.hebrew.trim()) return;
      const form: WordForm = { hebrew: f.hebrew.trim(), transcription: f.transcription.trim() };
      const enTr = f.en?.transcription?.trim();
      if (enTr) form.en = { transcription: enTr };
      // A new form typed in English mode has no Russian transcription yet: fall back to the English one.
      if (isEn && !form.transcription && enTr) form.transcription = enTr;
      forms[k] = form;
    });
    const accepted = d.accepted
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const translation = d.translation.trim();
    const transcription = d.transcription.trim();
    const category = d.category.trim() || defaultCategory();
    const enCategory = d.category.trim() || (word ? undefined : defaultCategory());
    const notes = d.notes.trim() || undefined;
    const examples = d.examples
      .filter((e) => e.hebrew.trim() && exTranslation(e).trim())
      .map((e) =>
        isEn
          ? {
              ...e,
              // New examples written in English get the English text as their base too.
              translation: e.translation.trim() ? e.translation : (e.en?.translation ?? ''),
              transcription: e.transcription.trim() ? e.transcription : (e.en?.transcription ?? ''),
            }
          : e,
      );
    const shared = {
      hebrew: d.hebrew.trim(),
      hebrewNikud: d.hebrewNikud.trim() || undefined,
      partOfSpeech: d.partOfSpeech,
      forms: Object.keys(forms).length ? forms : undefined,
      examples,
    };
    const payload = isEn
      ? {
          ...shared,
          // The Russian base stays as it is; a brand-new word gets the English text as its base as well.
          transcription: word ? word.transcription : transcription,
          translation: word ? word.translation : translation,
          acceptedTranslations: word ? word.acceptedTranslations : accepted,
          category: word ? word.category : category,
          notes: word ? word.notes : notes,
          en: {
            ...word?.en,
            transcription,
            translation,
            acceptedTranslations: accepted,
            category: enCategory,
            notes,
          },
        }
      : {
          ...shared,
          transcription,
          translation,
          acceptedTranslations: accepted,
          category,
          notes,
        };
    if (word) {
      await updateWord(word.id, payload);
      onSaved(tr('Слово обновлено', 'Word updated'));
    } else {
      await addWord(payload);
      onSaved(tr('Слово добавлено', 'Word added'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={word ? tr('Редактировать слово', 'Edit word') : tr('Новое слово', 'New word')}
      wide
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            {tr('Отмена', 'Cancel')}
          </button>
          <button className="btn-primary" onClick={() => void save()}>
            {tr('Сохранить', 'Save')}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {errors.length > 0 && (
          <ul
            role="alert"
            className="rounded-2xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">{tr('Иврит *', 'Hebrew *')}</span>
            <HebrewInput
              value={d.hebrew}
              onChange={(v) => set('hebrew', v)}
              showKeyboard={false}
              mapPhysical={settings.exercise.mapPhysicalKeyboard}
              ariaLabel={tr('Слово на иврите', 'Hebrew word')}
            />
          </div>
          <div>
            <span className="label">
              {tr('С огласовками (никуд), необязательно', 'With vowel marks (nikud), optional')}
            </span>
            <HebrewInput
              value={d.hebrewNikud}
              onChange={(v) => set('hebrewNikud', v)}
              showKeyboard={false}
              mapPhysical={false}
              ariaLabel={tr('Слово с огласовками', 'Word with vowel marks')}
            />
          </div>
          <div>
            <label className="label" htmlFor="we-tr">
              {tr('Транскрипция (с ударением) *', 'Transcription (with stress) *')}
            </label>
            <input
              id="we-tr"
              className="input"
              value={d.transcription}
              onChange={(e) => set('transcription', e.target.value)}
              placeholder={tr('Шало́м', 'shalóm')}
            />
          </div>
          <div>
            <label className="label" htmlFor="we-ru">
              {tr('Перевод *', 'Translation *')}
            </label>
            <input
              id="we-ru"
              className="input"
              value={d.translation}
              onChange={(e) => set('translation', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="we-acc">
              {tr(
                'Другие правильные переводы (через запятую)',
                'Other correct translations (comma-separated)',
              )}
            </label>
            <input
              id="we-acc"
              className="input"
              value={d.accepted}
              onChange={(e) => set('accepted', e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="we-pos">
              {tr('Часть речи', 'Part of speech')}
            </label>
            <select
              id="we-pos"
              className="input"
              value={d.partOfSpeech}
              onChange={(e) => set('partOfSpeech', e.target.value as PartOfSpeech)}
            >
              {PART_OF_SPEECH.map((p) => (
                <option key={p} value={p}>
                  {posLabel(p)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="we-cat">
              {tr('Категория', 'Category')}
            </label>
            <input
              id="we-cat"
              className="input"
              list="we-cats"
              value={d.category}
              onChange={(e) => set('category', e.target.value)}
            />
            <datalist id="we-cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>

        <fieldset>
          <legend className="label">{tr('Формы слова (если есть)', 'Word forms (if any)')}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {FORM_KEYS.map((k) => (
              <div key={k} className="rounded-2xl bg-ink-50 p-3 dark:bg-ink-850">
                <div className="mb-2 text-xs font-semibold">{formLabel(k)}</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="input hebrew py-2 text-lg"
                    dir="rtl"
                    lang="he"
                    aria-label={`${formLabel(k)}: ${tr('иврит', 'Hebrew')}`}
                    value={d.forms[k].hebrew}
                    onChange={(e) =>
                      set('forms', { ...d.forms, [k]: { ...d.forms[k], hebrew: e.target.value } })
                    }
                  />
                  <input
                    className="input py-2"
                    aria-label={`${formLabel(k)}: ${tr('транскрипция', 'transcription')}`}
                    placeholder={tr('транскрипция', 'transcription')}
                    value={isEn ? (d.forms[k].en?.transcription ?? '') : d.forms[k].transcription}
                    onChange={(e) =>
                      set('forms', {
                        ...d.forms,
                        [k]: isEn
                          ? { ...d.forms[k], en: { ...d.forms[k].en, transcription: e.target.value } }
                          : { ...d.forms[k], transcription: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="label">{tr('Примеры', 'Examples')}</legend>
          {d.examples.map((ex, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-2xl bg-ink-50 p-3 dark:bg-ink-850 sm:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <input
                className="input hebrew py-2"
                dir="rtl"
                lang="he"
                aria-label={tr('Пример на иврите', 'Example in Hebrew')}
                value={ex.hebrew}
                onChange={(e) =>
                  set(
                    'examples',
                    d.examples.map((x, j) => (j === i ? { ...x, hebrew: e.target.value } : x)),
                  )
                }
              />
              <input
                className="input py-2"
                aria-label={tr('Транскрипция примера', 'Example transcription')}
                placeholder={tr('транскрипция', 'transcription')}
                value={exTranscription(ex)}
                onChange={(e) =>
                  set(
                    'examples',
                    d.examples.map((x, j) => (j === i ? setExField(x, 'transcription', e.target.value) : x)),
                  )
                }
              />
              <input
                className="input py-2"
                aria-label={tr('Перевод примера', 'Example translation')}
                placeholder={tr('перевод', 'translation')}
                value={exTranslation(ex)}
                onChange={(e) =>
                  set(
                    'examples',
                    d.examples.map((x, j) => (j === i ? setExField(x, 'translation', e.target.value) : x)),
                  )
                }
              />
              <button
                className="btn-ghost btn-sm"
                aria-label={tr('Удалить пример', 'Remove example')}
                onClick={() =>
                  set(
                    'examples',
                    d.examples.filter((_, j) => j !== i),
                  )
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <button
            className="btn-ghost btn-sm"
            onClick={() =>
              set('examples', [...d.examples, { hebrew: '', transcription: '', translation: '' }])
            }
          >
            <Plus size={16} /> {tr('Добавить пример', 'Add example')}
          </button>
        </fieldset>

        <div>
          <label className="label" htmlFor="we-notes">
            {tr('Заметки', 'Notes')}
          </label>
          <textarea
            id="we-notes"
            className="input min-h-20"
            value={d.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}
