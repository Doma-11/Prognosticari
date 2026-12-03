import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { tournamentApi } from '../api/tournamentApi';
import type { ActiveTournamentOutletContext } from '../layouts/MainLayout';
import type { TournamentResponse } from '../types/tournament';

type MembershipState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; tournaments: TournamentResponse[] };

type TournamentState = MembershipState | { status: 'no-tournament' };

export default function useJoinedActiveTournament(): {
    state: TournamentState;
    retry: () => void;
    activeTournament: TournamentResponse | undefined;
} {
    const { activeTournamentState, retryActiveTournament } =
        useOutletContext<ActiveTournamentOutletContext>();

    const tournamentId =
        activeTournamentState.status === 'ready'
            ? activeTournamentState.tournament.tournamentId
            : null;

    const [memberships, setMemberships] =
        useState<MembershipState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (tournamentId === null) {
            return;
        }

        let ignoreResult = false;

        async function loadMemberships() {
            try {
                const tournaments = await tournamentApi.getMyTournaments();

                if (!ignoreResult) {
                    setMemberships({ status: 'ready', tournaments });
                }
            } catch (error: unknown) {
                if (!ignoreResult) {
                    setMemberships({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void loadMemberships();

        return () => {
            ignoreResult = true;
        };
    }, [tournamentId, attempt]);

    function retryMemberships() {
        setMemberships({ status: 'loading' });
        setAttempt((value) => value + 1);
    }

    if (activeTournamentState.status !== 'ready') {
        return {
            state: activeTournamentState,
            retry: retryActiveTournament,
            activeTournament: undefined,
        };
    }

    if (tournamentId === null) {
        return {
            state: { status: 'no-tournament' },
            retry: retryActiveTournament,
            activeTournament: undefined,
        };
    }

    const activeTournament =
        memberships.status === 'ready'
            ? memberships.tournaments.find(
                  (tournament) => tournament.id === tournamentId
              )
            : undefined;

    return {
        state: memberships,
        retry: retryMemberships,
        activeTournament,
    };
}