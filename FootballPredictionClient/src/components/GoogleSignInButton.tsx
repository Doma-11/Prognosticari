import { useEffect, useRef, useState } from 'react';

interface GoogleIdentity {
    initialize: (options: {
        client_id: string;
        ux_mode: 'popup';
        callback: (response: { credential: string }) => void;
    }) => void;
    renderButton: (
        container: HTMLElement,
        options: {
            type: 'standard';
            theme: 'outline';
            shape: 'pill';
            size: 'large';
            text: 'continue_with';
        }
    ) => void;
}

interface GoogleSignInButtonProps {
    onCredential: (idToken: string) => void;
    disabled: boolean;
}

const scriptUrl = 'https://accounts.google.com/gsi/client';
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

let identityPromise: Promise<GoogleIdentity> | undefined;

function getGoogleIdentity() {
    const googleWindow = window as Window & {
        google?: { accounts?: { id?: GoogleIdentity } };
    };

    return googleWindow.google?.accounts?.id;
}

function loadGoogleIdentity(): Promise<GoogleIdentity> {
    const identity = getGoogleIdentity();

    if (identity) {
        return Promise.resolve(identity);
    }

    if (!identityPromise) {
        identityPromise = new Promise<GoogleIdentity>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = scriptUrl;
            script.async = true;

            function fail() {
                script.remove();
                reject(new Error('Google sign-in could not be loaded.'));
            }

            script.addEventListener('load', () => {
                const loadedIdentity = getGoogleIdentity();

                if (loadedIdentity) {
                    resolve(loadedIdentity);
                } else {
                    fail();
                }
            }, { once: true });

            script.addEventListener('error', fail, { once: true });
            document.head.appendChild(script);
        }).catch((error: unknown) => {
            identityPromise = undefined;
            throw error;
        });
    }

    return identityPromise;
}

export default function GoogleSignInButton({
    onCredential,
    disabled,
}: GoogleSignInButtonProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const credentialHandler = useRef(onCredential);
    const [scriptFailed, setScriptFailed] = useState(false);

    useEffect(() => {
        credentialHandler.current = onCredential;
    }, [onCredential]);

    useEffect(() => {
        const container = containerRef.current;

        if (!clientId || !container) {
            return;
        }

        const configuredClientId = clientId;
        let active = true;

        void loadGoogleIdentity()
            .then((identity) => {
                if (!active) {
                    return;
                }

                identity.initialize({
                    client_id: configuredClientId,
                    ux_mode: 'popup',
                    callback: ({ credential }) => {
                        if (active && credential) {
                            credentialHandler.current(credential);
                        }
                    },
                });

                identity.renderButton(container, {
                    type: 'standard',
                    theme: 'outline',
                    shape: 'pill',
                    size: 'large',
                    text: 'continue_with',
                });
            })
            .catch(() => {
                if (active) {
                    setScriptFailed(true);
                }
            });

        return () => {
            active = false;
            container.replaceChildren();
        };
    }, []);

    if (!clientId) {
        return null;
    }

    if (scriptFailed) {
        return <p role="status">Google sign-in is unavailable. Try reloading the page.</p>;
    }

    return (
        <div
            ref={containerRef}
            inert={disabled}
            style={{ minHeight: 40 }}
        />
    );
}