import { useState } from 'react';

import Button from './Button';
import '../styles/tournament-invitation.css';

export default function TournamentInvite({ name, code }: { name: string; code: string }) {
    const [status, setStatus] = useState('');

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(code);
            setStatus('Invite code copied.');
        } catch {
            setStatus('Select and copy the invite code above.');
        }
    }

    async function shareInvite() {
        try {
            await navigator.share({
                title: name,
                text: `Join ${name} on Prognosticari with invite code ${code}.`,
                url: new URL('/settings', window.location.origin).href,
            });
            setStatus('');
        } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError')) {
                setStatus('Sharing failed. You can copy the invite code instead.');
            }
        }
    }

    return (
        <div className="tournament-invitation">
            <strong>Invitation code</strong>
            <code>{code}</code>
            <div className="tournament-invitation-actions">
                <Button type="button" variant="secondary" onClick={() => void copyCode()}>
                    Copy invite code
                </Button>
                {typeof navigator.share === 'function' && (
                    <Button type="button" variant="secondary" onClick={() => void shareInvite()}>
                        Share invite
                    </Button>
                )}
            </div>
            {status && <p role="status">{status}</p>}
        </div>
    );
}