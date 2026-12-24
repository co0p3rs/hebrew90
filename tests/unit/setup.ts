import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { setLang } from '@/i18n';

// jsdom reports an English browser; unit tests assert the default Russian texts.
setLang('ru');
