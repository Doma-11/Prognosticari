import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

import { getApiErrorMessage } from '../api/apiError';
import { seasonApi } from '../api/seasonApi';
import type { SeasonOption } from '../api/seasonApi';
import { tournamentApi } from '../api/tournamentApi';
import type { CreatedTournamentResponse } from '../types/tournament';
import Button from './Button';
import Card from './Card';
import ErrorMessage from './ErrorMessage';
import Input from './Input';
import LoadingSpinner from './LoadingSpinner';
import TournamentCreatedDialog from './TournamentCreatedDialog';

interface CreateTournamentFormProps {
    onCreated: () => void;
}

type SeasonListState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'loaded'; seasons: SeasonOption[] };

type CreatedTournamentDetails = CreatedTournamentResponse & {
    leagueName: string;
    seasonName: string;
    startDate: string;
    endDate: string;
};

export default function CreateTournamentForm({
    onCreated,
}: CreateTournamentFormProps) {
    const [seasonList, setSeasonList] = useState<SeasonListState>({
        status: 'loading',
    });
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [seasonId, setSeasonId] = useState('');
    const [name, setName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [error, setError] = useState('');
    const [created, setCreated] = useState<CreatedTournamentDetails | null>(
        null
    );
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        let ignoreResult = false;

        async function loadSeasons() {
            try {
                const seasons = await seasonApi.getSeasons();

                if (!ignoreResult) {
                    setSeasonList({ status: 'loaded', seasons });
                }
            } catch (error: unknown) {
                if (!ignoreResult) {
                    setSeasonList({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void loadSeasons();

        return () => {
            ignoreResult = true;
        };
    }, [loadAttempt]);

    const seasons = seasonList.status === 'loaded' ? seasonList.seasons : [];
    const selectedSeason = seasons.find(
        (season) => String(season.id) === seasonId
    );

    function retrySeasons() {
        setSeasonList({ status: 'loading' });
        setLoadAttempt((attempt) => attempt + 1);
    }

    async function handleCreate(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting || !selectedSeason) {
            return;
        }

        const trimmedName = name.trim();
        setError('');

        if (!trimmedName) {
            setError('Enter a tournament name.');
            return;
        }

        setIsSubmitting(true);

        try {
            const tournament = await tournamentApi.create({
                name: trimmedName,
                seasonId: selectedSeason.id,
                startDate,
                endDate,
            });

            setCreated({
                ...tournament,
                leagueName: selectedSeason.leagueName,
                seasonName: selectedSeason.name,
                startDate,
                endDate,
            });

            setName('');
            setStartDate('');
            setEndDate('');
            onCreated();
        } catch (error: unknown) {
            setError(getApiErrorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <Card padding="large">
            <h2>Create a tournament</h2>

            {seasonList.status === 'loading' && (
                <LoadingSpinner message="Loading seasons…" />
            )}

            {seasonList.status === 'error' && (
                <ErrorMessage
                    message={seasonList.message}
                    onRetry={retrySeasons}
                />
            )}

            {seasonList.status === 'loaded' && seasons.length === 0 && (
                <p>No seasons are available yet.</p>
            )}

            {created && (
                <TournamentCreatedDialog
                    name={created.name}
                    leagueName={created.leagueName}
                    seasonName={created.seasonName}
                    startDate={created.startDate}
                    endDate={created.endDate}
                    invitationCode={created.invitationCode}
                    onClose={() => setCreated(null)}
                />
            )}

            {seasons.length > 0 && (
                <form
                    onSubmit={handleCreate}
                    style={{
                        display: 'grid',
                        gap: 'var(--spacing-md)',
                        maxWidth: '28rem',
                    }}
                >
                    {error && <ErrorMessage message={error} />}

                    <Input
                        id="create-tournament-name"
                        label="Tournament name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        disabled={isSubmitting}
                        required
                    />

                    <label htmlFor="create-tournament-season">Season</label>
                    <select
                        id="create-tournament-season"
                        value={seasonId}
                        onChange={(event) => {
                            setSeasonId(event.target.value);
                            setStartDate('');
                            setEndDate('');
                        }}
                        disabled={isSubmitting}
                        required
                    >
                        <option value="">Select a season</option>

                        {seasons.map((season) => (
                            <option key={season.id} value={season.id}>
                                {season.leagueName} — {season.name}
                            </option>
                        ))}
                    </select>

                    <Input
                        id="create-tournament-start-date"
                        label="Start date"
                        type="date"
                        min={selectedSeason?.startDate}
                        max={selectedSeason?.endDate}
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        disabled={!selectedSeason || isSubmitting}
                        required
                    />

                    <Input
                        id="create-tournament-end-date"
                        label="End date"
                        type="date"
                        min={startDate || selectedSeason?.startDate}
                        max={selectedSeason?.endDate}
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        disabled={!selectedSeason || isSubmitting}
                        required
                    />

                    <Button
                        type="submit"
                        disabled={!selectedSeason || isSubmitting}
                    >
                        {isSubmitting ? 'Creating…' : 'Create tournament'}
                    </Button>
                </form>
            )}
        </Card>
    );
}