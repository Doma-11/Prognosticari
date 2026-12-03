import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { tournamentApi } from '../api/tournamentApi';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import TournamentActions from '../components/TournamentActions';
import type {
    TournamentParticipantResponse,
    TournamentResponse,
} from '../types/tournament';

type DetailsState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | {
          status: 'loaded';
          tournament: TournamentResponse;
          participants: TournamentParticipantResponse[];
      };

function TournamentDetails({ tournamentId }: { tournamentId: number }) {
    const [state, setState] = useState<DetailsState>({ status: 'loading' });
    const [loadAttempt, setLoadAttempt] = useState(0);

    useEffect(() => {
        let ignoreResult = false;

        async function loadDetails() {
            try {
                const tournament = await tournamentApi.getById(tournamentId);

                if (ignoreResult) {
                    return;
                }

                const participants =
                    await tournamentApi.getParticipants(tournamentId);

                if (!ignoreResult) {
                    setState({ status: 'loaded', tournament, participants });
                }
            } catch (error: unknown) {
                if (!ignoreResult) {
                    setState({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void loadDetails();

        return () => {
            ignoreResult = true;
        };
    }, [tournamentId, loadAttempt]);

    function retry() {
        setState({ status: 'loading' });
        setLoadAttempt((attempt) => attempt + 1);
    }

    function handleTournamentUpdated(updatedTournament: TournamentResponse) {
        setState((current) => {
            if (current.status !== 'loaded') {
                return current;
            }

            return { ...current, tournament: updatedTournament };
        });
    }

    if (state.status === 'loading') {
        return <LoadingSpinner message="Loading tournament…" />;
    }

    if (state.status === 'error') {
        return <ErrorMessage message={state.message} onRetry={retry} />;
    }

    const { tournament, participants } = state;

    return (
        <>
            <Card padding="large">
                <h1>{tournament.name}</h1>

                <dl>
                    <dt>Start date</dt>
                    <dd>
                        <time dateTime={tournament.startDate}>
                            {tournament.startDate}
                        </time>
                    </dd>

                    <dt>End date</dt>
                    <dd>
                        <time dateTime={tournament.endDate}>
                            {tournament.endDate}
                        </time>
                    </dd>
                </dl>
            </Card>

            <Card padding="large">
                <h2>Participants ({participants.length})</h2>

                {participants.length === 0 ? (
                    <p>No participants yet.</p>
                ) : (
                    <ul>
                        {participants.map((participant) => (
                            <li key={participant.userId}>
                                {participant.userName}
                                {participant.userId === tournament.createdByUserId &&
                                    ' (Organizer)'}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <TournamentActions
                tournament={tournament}
                onUpdated={handleTournamentUpdated}
            />
        </>
    );
}

export default function TournamentDetailsPage() {
    const { id } = useParams();
    const tournamentId = Number(id);
    const validId =
        /^\d+$/.test(id ?? '') &&
        Number.isSafeInteger(tournamentId) &&
        tournamentId > 0 &&
        tournamentId <= 2_147_483_647;

    return (
        <div style={{ display: 'grid', gap: 'var(--spacing-lg)' }}>
            <div>
                <Link to="/tournaments">Back to tournaments</Link>
            </div>

            {validId ? (
                <TournamentDetails
                    key={tournamentId}
                    tournamentId={tournamentId}
                />
            ) : (
                <ErrorMessage message="Invalid tournament ID." />
            )}
        </div>
    );
}