import { useAppSelector } from '@/redux/hooks';
import { UI_STRINGS, UiStrings } from '@/i18n/ui';

/** Strings for the redesigned screens. Falls back to English for untranslated languages. */
export function useUi(): UiStrings {
  const lang = useAppSelector((s) => s.settings.language);
  return UI_STRINGS[lang] ?? UI_STRINGS.en;
}
