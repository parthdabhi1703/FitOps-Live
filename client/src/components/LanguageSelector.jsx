import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { LANG_STORAGE_KEY } from '../i18n';

const LANGS = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हि' },
  { code: 'gu', label: 'ગુ' },
];

export function LanguageSelector({ compact = false }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const current = i18n.language?.slice(0, 2) || 'en';

  async function changeLanguage(code) {
    await i18n.changeLanguage(code);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {
      // Ignore storage errors
    }
    if (user) {
      apiRequest('/auth/preferences', {
        method: 'PATCH',
        body: { preferredLanguage: code },
      }).catch(() => {});
    }
  }

  return (
    <div
      className={`inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 ${
        compact ? 'text-[10px] sm:text-[11px]' : 'text-xs'
      }`}
      role="group"
      aria-label="Language selector"
    >
      {!compact && <Globe className="mx-1.5 h-3.5 w-3.5 shrink-0 text-slate-400" />}
      {LANGS.map((lang) => (
        <button
          key={lang.code}
          type="button"
          onClick={() => changeLanguage(lang.code)}
          className={`inline-flex min-h-[26px] items-center justify-center whitespace-nowrap rounded-lg leading-none font-semibold transition ${
            compact ? 'px-1.5 py-1 sm:px-2' : 'px-2 py-1'
          } ${
            current === lang.code
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {lang.label}
        </button>
      ))}
    </div>
  );
}
