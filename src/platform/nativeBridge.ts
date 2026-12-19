import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface LifecycleHandlers {
  onBackground: () => void;
  onForeground: () => void;
  /** Geri tuşu işlendiyse true döner. false dönerse Android'de uygulamadan çıkılır. */
  onBackButton: () => boolean;
}

class NativeBridge {
  public isNative(): boolean {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  public getPlatform(): string {
    try {
      return Capacitor.getPlatform();
    } catch {
      return 'web';
    }
  }

  public isOnline(): boolean {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine !== false;
  }

  public subscribeNetworkStatus(onChange: (online: boolean) => void): () => void {
    if (typeof window === 'undefined') {
      return () => {};
    }
    const handleOnline = () => onChange(true);
    const handleOffline = () => onChange(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }

  public configureStatusBar(): void {
    if (!this.isNative()) return;
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    if (this.getPlatform() === 'android') {
      void StatusBar.setBackgroundColor({ color: '#070B19' }).catch(() => {});
    }
  }

  public triggerHaptic(kind: 'light' | 'medium' | 'heavy', enabled: boolean): void {
    if (!enabled || typeof window === 'undefined') return;

    if (this.isNative()) {
      const style =
        kind === 'light'
          ? ImpactStyle.Light
          : kind === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Heavy;
      void Haptics.impact({ style }).catch(() => {});
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const duration = kind === 'light' ? 12 : kind === 'medium' ? 24 : 42;
      try {
        navigator.vibrate(duration);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  public async shareContent(params: {
    title: string;
    text: string;
    url?: string;
  }): Promise<'shared' | 'copied' | 'failed'> {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(params);
        return 'shared';
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return 'failed';
        }
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        const line = params.url ? `${params.text} ${params.url}` : params.text;
        await navigator.clipboard.writeText(line);
        return 'copied';
      } catch {
        return 'failed';
      }
    }

    return 'failed';
  }

  public registerLifecycleHandlers(handlers: LifecycleHandlers): () => void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return () => {};
    }

    const native = this.isNative();
    let lastBackMs = 0;
    const fireBack = () => {
      const now = Date.now();
      if (now - lastBackMs < 150) return;
      lastBackMs = now;
      const handled = handlers.onBackButton();
      if (!handled && native && this.getPlatform() === 'android') {
        void App.exitApp().catch(() => {});
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handlers.onBackground();
      } else if (document.visibilityState === 'visible') {
        handlers.onForeground();
      }
    };
    const handlePageHide = () => handlers.onBackground();
    const handlePageShow = () => handlers.onForeground();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    let disposed = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];
    const track = (promise: Promise<{ remove: () => Promise<void> }>) => {
      promise
        .then((handle) => {
          if (disposed) void handle.remove();
          else handles.push(handle);
        })
        .catch(() => {});
    };

    if (native) {
      track(
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) handlers.onForeground();
          else handlers.onBackground();
        }),
      );
      track(App.addListener('backButton', () => fireBack()));
    }

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      for (const handle of handles) {
        void handle.remove().catch(() => {});
      }
    };
  }
}

export const nativeBridge = new NativeBridge();
