import { useEffect, useState } from 'react';

import Button from './Button';
import '../styles/install-prompt.css';

interface InstallEvent extends Event {
    prompt(): Promise<unknown>;
}

export default function InstallPrompt({ signedIn }: { signedIn: boolean }) {
    const [source, setSource] = useState<'registration' | 'settings' | null>(null);
    const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
    const [installed, setInstalled] = useState(() =>
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );

    useEffect(() => {
        function onInstallAvailable(event: Event) {
            event.preventDefault();
            setInstallEvent(event as InstallEvent);
        }

        function onInstalled() {
            setInstalled(true);
            setSource(null);
            setInstallEvent(null);
        }

        function onRegistrationComplete() {
            setSource('registration');
        }

        function onSettingsRequest() {
            setSource('settings');
        }

        window.addEventListener('beforeinstallprompt', onInstallAvailable);
        window.addEventListener('appinstalled', onInstalled);
        window.addEventListener('prognosticari:registration-complete', onRegistrationComplete);
        window.addEventListener('prognosticari:open-install', onSettingsRequest);

        return () => {
            window.removeEventListener('beforeinstallprompt', onInstallAvailable);
            window.removeEventListener('appinstalled', onInstalled);
            window.removeEventListener('prognosticari:registration-complete', onRegistrationComplete);
            window.removeEventListener('prognosticari:open-install', onSettingsRequest);
        };
    }, []);

    async function install() {
        if (!installEvent) {
            return;
        }

        setInstallEvent(null);

        try {
            await installEvent.prompt();
        } catch {
            // The browser's install menu remains available.
        }
    }

    if (!signedIn || source === null || (installed && source === 'registration')) {
        return null;
    }

    return (
        <aside className="install-prompt" aria-label="Install Prognosticari">
            <strong>Install Prognosticari</strong>

            {installed ? (
                <p>Prognosticari is installed.</p>
            ) : installEvent ? (
                <Button type="button" onClick={() => void install()}>
                    Install
                </Button>
            ) : (
                <p>
                    In your browser menu, choose Install app or Add to Home Screen.
                    On Safari, open Share → Add to Home Screen.
                </p>
            )}

            <button type="button" onClick={() => setSource(null)}>
                Not now
            </button>
        </aside>
    );
}