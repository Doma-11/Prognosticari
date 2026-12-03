import { useEffect, useState } from 'react';

import { getApiErrorMessage } from '../api/apiError';
import { competitionApi } from '../api/competitionApi';
import type {
    CompetitionOverview,
    CompetitionStanding,
    CompetitionStandingGroup,
    TeamRanking,
} from '../api/competitionApi';
import Button from '../components/Button';
import Card from '../components/Card';
import CompetitionPlayerStats from '../components/CompetitionPlayerStats';
import ErrorMessage from '../components/ErrorMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import '../styles/competition.css';

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: CompetitionOverview | null };

const updatedFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
});

const zoneLabels = {
    champions: 'Champions League',
    europa: 'Europa League',
    relegation: 'Relegation',
};

function getPremierLeagueZone(position: number): keyof typeof zoneLabels | undefined {
    if (position >= 1 && position <= 4) return 'champions';
    if (position === 5) return 'europa';
    if (position >= 18 && position <= 20) return 'relegation';
    return undefined;
}

function LastUpdated({ value }: { value: string | null }) {
    if (!value) {
        return null;
    }

    return (
        <p className="competition-muted">
            Last updated{' '}
            <time dateTime={value}>{updatedFormatter.format(new Date(value))}</time>
        </p>
    );
}

function ClubName({
    name,
    crest,
}: {
    name: string;
    crest?: string | null;
}) {
    return (
        <span className="competition-club">
            {crest && <img src={crest} alt="" width={24} height={24} loading="lazy" />}
            <span className="competition-club-name" title={name}>{name}</span>
        </span>
    );
}

function formatGroup(group: CompetitionStandingGroup) {
    const label = group.group ?? group.stage;

    if (!label || label === 'REGULAR_SEASON') {
        return 'Club table';
    }

    const words = label.toLowerCase().replaceAll('_', ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
}

function StandingsTable({
    group,
    showZones,
}: {
    group: CompetitionStandingGroup;
    showZones: boolean;
}) {
    const title = formatGroup(group);

    return (
        <Card className="competition-panel">
            <h2>{title}</h2>

            <div
                className="competition-table-scroll"
                role="region"
                aria-label={title}
                tabIndex={0}
            >
                <table className="competition-table competition-club-table" aria-label={title}>
                    <thead>
                        <tr>
                            <th scope="col" aria-label="Rank">#</th>
                            <th scope="col">Club</th>
                            <th scope="col" aria-label="Played">P</th>
                            <th scope="col" aria-label="Won">W</th>
                            <th scope="col" aria-label="Drawn">D</th>
                            <th scope="col" aria-label="Lost">L</th>
                            <th scope="col" aria-label="Goals for">GF</th>
                            <th scope="col" aria-label="Goals against">GA</th>
                            <th scope="col" aria-label="Goal difference">GD</th>
                            <th scope="col" aria-label="Points">Pts</th>
                        </tr>
                    </thead>

                    <tbody>
                        {group.table.map((row) => {
                            const zone = showZones
                                ? getPremierLeagueZone(row.position)
                                : undefined;

                            return (
                                <tr key={row.team.id} data-zone={zone}>
                                    <td className="competition-club-rank">
                                        {row.position}
                                        {zone && (
                                            <span className="competition-sr-only">
                                                , {zoneLabels[zone]} position
                                            </span>
                                        )}
                                    </td>
                                    <th scope="row">
                                        <ClubName
                                            name={row.team.shortName || row.team.name}
                                            crest={row.team.crest}
                                        />
                                    </th>
                                    <td>{row.playedGames}</td>
                                    <td>{row.won}</td>
                                    <td>{row.draw}</td>
                                    <td>{row.lost}</td>
                                    <td>{row.goalsFor}</td>
                                    <td>{row.goalsAgainst}</td>
                                    <td>{row.goalDifference}</td>
                                    <td className="competition-club-points">
                                        <strong>{row.points}</strong>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {showZones && (
                <ul className="competition-zone-legend" aria-label="Table position colors">
                    <li data-zone="champions">Champions League</li>
                    <li data-zone="europa">Europa League</li>
                    <li data-zone="relegation">Relegation</li>
                </ul>
            )}
        </Card>
    );
}

function TeamRankingCard({
    title,
    entries,
    showPlus = false,
}: {
    title: string;
    entries: TeamRanking[];
    showPlus?: boolean;
}) {
    if (!entries.length) {
        return null;
    }

    return (
        <Card className="competition-panel">
            <h3>{title}</h3>
            <ol className="competition-ranking">
                {entries.map(({ team, value }) => (
                    <li key={team.id}>
                        <ClubName name={team.shortName || team.name} crest={team.crest} />
                        <strong>{showPlus && value > 0 ? '+' : ''}{value}</strong>
                    </li>
                ))}
            </ol>
        </Card>
    );
}

function rankTeams(
    rows: CompetitionStanding[],
    metric: 'goalsFor' | 'goalDifference'
): TeamRanking[] {
    return [...rows]
        .sort(
            (first, second) =>
                second[metric] - first[metric] ||
                first.team.name.localeCompare(second.team.name)
        )
        .slice(0, 5)
        .map((row) => ({ team: row.team, value: row[metric] }));
}

function CompetitionStatistics({
    data,
    groups,
}: {
    data: CompetitionOverview;
    groups: CompetitionStandingGroup[];
}) {
    const rows = [
        ...new Map(
            groups.flatMap((group) => group.table).map((row) => [row.team.id, row])
        ).values(),
    ];

    return (
        <>
            <CompetitionPlayerStats
                scorers={data.scorers ?? []}
                season={data.seasonName}
            />
            <LastUpdated value={data.scorersUpdatedAt} />

            {(rows.length > 0 || data.cleanSheets.length > 0) && (
                <section className="competition-page" aria-labelledby="team-rankings">
                    <h2 id="team-rankings">Team rankings</h2>

                    <div className="competition-rankings">
                        <TeamRankingCard
                            title="Most goals in the table"
                            entries={rankTeams(rows, 'goalsFor')}
                        />
                        <TeamRankingCard
                            title="Best goal difference"
                            entries={rankTeams(rows, 'goalDifference')}
                            showPlus
                        />
                        <TeamRankingCard
                            title="Clean sheets"
                            entries={data.cleanSheets}
                        />
                    </div>
                </section>
            )}
        </>
    );
}

export default function TournamentsPage() {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const [view, setView] = useState<'table' | 'statistics'>('table');

    useEffect(() => {
        let ignore = false;

        async function loadCompetition() {
            try {
                const data = await competitionApi.getActive();

                if (!ignore) {
                    setState({ status: 'ready', data });
                }
            } catch (error: unknown) {
                if (!ignore) {
                    setState({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        }

        void loadCompetition();

        return () => {
            ignore = true;
        };
    }, [attempt]);

    const data = state.status === 'ready' ? state.data : null;
    const groups = (data?.standings ?? []).filter(
        (group) => group.type === 'TOTAL' && group.table.length > 0
    );
    const isPremierLeague =
        data?.competitionName.trim().toLowerCase() === 'premier league';

    return (
        <section className="competition-page" aria-labelledby="competition-heading">
            <header className="competition-header">
                {data?.competitionLogo && (
                    <img src={data.competitionLogo} alt="" width={48} height={48} />
                )}
                <div>
                    <h1 id="competition-heading">{data?.competitionName || 'Tournament'}</h1>
                    {data && (
                        <p className="competition-muted">
                            {data.seasonName} · {data.tournamentName}
                        </p>
                    )}
                </div>
            </header>

            {state.status === 'loading' && (
                <LoadingSpinner message="Loading competition…" />
            )}

            {state.status === 'error' && (
                <ErrorMessage
                    message={state.message}
                    onRetry={() => {
                        setState({ status: 'loading' });
                        setAttempt((value) => value + 1);
                    }}
                />
            )}

            {state.status === 'ready' && !data && (
                <p>No active tournament has been selected.</p>
            )}

            {data && !data.hasProviderSeason && (
                <Card className="competition-panel">
                    <p>This tournament has no linked football-data.org season.</p>
                </Card>
            )}

            {data?.hasProviderSeason && (
                <>
                    <div className="competition-controls" role="group" aria-label="Competition view">
                        <Button
                            type="button"
                            variant={view === 'table' ? 'primary' : 'secondary'}
                            aria-pressed={view === 'table'}
                            onClick={() => setView('table')}
                        >
                            Table
                        </Button>
                        <Button
                            type="button"
                            variant={view === 'statistics' ? 'primary' : 'secondary'}
                            aria-pressed={view === 'statistics'}
                            onClick={() => setView('statistics')}
                        >
                            Statistics
                        </Button>
                    </div>

                    {view === 'table' ? (
                        <>
                            {!groups.length && (
                                <Card className="competition-panel">
                                    <p>No club table is available for this season yet.</p>
                                </Card>
                            )}

                            {groups.map((group) => (
                                <StandingsTable
                                    key={`${group.stage}:${group.group ?? ''}`}
                                    group={group}
                                    showZones={
                                        isPremierLeague &&
                                        !group.group &&
                                        group.table.length === 20
                                    }
                                />
                            ))}

                            <LastUpdated value={data.standingsUpdatedAt} />
                        </>
                    ) : (
                        <CompetitionStatistics data={data} groups={groups} />
                    )}
                </>
            )}
        </section>
    );
}