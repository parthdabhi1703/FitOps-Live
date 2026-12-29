import { Download, Monitor, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from './Modal';

// Module-level shared store so multiple Install buttons reuse ONE beforeinstallprompt event
let sharedDeferredPrompt = null;
const promptListeners = new Set();

function notifyPromptListeners() {
  promptListeners.forEach((fn) => fn(sharedDeferredPrompt));
}

if (typeof window !== 'undefined' && !window.__fitopsPwaListenerAttached) {
  window.__fitopsPwaListenerAttached = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    sharedDeferredPrompt = e;
    notifyPromptListeners();
  });
  window.addEventListener('appinstalled', () => {
    sharedDeferredPrompt = null;
    notifyPromptListeners();
  });
}

export function detectPwaPlatform() {
  if (typeof window === 'undefined') return 'unsupported';
  const ua = window.navigator.userAgent || '';
  const platform = window.navigator.platform || '';
  const maxTouchPoints = window.navigator.maxTouchPoints || 0;

  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);
  const isIosSafari =
    isIosDevice &&
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  if (isIosSafari) return 'ios_safari';
  if (isIosDevice) return 'ios_other';

  const isAndroid = /Android/i.test(ua);
  const isEdge = /Edg\//i.test(ua);
  const isChrome = /Chrome\//i.test(ua) && !/OPR\//i.test(ua);

  if (isAndroid && isChrome) return 'android_chrome';
  if (!isAndroid && (isChrome || isEdge)) return 'desktop_chromium';
  return 'unsupported';
}

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function PWAInstallPrompt({ variant = 'button', label = null }) {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState(sharedDeferredPrompt);
  const [installed, setInstalled] = useState(isStandaloneMode());
  const [showGuide, setShowGuide] = useState(false);
  const [prompting, setPrompting] = useState(false);

  useEffect(() => {
    const syncPrompt = (val) => setDeferredPrompt(val);
    promptListeners.add(syncPrompt);

    const onInstalled = () => {
      setInstalled(true);
      setShowGuide(false);
      sharedDeferredPrompt = null;
      notifyPromptListeners();
    };
    window.addEventListener('appinstalled', onInstalled);

    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onModeChange = (e) => {
      if (e.matches) setInstalled(true);
    };
    mq?.addEventListener?.('change', onModeChange);

    return () => {
      promptListeners.delete(syncPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      mq?.removeEventListener?.('change', onModeChange);
    };
  }, []);

  if (installed) return null;

  const platform = detectPwaPlatform();

  async function handleInstallClick() {
    if (prompting) return;

    // FitTrack variant opens the dedicated FitTrack Pro PWA install document
    // which has its own /fittrack.webmanifest identity (start_url: /fitness-tracker).
    if (variant === 'fittrack') {
      window.open('/fittrack-app.html', '_self');
      return;
    }

    if (deferredPrompt) {
      setPrompting(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setInstalled(true);
        }
        // On cancellation, silently reset to neutral state (no persistent error banner!)
      } catch {
        setShowGuide(true);
      } finally {
        sharedDeferredPrompt = null;
        notifyPromptListeners();
        setPrompting(false);
      }
      return;
    }

    // Modal opens ONLY after explicit user interaction
    setShowGuide(true);
  }

  const buttonClass =
    variant === 'fittrack'
      ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#ea580c] disabled:opacity-60'
      : variant === 'banner'
        ? 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60'
        : 'inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60';

  const modalTitle =
    platform === 'ios_safari'
      ? t('pwa.iosTitle')
      : platform === 'desktop_chromium'
        ? 'Install FitOps Lite on Desktop'
        : platform === 'android_chrome'
          ? 'Install FitOps Lite on Android'
          : t('pwa.installTitle');

  return (
    <>
      <button
        type="button"
        disabled={prompting}
        onClick={handleInstallClick}
        className={buttonClass}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{label || t('common.installApp')}</span>
      </button>

      <Modal open={showGuide} onClose={() => setShowGuide(false)} title={modalTitle} size="sm">
        {platform === 'ios_safari' && (
          <ol className="space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-2.5">
              <Share className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>1. {t('pwa.iosStep1')}</span>
            </li>
            <li>2. {t('pwa.iosStep2')}</li>
            <li>3. {t('pwa.iosStep3')}</li>
          </ol>
        )}

        {platform === 'ios_other' && (
          <p className="text-sm leading-relaxed text-slate-600">
            On iPhone/iPad, open FitOps Lite in <strong>Safari</strong>, tap the Share icon, then choose <strong>Add to Home Screen</strong>.
          </p>
        )}

        {platform === 'desktop_chromium' && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                Click the <strong>Install app</strong> icon on the right side of the Chrome/Edge address bar, or open the browser menu (<strong>⋮</strong>) and select <strong>Install FitOps Lite</strong>.
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Native one-click prompts require HTTPS (or localhost) with the built app served via <code>vite preview</code> or Docker/Nginx.
            </p>
          </div>
        )}

        {platform === 'android_chrome' && (
          <div className="flex items-start gap-2.5 text-sm text-slate-700">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p>
              Tap the browser menu (<strong>⋮</strong>) in Chrome and select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
          </div>
        )}

        {platform === 'unsupported' && (
          <p className="text-sm leading-relaxed text-slate-600">{t('pwa.unsupported')}</p>
        )}
      </Modal>
    </>
  );
}

export function SWUpdateToast() {
  const { t } = useTranslation();
  const [waitingWorker, setWaitingWorker] = useState(null);

  useEffect(() => {
    const onUpdate = (e) => setWaitingWorker(e.detail?.worker || null);
    window.addEventListener('fitops-sw-update', onUpdate);
    return () => window.removeEventListener('fitops-sw-update', onUpdate);
  }, []);

  if (!waitingWorker) return null;

  function applyUpdate() {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
    window.location.reload();
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-slate-950 px-4 py-3 text-xs text-white shadow-xl lg:bottom-6 lg:left-6 lg:right-auto">
      <span className="flex items-center gap-2">
        <RefreshCw className="h-4 w-4 text-emerald-400" />
        {t('common.updateAvailable')}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={applyUpdate}
          className="rounded-lg bg-emerald-500 px-3 py-1 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          {t('common.refreshNow')}
        </button>
        <button
          type="button"
          onClick={() => setWaitingWorker(null)}
          className="p-1 text-slate-400 hover:text-white"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
