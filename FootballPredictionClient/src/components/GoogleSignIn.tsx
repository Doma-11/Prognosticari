import { useEffect, useRef, useState } from 'react';

import { getApiErrorMessage } from '../api/apiError';
import useAuth from '../hooks/useAuth';
import ErrorMessage from './ErrorMessage';

interface GoogleIdentity {
    initialize(config: {
        client_id: string;
        callback: (response: { credential: string }) => void;
    }): void;
    renderButton(container: HTMLElement, options: {
        theme: 'outline';
        size: 'large';
        text: 'continue_with';
    }): void;
}

interface GoogleSignInProps {
    disabled: boolean;
    onPendingChange: (pending: boolean) => void;
}

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
let identityPromise: Promise<GoogleIdentity> | undefined;

function loadGoogleIdentity(): Promise<GoogleIdentity> {
    identityPromise ??= new Promise<GoogleIdentity>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;

        script.onload = () => {
            const googleWindow = window as Window & {
                google?: { accounts: { id: GoogleIdentity } };
            };
            const identity = googleWindow.google?.accounts.id;

            if (identity) {
                resolve(identity);
            } else {
                reject(new Error('Google Identity Services is unavailable.'));
            }
        };

        script.onerror = () => reject(new Error('Google Identity Services failed to load.'));
        document.head.append(script);
    });

    return identityPromise;
}

export default function GoogleSignIn({
    disabled,
    onPendingChange,
}: GoogleSignInProps) {
    const { googleLogin } = useAuth();
    const container = useRef<HTMLDivElement>(null);
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);

    useEffect(() => {
        const button = container.current;
        if (!clientId || !button) {
            return;
        }

        let active = true;
        let submitting = false;

        loadGoogleIdentity().then((identity) => {
            if (!active) {
                return;
            }

            identity.initialize({
                client_id: clientId,
                callback: async ({ credential }) => {
                    if (!active || submitting || button.inert) {
                        return;
                    }

                    submitting = true;
                    setError('');
                    setPending(true);
                    onPendingChange(true);

                    try {
                        await googleLogin({ idToken: credential });
                    } catch (error: unknown) {
                        if (active) {
                            setError(getApiErrorMessage(error));
                        }
                    } finally {
                        submitting = false;
                        if (active) {
                            setPending(false);
                            onPendingChange(false);
                        }
                    }
                },
            });

            identity.renderButton(button, {
                theme: 'outline',
                size: 'large',
                text: 'continue_with',
            });
        }).catch(() => {
            if (active) {
                setError('Google sign-in is unavailable. Try reloading the page.');
            }
        });

        return () => {
            active = false;
            button.replaceChildren();
        };
    }, [googleLogin, onPendingChange]);

    if (!clientId) {
        return null;
    }

    return (
        <div style={{ marginTop: 'var(--spacing-md)' }}>
            <div ref={container} inert={disabled || pending} />
            {pending && <p role="status">Signing in with Google…</p>}
            {error && <ErrorMessage message={error} />}
        </div>
    );
}