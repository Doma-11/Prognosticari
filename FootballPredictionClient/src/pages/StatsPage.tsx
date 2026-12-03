import { Link, useSearchParams } from 'react-router-dom';

import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import TournamentStatsDashboard from '../components/TournamentStatsDashboard';
import useAuth from '../hooks/useAuth';
import useJoinedActiveTournament from '../hooks/useJoinedActiveTournament';
import { getStatsPeriod } from '../utils/tournamentStats';

export default function StatsPage() {
    const { user } = useAuth();
    const { state, retry, activeTournament } = useJoinedActiveTournament();
    const [searchParams, setSearchParams] = useSearchParams();
    const period = getStatsPeriod(searchParams.get('period'));

    if (!user) {
        return null;
    }

    if (state.status === 'loading') {
        return <LoadingSpinner message="Loading the active tournament…" />;
    }

    if (state.status === 'error') {
        return <ErrorMessage message={state.message} onRetry={retry} />;
    }

    if (!activeTournament) {
        return (
            <Card padding="large" className="page">
                <h1>My stats</h1>
                {state.status === 'no-tournament' ? (
                    <p>No active tournament has been selected.</p>
                ) : (
                    <Link to="/settings">Enter an invitation code in Settings</Link>
                )}
            </Card>
        );
    }

    return (
        <TournamentStatsDashboard
            key={`${activeTournament.id}:${user.id}`}
            tournamentId={activeTournament.id}
            tournamentName={activeTournament.name}
            viewerId={user.id}
            subjectId={user.id}
            subjectName={user.userName}
            period={period}
            onPeriodChange={(next) => setSearchParams({ period: next })}
        />
    );
}