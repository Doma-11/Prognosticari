import { useEffect, useState } from 'react';

import { getApiErrorMessage } from '../api/apiError';
import { tournamentApi } from '../api/tournamentApi';
import type { TournamentResponse } from '../types/tournament';
import Card from './Card';
import ErrorMessage from './ErrorMessage';
import LoadingSpinner from './LoadingSpinner';
import { Link } from 'react-router-dom';


type TournamentListState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'loaded'; tournaments: TournamentResponse[] };

export default function MyTournaments() {
    const [state, setState] = useState<TournamentListState>({
        status: 'loading',
    });
    const [requestVersion, setRequestVersion] = useState(0);

    useEffect(() => {
        let ignoreResult = false;

        async function loadTournaments() {
            try {
                const tournaments = await tournamentApi.getMyTournaments();

                if (!ignoreResult) {
                    setState({ status: 'loaded', tournaments });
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

        void loadTournaments();

        return () => {
            ignoreResult = true;
        };
    }, [requestVersion]);

    function retry() {
        setState({ status: 'loading' });
        setRequestVersion((version) => version + 1);
    }

    return (
        <Card padding="large">
            <h2>My tournaments</h2>

            {state.status === 'loading' && (
                <LoadingSpinner message="Loading your tournaments…" />
            )}

            {state.status === 'error' && (
                <ErrorMessage message={state.message} onRetry={retry} />
            )}

            {state.status === 'loaded' &&
                (state.tournaments.length === 0 ? (
                    <p>You haven’t joined any tournaments yet.</p>
                ) : (
                    <ul>
                        {state.tournaments.map((tournament) => (
                            <li key={tournament.id}>
                                <Link to={`/tournaments/${tournament.id}`}>
                                      <strong>{tournament.name}</strong></Link>
                                {' · '}
                                {tournament.participantCount}{' '}
                                {tournament.participantCount === 1
                                    ? 'participant'
                                    : 'participants'}
                            </li>
                        ))}
                    </ul>
                ))}
        </Card>
    );
}