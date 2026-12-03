import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { tournamentApi } from '../api/tournamentApi';
import useAuth from '../hooks/useAuth';
import type { TournamentResponse } from '../types/tournament';
import Button from './Button';
import Card from './Card';
import ErrorMessage from './ErrorMessage';
import Input from './Input';
import '../styles/tournament-invitation.css';

interface TournamentActionsProps {
    tournament: TournamentResponse;
    onUpdated: (tournament: TournamentResponse) => void;
}

export default function TournamentActions({
    tournament,
    onUpdated,
}: TournamentActionsProps) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [name, setName] = useState(tournament.name);
    const [startDate, setStartDate] = useState(tournament.startDate);
    const [endDate, setEndDate] = useState(tournament.endDate);
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!user) {
        return null;
    }

    const isOrganizer = user.id === tournament.createdByUserId;

    async function handleUpdate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        setError('');
        setSaved(false);

        const trimmedName = name.trim();

        if (!trimmedName) {
            setError('Enter a tournament name.');
            return;
        }

        setIsSubmitting(true);

        try {
            const updated = await tournamentApi.update(tournament.id, {
                name: trimmedName,
                startDate,
                endDate,
            });

            setName(updated.name);
            setStartDate(updated.startDate);
            setEndDate(updated.endDate);
            onUpdated(updated);
            setSaved(true);
        } catch (error: unknown) {
            setError(getApiErrorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    }

    async function handleLeave() {
        if (
            isSubmitting ||
            !window.confirm(`Leave "${tournament.name}"?`)
        ) {
            return;
        }

        setError('');
        setIsSubmitting(true);

        try {
            await tournamentApi.leave(tournament.id);
            navigate('/tournaments', { replace: true });
        } catch (error: unknown) {
            setError(getApiErrorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    }

    if (!isOrganizer) {
        return (
            <Card padding="large">
                <h2>Membership</h2>

                {error && <ErrorMessage message={error} />}

                <Button
                    type="button"
                    variant="danger"
                    onClick={handleLeave}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Leaving…' : 'Leave tournament'}
                </Button>
            </Card>
        );
    }

    return (
        <Card padding="large">
            <h2>Edit tournament</h2>

            {tournament.invitationCode && (
                <div className="tournament-invitation">
                    <strong>Invitation code</strong>
                    <code>{tournament.invitationCode}</code>
                </div>
            )}

            <form
                onSubmit={handleUpdate}
                style={{
                    display: 'grid',
                    gap: 'var(--spacing-md)',
                    maxWidth: '28rem',
                }}
            >
                {error && <ErrorMessage message={error} />}
                {saved && <p role="status">Tournament updated.</p>}

                <Input
                    id="edit-tournament-name"
                    label="Tournament name"
                    value={name}
                    onChange={(event) => {
                        setName(event.target.value);
                        setSaved(false);
                    }}
                    disabled={isSubmitting}
                    required
                />

                <Input
                    id="edit-tournament-start-date"
                    label="Start date"
                    type="date"
                    value={startDate}
                    onChange={(event) => {
                        setStartDate(event.target.value);
                        setSaved(false);
                    }}
                    disabled={isSubmitting}
                    required
                />

                <Input
                    id="edit-tournament-end-date"
                    label="End date"
                    type="date"
                    min={startDate}
                    value={endDate}
                    onChange={(event) => {
                        setEndDate(event.target.value);
                        setSaved(false);
                    }}
                    disabled={isSubmitting}
                    required
                />

                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Saving…' : 'Save changes'}
                </Button>
            </form>
        </Card>
    );
}