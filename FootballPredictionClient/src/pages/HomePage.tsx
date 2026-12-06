import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { competitionApi } from '../api/competitionApi';
import { predictionApi } from '../api/predictionApi';
import { tournamentApi } from '../api/tournamentApi';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import FixturePrediction from '../components/FixturePrediction';
import HomeResults from '../components/HomeResults';
import useAuth from '../hooks/useAuth';
import type { ActiveTournamentOutletContext } from '../layouts/MainLayout';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import type {
    TournamentParticipantResponse,
    TournamentResponse,
} from '../types/tournament';
import '../styles/home.css';
import '../styles/competition.css';
import '../styles/home-loading.css';
import '../styles/home-prediction.css';
import '../styles/home-standings.css';

const slideDurationMs = 180;
const showPredictionNavigation = false;

const shortDayFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
});

const fullDayFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
});

const ordinalRules = new Intl.PluralRules('en', { type: 'ordinal' });
const ordinalSuffixes = { one: 'st', two: 'nd', few: 'rd', other: 'th' };

const tealPointsStyle = {
    color: '#99f6e4',
    backgroundColor: '#0f4440',
    boxShadow: 'inset 0 0 0 1px #2dd4bf',
};

type LoadState<T> =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: T };

type Direction = 'next' | 'previous';

type Slide =
    | 'idle'
    | 'leave-next'
    | 'enter-next'
    | 'leave-previous'
    | 'enter-previous';

interface DailyPoints {
    date: Date;
    points: number | null;
}

function getOrdinalSuffix(rank: number) {
    const category = ordinalRules.select(rank);
    return ordinalSuffixes[category as keyof typeof ordinalSuffixes] ?? 'th';
}

function useHomeData<T>(id: number, load: (id: number) => Promise<T>) {
    const [state, setState] = useState<LoadState<T>>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let ignore = false;

        async function run() {
            try {
                const data = await load(id);

                if (!ignore) {
                    setState({ status: 'ready', data });
                }
            } catch (error: unknown) {
                if (!ignore) {
                    setState({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void run();

        return () => {
            ignore = true;
        };
    }, [id, load, attempt]);

    function retry() {
        setState({ status: 'loading' });
        setAttempt((value) => value + 1);
    }

    return { state, retry };
}

async function loadFixturesAndPicks(tournamentId: number) {
    const [matches, predictions] = await Promise.all([
        predictionApi.getTournamentMatches(tournamentId),
        predictionApi.getMyPredictions(tournamentId),
    ]);

    return { matches, predictions };
}

function getRecentDays(
    matches: TournamentMatch[],
    picksByMatch: ReadonlyMap<number, PredictionResponse>
): DailyPoints[] {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = Array.from({ length: 5 }, (_, offset): DailyPoints => {
        const date = new Date(today);
        date.setDate(today.getDate() - (4 - offset));
        return { date, points: null };
    });

    const daysByDate = new Map(
        days.map((day) => [day.date.toDateString(), day])
    );

    for (const match of matches) {
        const points = picksByMatch.get(match.id)?.pointsAwarded;

        if (match.status !== 'Finished' || points === null || points === undefined) {
            continue;
        }

        const day = daysByDate.get(new Date(match.matchDate).toDateString());

        if (day) {
            day.points = (day.points ?? 0) + points;
        }
    }

    return days;
}

function pointsTone(points: number | null) {
    if (points === 1) return 'red';
    if (points === 2) return 'yellow';
    if (points === 3 || points === 4) return 'green';
    return 'neutral';
}

function HomeSkeleton({
    label,
    kind = 'compact',
}: {
    label: string;
    kind?: 'compact' | 'prediction';
}) {
    return (
        <Card padding="large" className={`home-skeleton home-skeleton--${kind}`}>
            <span className="home-sr-only" role="status">{label}</span>
            <div className="home-skeleton-line" aria-hidden="true" />
            <div className="home-skeleton-body" aria-hidden="true" />
        </Card>
    );
}

function PredictionQueue({
    tournamentId,
    competitionName,
    matches,
    upcoming,
    picksByMatch,
    onSaved,
}: {
    tournamentId: number;
    competitionName: string | null;
    matches: TournamentMatch[];
    upcoming: TournamentMatch[];
    picksByMatch: ReadonlyMap<number, PredictionResponse>;
    onSaved: (prediction: PredictionResponse) => void;
}) {
    const [activeId, setActiveId] = useState<number | null>(null);
    const [outgoingMatch, setOutgoingMatch] = useState<TournamentMatch | null>(null);
    const [slide, setSlide] = useState<Slide>('idle');
    const [preparedPick, setPreparedPick] = useState<PredictionResponse | null>(null);
    const [announcement, setAnnouncement] = useState('');
    const timer = useRef<number | null>(null);
    const queueRegion = useRef<HTMLDivElement>(null);

    useEffect(() => {
        return () => {
            if (timer.current !== null) {
                window.clearTimeout(timer.current);
            }
        };
    }, []);

    const pending = upcoming.filter((match) => !picksByMatch.has(match.id));
    const selectedMatch = pending.find((match) => match.id === activeId) ?? pending[0];
    const visibleMatch = outgoingMatch ?? selectedMatch;
    const index = pending.findIndex((match) => match.id === selectedMatch?.id);
    const previous = index > 0 ? pending[index - 1] : undefined;
    const next = index >= 0 ? pending[index + 1] : undefined;

    const competition = competitionName?.trim().toLowerCase();
    const cardTheme = competition === 'premier league'
        ? 'premier-league'
        : competition === 'uefa champions league' || competition === 'champions league'
            ? 'champions-league'
            : undefined;
    const leagueLabel = cardTheme === 'champions-league'
        ? 'Champions League'
        : competitionName;

    const isLeaving = slide === 'leave-next' || slide === 'leave-previous';

    const previewIsReady =
        preparedPick !== null &&
        pending.length === 1 &&
        preparedPick.matchId === selectedMatch?.id;

    const displayPicks = new Map(picksByMatch);

    if (previewIsReady && preparedPick) {
        displayPicks.set(preparedPick.matchId, preparedPick);
    }

    const isFinalSlide = isLeaving && pending.length === 0;
    const mountCaughtUpCard = !visibleMatch || previewIsReady || isFinalSlide;

    function moveTo(matchId: number | null, direction: Direction) {
        if (timer.current !== null) {
            return;
        }

        queueRegion.current?.focus({ preventScroll: true });

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setActiveId(matchId);
            return;
        }

        setOutgoingMatch(visibleMatch ?? null);
        setSlide(direction === 'next' ? 'leave-next' : 'leave-previous');

        timer.current = window.setTimeout(() => {
            timer.current = null;
            setActiveId(matchId);
            setOutgoingMatch(null);
            setSlide(direction === 'next' ? 'enter-next' : 'enter-previous');
        }, slideDurationMs);
    }

    function handleAutoSaved(pick: PredictionResponse) {
        if (pending.length === 1 && pick.matchId === selectedMatch?.id) {
            setPreparedPick(pick);
        }
    }

    function handleSaved(saved: PredictionResponse) {
        const remaining = pending.filter((match) => match.id !== saved.matchId);
        const nextMatch = next ?? remaining[0];

        onSaved(saved);
        setPreparedPick(null);
        setAnnouncement(
            nextMatch ? 'Prediction saved.' : 'Prediction saved. You’re all caught up.'
        );
        moveTo(nextMatch?.id ?? null, 'next');
    }

    return (
        <div className="home-prediction-slot" ref={queueRegion} tabIndex={-1}>
            <span className="home-sr-only" role="status">{announcement}</span>

            {visibleMatch && (
                <div className="home-section-heading">
                    <h2>Next prediction</h2>

                    {pending.length > 0 && (
                        <span className="home-pick-count">
                            {pending.length} {pending.length === 1 ? 'pick' : 'picks'} left
                        </span>
                    )}
                </div>
            )}

            <div className="home-prediction-carousel">
                <div className="home-prediction-slide" data-slide={slide} inert={isLeaving}>
                    {visibleMatch && (
                        <Card
                            padding="large"
                            className="home-panel home-queue home-prediction-card"
                            data-competition={cardTheme}
                        >
                            {leagueLabel && (
                                <p className="home-prediction-competition">{leagueLabel}</p>
                            )}

                            <FixturePrediction
                                key={visibleMatch.id}
                                layout="home"
                                tournamentId={tournamentId}
                                match={visibleMatch}
                                initialPrediction={picksByMatch.get(visibleMatch.id)}
                                onSaved={handleSaved}
                                onAutoSaved={handleAutoSaved}
                                onPrevious={
                                    showPredictionNavigation && previous
                                        ? () => moveTo(previous.id, 'previous')
                                        : undefined
                                }
                                onSkip={
                                    showPredictionNavigation && next
                                        ? () => moveTo(next.id, 'next')
                                        : undefined
                                }
                            />
                        </Card>
                    )}

                    {mountCaughtUpCard && (
                        <div hidden={Boolean(visibleMatch)}>
                            <HomeResults
                                tournamentId={tournamentId}
                                matches={matches}
                                picksByMatch={displayPicks}
                                mode="caught-up"
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function HomeStandings({
    participants,
    tournamentId,
    userId,
    recentDays,
}: {
    participants: TournamentParticipantResponse[];
    tournamentId: number;
    userId: number;
    recentDays: DailyPoints[] | undefined;
}) {
    const playerIndex = participants.findIndex((player) => player.userId === userId);
    const currentPlayer = participants[playerIndex];
    const previewStart = Math.max(0, Math.min(playerIndex - 1, participants.length - 3));
    const preview = participants.slice(previewStart, previewStart + 3);

    function getRank(points: number) {
        return participants.findIndex((player) => player.totalPoints === points) + 1;
    }

    const currentRank = currentPlayer ? getRank(currentPlayer.totalPoints) : null;

    return (
        <>
            <Card padding="large" className="home-panel home-personal-standing home-data-ready">
                <h2>Your standing</h2>

                {currentPlayer && currentRank !== null ? (
                    <>
                        <div className="home-standing-summary">
                            <p className="home-standing-position">
                                <strong>
                                    {currentRank}
                                    <sup
                                        style={{
                                            fontSize: '0.36em',
                                            lineHeight: 0,
                                            marginInlineStart: '0.14em',
                                            letterSpacing: 0,
                                        }}
                                    >
                                        {getOrdinalSuffix(currentRank)}
                                    </sup>
                                </strong>

                                <span className="home-standing-player-count">
                                    of {participants.length} players
                                </span>
                            </p>

                            <p className="home-standing-points">
                                {currentPlayer.totalPoints}{' '}
                                {currentPlayer.totalPoints === 1 ? 'point' : 'points'}
                            </p>
                        </div>

                        {recentDays && (
                            <div className="home-recent-picks">
                                <h3>Last 5 days</h3>

                                <ol className="home-recent-picks-list">
                                    {recentDays.map(({ date, points }) => (
                                        <li key={date.getTime()}>
                                            <span aria-hidden="true">
                                                {shortDayFormatter.format(date)}
                                            </span>

                                            <span className="home-sr-only">
                                                {fullDayFormatter.format(date)}:{' '}
                                                {points === null ? 'no scored picks' : `${points} points`}
                                            </span>

                                            <strong
                                                className={`home-day-points home-day-points--${pointsTone(points)}`}
                                                style={
                                                    points !== null && points >= 5
                                                        ? tealPointsStyle
                                                        : undefined
                                                }
                                                aria-hidden="true"
                                            >
                                                {points ?? '—'}
                                            </strong>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        )}
                    </>
                ) : (
                    <p className="home-muted">Your standing is unavailable.</p>
                )}
            </Card>

            <Card padding="large" className="home-panel home-standings-preview home-data-ready">
                <h2>
                    <Link
                        to={`/leaderboards?tournament=${tournamentId}`}
                        className="home-section-link"
                    >
                        Standings <ArrowRight size={20} aria-hidden="true" />
                    </Link>
                </h2>

                {preview.length === 0 ? (
                    <p className="home-muted">No participants yet.</p>
                ) : (
                    <ul className="home-standings-list">
                        {preview.map((player) => {
                            const isCurrentUser = player.userId === userId;

                            return (
                                <li
                                    key={player.userId}
                                    className={isCurrentUser
                                        ? 'home-standings-row home-standings-row--you'
                                        : 'home-standings-row'}
                                >
                                    <strong className="home-standings-position">
                                        <span className="home-sr-only">Rank </span>
                                        {getRank(player.totalPoints)}
                                    </strong>

                                    <span className="home-standings-name">
                                        {player.userName}
                                        {isCurrentUser && (
                                            <span className="home-standings-you">You</span>
                                        )}
                                    </span>

                                    <strong className="home-standings-total">
                                        {player.totalPoints} pts
                                    </strong>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Card>
        </>
    );
}

function HomeMatchday({
    tournament,
    userId,
}: {
    tournament: TournamentResponse;
    userId: number;
}) {
    const competition = useHomeData(tournament.id, competitionApi.getActive);
    const competitionData = competition.state.status === 'ready'
        ? competition.state.data
        : null;
    const currentCompetition = competitionData?.tournamentId === tournament.id
        ? competitionData
        : null;
    const logo = currentCompetition?.competitionLogo;

    const fixtures = useHomeData(tournament.id, loadFixturesAndPicks);
    const standings = useHomeData(tournament.id, tournamentApi.getParticipants);
    const [savedPicks, setSavedPicks] = useState<PredictionResponse[]>([]);

    const matchData = fixtures.state.status === 'ready' ? fixtures.state.data : null;

    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);

    const nowTime = now.getTime();
    const tomorrowTime = tomorrow.getTime();

    const upcoming = (matchData?.matches ?? [])
        .filter((match) => {
            const kickoff = Date.parse(match.matchDate);

            return (
                match.status === 'Scheduled' &&
                kickoff > nowTime &&
                kickoff < tomorrowTime
            );
        })
        .sort(
            (first, second) =>
                Date.parse(first.matchDate) - Date.parse(second.matchDate)
        );

    const picksByMatch = new Map(
        [...(matchData?.predictions ?? []), ...savedPicks].map(
            (pick) => [pick.matchId, pick]
        )
    );

    const recentDays = matchData
        ? getRecentDays(matchData.matches, picksByMatch)
        : undefined;

    function savePick(pick: PredictionResponse) {
        setSavedPicks((current) => [
            ...current.filter((item) => item.matchId !== pick.matchId),
            pick,
        ]);
    }

    return (
        <div className="home-matchday">
            <header className="competition-header">
                {logo && <img src={logo} alt="" width={48} height={48} />}
                <h1 title={tournament.name}>{tournament.name}</h1>
            </header>

            <div className="home-dashboard-grid">
                {fixtures.state.status === 'loading' && (
                    <HomeSkeleton label="Loading your next prediction" kind="prediction" />
                )}

                {fixtures.state.status === 'error' && (
                    <Card padding="large" className="home-panel">
                        <h2>Next prediction</h2>
                        <ErrorMessage message={fixtures.state.message} onRetry={fixtures.retry} />
                    </Card>
                )}

                {matchData && (
                    <PredictionQueue
                        tournamentId={tournament.id}
                        competitionName={currentCompetition?.competitionName ?? null}
                        matches={matchData.matches}
                        upcoming={upcoming}
                        picksByMatch={picksByMatch}
                        onSaved={savePick}
                    />
                )}

                {standings.state.status === 'loading' && (
                    <>
                        <HomeSkeleton label="Loading your standing" />
                        <div className="home-standings-preview">
                            <HomeSkeleton label="Loading standings" />
                        </div>
                    </>
                )}

                {standings.state.status === 'error' && (
                    <Card padding="large" className="home-panel">
                        <h2>Your standing</h2>
                        <ErrorMessage message={standings.state.message} onRetry={standings.retry} />
                    </Card>
                )}

                {standings.state.status === 'ready' && (
                    <HomeStandings
                        participants={standings.state.data}
                        tournamentId={tournament.id}
                        userId={userId}
                        recentDays={recentDays}
                    />
                )}
            </div>

            {matchData && (
                <HomeResults
                    tournamentId={tournament.id}
                    matches={matchData.matches}
                    picksByMatch={picksByMatch}
                    mode="yesterday"
                />
            )}
        </div>
    );
}

function SignedInHome({ userId }: { userId: number }) {
    const { activeTournamentState, retryActiveTournament } =
        useOutletContext<ActiveTournamentOutletContext>();
    const memberships = useHomeData(userId, tournamentApi.getMyTournaments);

    if (activeTournamentState.status === 'error') {
        return (
            <ErrorMessage
                message={activeTournamentState.message}
                onRetry={retryActiveTournament}
            />
        );
    }

    if (
        activeTournamentState.status === 'loading' ||
        memberships.state.status === 'loading'
    ) {
        return (
            <div className="home-matchday">
                <h1>Home</h1>
                <div className="home-dashboard-grid">
                    <HomeSkeleton label="Loading your tournament" kind="prediction" />
                    <HomeSkeleton label="Loading your standing" />
                </div>
            </div>
        );
    }

    const { tournamentId, tournamentName } = activeTournamentState.tournament;

    if (tournamentId === null) {
        return (
            <Card padding="large" className="home-panel">
                <h1>No active tournament</h1>
                <p>An admin can activate a tournament from the Admin page.</p>
            </Card>
        );
    }

    if (memberships.state.status === 'error') {
        return (
            <ErrorMessage
                message={memberships.state.message}
                onRetry={memberships.retry}
            />
        );
    }

    const tournament = memberships.state.data.find(
        (item) => item.id === tournamentId
    );

    if (!tournament) {
        return (
            <Card padding="large" className="home-panel">
                <h1>Join {tournamentName ?? 'the active tournament'}</h1>
                <Link to="/settings" className="home-action">
                    Enter an invitation code
                </Link>
            </Card>
        );
    }

    return (
        <HomeMatchday
            key={tournament.id}
            tournament={tournament}
            userId={userId}
        />
    );
}

export default function HomePage() {
    const { user } = useAuth();

    return (
        <div className="home-page">
            {user ? (
                <SignedInHome key={user.id} userId={user.id} />
            ) : (
                <Card padding="large" className="home-panel">
                    <p className="home-muted">
                        Predict football scores and compete with friends.
                    </p>
                    <div className="home-guest-actions">
                        <Link to="/register" className="home-action">Create an account</Link>
                        <Link to="/login" className="home-action home-action--secondary">
                            Log in
                        </Link>
                    </div>
                </Card>
            )}
        </div>
    );
}