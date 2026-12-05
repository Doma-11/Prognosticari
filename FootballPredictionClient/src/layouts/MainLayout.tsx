import { useEffect, useState } from 'react';
import { matchPath, Outlet, useLocation } from 'react-router-dom';

import {
    ACTIVE_TOURNAMENT_CHANGED,
    activeTournamentApi,
} from '../api/activeTournamentApi';
import type { ActiveTournament } from '../api/activeTournamentApi';
import { getApiErrorMessage } from '../api/apiError';
import InstallPrompt from '../components/InstallPrompt';
import Navbar from '../components/NavBar';
import {
    getTournamentTheme,
    TournamentThemeBanner,
} from '../components/TournamentTheme';
import useAuth from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import '../styles/layout.css';
import '../styles/tournament-themes.css';

export type ActiveTournamentState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; tournament: ActiveTournament };

export interface ActiveTournamentOutletContext {
    activeTournamentState: ActiveTournamentState;
    retryActiveTournament: () => void;
}

const routesWithoutThemeBanner = [
    '/tournaments',
    '/fixtures',
    '/leaderboards',
    '/stats',
    '/settings',
];

function AppShell({ userId }: { userId: number | undefined }) {
    const { pathname } = useLocation();
    const { preference } = useTheme();
    const [activeTournamentState, setActiveTournamentState] =
        useState<ActiveTournamentState>(
            userId === undefined
                ? {
                      status: 'ready',
                      tournament: { tournamentId: null, tournamentName: null },
                  }
                : { status: 'loading' }
        );
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (userId === undefined) {
            return;
        }

        let ignore = false;

        async function loadActiveTournament() {
            try {
                const tournament = await activeTournamentApi.getActive();

                if (!ignore) {
                    setActiveTournamentState({ status: 'ready', tournament });
                }
            } catch (error: unknown) {
                if (!ignore) {
                    setActiveTournamentState({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void loadActiveTournament();

        return () => {
            ignore = true;
        };
    }, [userId, attempt]);

    useEffect(() => {
        if (userId === undefined) {
            return;
        }

        function refreshAfterAdminSave() {
            setAttempt((value) => value + 1);
        }

        window.addEventListener(ACTIVE_TOURNAMENT_CHANGED, refreshAfterAdminSave);

        return () => {
            window.removeEventListener(ACTIVE_TOURNAMENT_CHANGED, refreshAfterAdminSave);
        };
    }, [userId]);

    function retryActiveTournament() {
        setActiveTournamentState({ status: 'loading' });
        setAttempt((value) => value + 1);
    }

    const activeTournament =
        activeTournamentState.status === 'ready'
            ? activeTournamentState.tournament
            : null;

    const theme =
        preference === 'tournament' &&
        activeTournament &&
        activeTournament.tournamentId !== null
            ? getTournamentTheme(
                  activeTournament.tournamentId,
                  activeTournament.competitionName
              )
            : undefined;

    const showThemeBanner =
        pathname !== '/' &&
        !routesWithoutThemeBanner.some((path) =>
            matchPath({ path, end: false }, pathname)
        );

    const outletContext: ActiveTournamentOutletContext = {
        activeTournamentState,
        retryActiveTournament,
    };

    return (
        <div className="main-layout" data-tournament-theme={theme?.key}>
            <Navbar />

            <main className="main-content">
                {theme && showThemeBanner && (
                    <TournamentThemeBanner key={theme.key} theme={theme} />
                )}
                <Outlet context={outletContext} />
            </main>
        </div>
    );
}

export default function MainLayout() {
    const { user } = useAuth();

    return (
        <>
            <AppShell key={user?.id ?? 'guest'} userId={user?.id} />
            <InstallPrompt signedIn={Boolean(user)} />
        </>
    );
}