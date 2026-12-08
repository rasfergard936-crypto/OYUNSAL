/**
 * Vanilla ES6+ PWA install prompt & offline connectivity manager.
 * - Captures beforeinstallprompt for Chromium/Android/Desktop installation
 * - Provides guided iOS Safari installation modal when on iPhone/iPad
 * - Auto-hides install triggers when already running in standalone mode
 * - Tracks navigator.onLine status and updates non-intrusive offline indicator
 */
export class PWAManager {
  constructor({ installButton, iosModal, iosCloseButton, offlineBanner, onUiClick } = {}) {
    this.installButton = installButton || null;
    this.iosModal = iosModal || null;
    this.iosCloseButton = iosCloseButton || null;
    this.offlineBanner = offlineBanner || null;
    this.onUiClick = onUiClick || null;

    this.deferredPrompt = null;
    this.isInstalled = this._detectStandalone();
    this.isIOS = this._detectIOS();

    this._onBeforeInstallPrompt = this._onBeforeInstallPrompt.bind(this);
    this._onAppInstalled = this._onAppInstalled.bind(this);
    this._onOnlineChange = this._onOnlineChange.bind(this);
    this._onInstallClick = this._onInstallClick.bind(this);
    this._onCloseIOSModal = this._onCloseIOSModal.bind(this);

    window.addEventListener('beforeinstallprompt', this._onBeforeInstallPrompt);
    window.addEventListener('appinstalled', this._onAppInstalled);
    window.addEventListener('online', this._onOnlineChange);
    window.addEventListener('offline', this._onOnlineChange);

    if (this.installButton) {
      this.installButton.addEventListener('click', this._onInstallClick);
    }
    if (this.iosCloseButton) {
      this.iosCloseButton.addEventListener('click', this._onCloseIOSModal);
    }

    this._syncInstallButton();
    this._onOnlineChange();
  }

  _detectStandalone() {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  _detectIOS() {
    if (typeof window === 'undefined') return false;
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  }

  _onBeforeInstallPrompt(event) {
    event.preventDefault();
    this.deferredPrompt = event;
    this._syncInstallButton();
  }

  _onAppInstalled() {
    this.isInstalled = true;
    this.deferredPrompt = null;
    this._syncInstallButton();
  }

  _syncInstallButton() {
    if (!this.installButton) return;
    if (this.isInstalled) {
      this.installButton.hidden = true;
      return;
    }

    const canPrompt = Boolean(this.deferredPrompt);
    this.installButton.hidden = !(canPrompt || this.isIOS);
  }

  async _onInstallClick(event) {
    event.preventDefault();
    if (event.currentTarget && typeof event.currentTarget.blur === 'function') {
      event.currentTarget.blur();
    }
    if (this.onUiClick) this.onUiClick();

    if (this.deferredPrompt) {
      await this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        this.isInstalled = true;
        this.deferredPrompt = null;
        this._syncInstallButton();
      }
      return;
    }

    if (this.isIOS && this.iosModal) {
      this.iosModal.hidden = false;
    }
  }

  _onCloseIOSModal(event) {
    event.preventDefault();
    if (this.onUiClick) this.onUiClick();
    if (this.iosModal) {
      this.iosModal.hidden = true;
    }
  }

  _onOnlineChange() {
    if (!this.offlineBanner) return;
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.offlineBanner.hidden = isOnline;
  }

  destroy() {
    window.removeEventListener('beforeinstallprompt', this._onBeforeInstallPrompt);
    window.removeEventListener('appinstalled', this._onAppInstalled);
    window.removeEventListener('online', this._onOnlineChange);
    window.removeEventListener('offline', this._onOnlineChange);
    if (this.installButton) {
      this.installButton.removeEventListener('click', this._onInstallClick);
    }
    if (this.iosCloseButton) {
      this.iosCloseButton.removeEventListener('click', this._onCloseIOSModal);
    }
  }
}
