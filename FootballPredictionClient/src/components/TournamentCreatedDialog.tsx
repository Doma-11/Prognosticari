import { useEffect, useRef } from 'react';

import Button from './Button';
import '../styles/tournament-invitation.css';

interface TournamentCreatedDialogProps {
    name: string;
    leagueName: string;
    seasonName: string;
    startDate: string;
    endDate: string;
    invitationCode: string;
    onClose: () => void;
}

export default function TournamentCreatedDialog({
    name,
    leagueName,
    seasonName,
    startDate,
    endDate,
    invitationCode,
    onClose,
}: TournamentCreatedDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className="tournament-created-dialog"
            aria-labelledby="tournament-created-heading"
            onClose={onClose}
        >
            <h2 id="tournament-created-heading">Tournament created</h2>

            <dl>
                <dt>Tournament</dt>
                <dd>{name}</dd>

                <dt>League and season</dt>
                <dd>{leagueName} · {seasonName}</dd>

                <dt>Dates</dt>
                <dd>
                    <time dateTime={startDate}>{startDate}</time>
                    {' to '}
                    <time dateTime={endDate}>{endDate}</time>
                </dd>
            </dl>

            <div className="tournament-invitation">
                <strong>Invitation code</strong>
                <code>{invitationCode}</code>
            </div>

            <form method="dialog">
                <Button type="submit" fullWidth>Done</Button>
            </form>
        </dialog>
    );
}