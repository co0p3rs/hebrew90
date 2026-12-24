import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { HebrewInput } from '@/components/HebrewInput';
import { Modal } from '@/components/ui';
import { addWord, findByHebrew, updateWord } from '@/db/vocabulary';
import { useSettings } from '@/hooks/useSettings';
import { PART_OF_SPEECH } from '@/services/lessonSchema';
import type { ExampleSentence, PartOfSpeech, VocabularyItem, WordForm } from '@/types';
import { containsHebrew } from '@/utils/hebrew';

export const POS_LABELS: Record<PartOfSpeech, string> = {
  noun: 'Существительное',
  verb: 'Глагол',
  adjective: 'Прилагательное',
  adverb: 'Наречие',
  pronoun: 'Местоимение',
  conjunction: 'Союз',
  preposition: 'Предлог',
  particle: 'Частица',
  interjection: 'Междометие',
  numeral: 'Числительное',
  phrase: 'Фраза',
  other: 'Другое',
};

type FormKey = 'masculine' | 'feminine' | 'masculinePlural' | 'femininePlural';
const FORM_LABELS: Record<FormKey, string> = {
  masculine: 'Мужской род',
  feminine: 'Женский род',
  masculinePlural: 'Мн. ч., мужской',
  femininePlural: 'Мн. ч., женский',
};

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

function toDraft(w?: VocabularyItem): Draft {
  return {
    hebrew: w?.hebrew ?? '',
    hebrewNikud: w?.hebrewNikud ?? '',
    transcription: w?.transcription ?? '',
    translation: w?.translation ?? '',
    accepted: w?.acceptedTranslations.join(', ') ?? '',
    partOfSpeech: w?.partOfSpeech ?? 'noun',
    category: w?.category ?? 'Мои слова',
    notes: w?.notes ?? '',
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
  const [d, setD] = useState<Draft>(() => toDraft(word));
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const save = async () => {
    const errs: string[] = [];
    if (!containsHebrew(d.hebrew)) errs.push('Укажите слово на иврите.');
    if (!d.translation.trim()) errs.push('Укажите перевод.');
    if (!d.transcription.trim()) errs.push('Укажите транскрипцию.');
    const dup = d.hebrew.trim() ? await findByHebrew(d.hebrew, word?.id) : undefined;
    if (dup) errs.push(`Такое слово уже есть в словаре: ${dup.hebrew} — ${dup.translation}.`);
    setErrors(errs);
    if (errs.length) return;

    const forms: VocabularyItem['forms'] = {};
    (Object.keys(d.forms) as FormKey[]).forEach((k) => {
      const f = d.forms[k];
      if (f.hebrew.trim()) forms[k] = { hebrew: f.hebrew.trim(), transcription: f.transcription.trim() };
    });
    const payload = {
      hebrew: d.hebrew.trim(),
      hebrewNikud: d.hebrewNikud.trim() || undefined,
      transcription: d.transcription.trim(),
      translation: d.translation.trim(),
      acceptedTranslations: d.accepted
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      partOfSpeech: d.partOfSpeech,
      category: d.category.trim() || 'Мои слова',
      notes: d.notes.trim() || undefined,
      forms: Object.keys(forms).length ? forms : undefined,
      examples: d.examples.filter((e) => e.hebrew.trim() && e.translation.trim()),
    };
    if (word) {
      await updateWord(word.id, payload);
      onSaved('Слово обновлено');
    } else {
      await addWord(payload);
      onSaved('Слово добавлено');
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={word ? 'Редактировать слово' : 'Новое слово'}
      wide
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Отмена
          </button>
          <button className="btn-primary" onClick={() => void save()}>
            Сохранить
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
            <span className="label">Иврит *</span>
            <HebrewInput
              value={d.hebrew}
              onChange={(v) => set('hebrew', v)}
              showKeyboard={false}
              mapPhysical={settings.exercise.mapPhysicalKeyboard}
              ariaLabel="Слово на иврите"
            />
          </div>
          <div>
            <span className="label">С огласовками (никуд), необязательно</span>
            <HebrewInput
              value={d.hebrewNikud}
              onChange={(v) => set('hebrewNikud', v)}
              showKeyboard={false}
              mapPhysical={false}
              ariaLabel="Слово с огласовками"
            />
          </div>
          <div>
            <label className="label" htmlFor="we-tr">
              Транскрипция (с ударением) *
            </label>
            <input
              id="we-tr"
              className="input"
              value={d.transcription}
              onChange={(e) => set('transcription', e.target.value)}
              placeholder="Шало́м"
            />
          </div>
          <div>
            <label className="label" htmlFor="we-ru">
              Перевод *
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
              Другие правильные переводы (через запятую)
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
              Часть речи
            </label>
            <select
              id="we-pos"
              className="input"
              value={d.partOfSpeech}
              onChange={(e) => set('partOfSpeech', e.target.value as PartOfSpeech)}
            >
              {PART_OF_SPEECH.map((p) => (
                <option key={p} value={p}>
                  {POS_LABELS[p]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="we-cat">
              Категория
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
          <legend className="label">Формы слова (если есть)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(FORM_LABELS) as FormKey[]).map((k) => (
              <div key={k} className="rounded-2xl bg-ink-50 p-3 dark:bg-ink-850">
                <div className="mb-2 text-xs font-semibold">{FORM_LABELS[k]}</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="input hebrew py-2 text-lg"
                    dir="rtl"
                    lang="he"
                    aria-label={`${FORM_LABELS[k]}: иврит`}
                    value={d.forms[k].hebrew}
                    onChange={(e) =>
                      set('forms', { ...d.forms, [k]: { ...d.forms[k], hebrew: e.target.value } })
                    }
                  />
                  <input
                    className="input py-2"
                    aria-label={`${FORM_LABELS[k]}: транскрипция`}
                    placeholder="транскрипция"
                    value={d.forms[k].transcription}
                    onChange={(e) =>
                      set('forms', { ...d.forms, [k]: { ...d.forms[k], transcription: e.target.value } })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="label">Примеры</legend>
          {d.examples.map((ex, i) => (
            <div
              key={i}
              className="grid gap-2 rounded-2xl bg-ink-50 p-3 dark:bg-ink-850 sm:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <input
                className="input hebrew py-2"
                dir="rtl"
                lang="he"
                aria-label="Пример на иврите"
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
                aria-label="Транскрипция примера"
                placeholder="транскрипция"
                value={ex.transcription}
                onChange={(e) =>
                  set(
                    'examples',
                    d.examples.map((x, j) => (j === i ? { ...x, transcription: e.target.value } : x)),
                  )
                }
              />
              <input
                className="input py-2"
                aria-label="Перевод примера"
                placeholder="перевод"
                value={ex.translation}
                onChange={(e) =>
                  set(
                    'examples',
                    d.examples.map((x, j) => (j === i ? { ...x, translation: e.target.value } : x)),
                  )
                }
              />
              <button
                className="btn-ghost btn-sm"
                aria-label="Удалить пример"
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
            <Plus size={16} /> Добавить пример
          </button>
        </fieldset>

        <div>
          <label className="label" htmlFor="we-notes">
            Заметки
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
