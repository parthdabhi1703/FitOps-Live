import { Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';

const DISMISS_KEY = 'fitops_promo_banner_dismissed';

const TRANSLATED_FALLBACKS = {
  en: [
    'Try FitTrack Pro - 7 Days Free Trial!',
    'Buy qualifying supplements and unlock 30 Days FREE!',
    'Track your fitness journey with FitTrack Pro.',
  ],
  hi: [
    'FitTrack Pro आज़माएं - 7 दिन का मुफ़्त ट्रायल!',
    'योग्य सप्लीमेंट खरीदें और 30 दिन मुफ़्त FitTrack Pro पाएं!',
    'FitTrack Pro के साथ अपनी फ़िटनेस यात्रा ट्रैक करें।',
  ],
  gu: [
    'FitTrack Pro અજમાવો - 7 દિવસનો ફ્રી ટ્રાયલ!',
    'યોગ્ય સપ્લિમેન્ટ ખરીદો અને 30 દિવસ ફ્રી FitTrack Pro મેળવો!',
    'FitTrack Pro સાથે તમારી ફિટનેસ સફર ટ્રૅક કરો.',
  ],
};

export function PromoBanner() {
  const { i18n } = useTranslation();
  const lang = ['en', 'hi', 'gu'].includes(i18n.language?.slice(0, 2))
    ? i18n.language.slice(0, 2)
    : 'en';

  const [remoteBanner, setRemoteBanner] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    apiRequest('/promotions/banner', { auth: false })
      .then((res) => {
        if (res?.data) setRemoteBanner(res.data);
      })
      .catch(() => {});
  }, []);

  if (dismissed || remoteBanner?.enabled === false) return null;

  // Use translated defaults for non-English languages when remote banner uses default English
  const defaultEn = TRANSLATED_FALLBACKS.en;
  const hasCustomRemote =
    remoteBanner?.messages?.length &&
    remoteBanner.messages.some((m) => !defaultEn.includes(m) && !m.includes('FitTrack Pro - 7 Days Free Trial'));
  const messages =
    lang !== 'en' && !hasCustomRemote
      ? TRANSLATED_FALLBACKS[lang]
      : remoteBanner?.messages?.length
        ? remoteBanner.messages
        : TRANSLATED_FALLBACKS[lang];

  const speedSeconds = remoteBanner?.speedSeconds || 28;
  const linkUrl = remoteBanner?.linkUrl || '/fitness-tracker';

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Ignore storage failures
    }
  }

  return (
    // Non-sticky promotional ticker so only the main navbar stays sticky on scroll
    <div className="promo-banner relative flex h-8 w-full items-center overflow-hidden bg-slate-950 text-[11px] font-medium text-slate-100">
      <Link
        to={linkUrl}
        className="flex h-full flex-1 items-center overflow-hidden whitespace-nowrap pr-10"
        aria-label="FitTrack Pro promotion"
      >
        <div
          className="promo-marquee-track"
          style={{ animationDuration: `${speedSeconds}s` }}
        >
          {/* Two identical halves with equal spacing create a seamless infinite loop */}
          {[0, 1].map((half) => (
            <div key={half} className="flex shrink-0 items-center gap-12 pr-12" aria-hidden={half === 1}>
              {messages.map((msg, i) => (
                <span key={`${half}-${i}`} className="inline-flex shrink-0 items-center gap-2">
                  <Sparkles className="h-3 w-3 text-[#FF7A1A]" />
                  <span>{msg}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </Link>

      {/* Fixed right close button that never scrolls with marquee text */}
      <div className="absolute right-0 top-0 flex h-full w-9 items-center justify-center bg-gradient-to-l from-slate-950 via-slate-950 to-transparent">
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Dismiss announcement"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
