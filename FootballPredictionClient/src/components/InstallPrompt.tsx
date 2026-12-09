import { useCallback, useEffect, useState } from 'react';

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

        window.addEventListener('beforeinstallprompt', onInstallAvailable);
        window.addEventListener('appinstalled', onInstalled);
        window.addEventListener('prognosticari:registration-complete', onRegistrationComplete);

        return () => {
            window.removeEventListener('beforeinstallprompt', onInstallAvailable);
            window.removeEventListener('appinstalled', onInstalled);
            window.removeEventListener('prognosticari:registration-complete', onRegistrationComplete);
        };
    }, []);

    const install = useCallback(async () => {
        if (!installEvent) {
            setSource('settings');
            return;
        }

        setInstallEvent(null);
        setSource(null);

        try {
            await installEvent.prompt();
        } catch {
            setSource('settings');
        }
    }, [installEvent]);

    useEffect(() => {
        function onSettingsRequest() {
            if (signedIn && !installed) {
                void install();
            }
        }

        window.addEventListener('prognosticari:open-install', onSettingsRequest);
        return () => {
            window.removeEventListener('prognosticari:open-install', onSettingsRequest);
        };
    }, [install, installed, signedIn]);

    if (!signedIn || source === null || installed) {
        return null;
    }

    return (
        <aside className="install-prompt" aria-label="Install Prognosticari">
            <strong>Install Prognosticari</strong>

            {installEvent ? (
                <Button type="button" onClick={() => void install()}>
                    Install
                </Button>
            ) : (
                <p>
                    On iPhone or iPad, open Share → Add to Home Screen.
                    On other devices, open your browser menu and choose Install app
                    or Add to Home Screen.
                </p>
            )}

            <button type="button" onClick={() => setSource(null)}>
                Not now
            </button>
        </aside>
    );
}