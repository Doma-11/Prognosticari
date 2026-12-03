import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { getApiErrorMessage } from '../api/apiError';
import { playerApi } from '../api/playerApi';
import { predictionApi } from '../api/predictionApi';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import type { TournamentParticipantResponse } from '../types/tournament';
import { calculatePlayerStats } from '../utils/tournamentStats';
import type { PlayerStats, StatsPeriod } from '../utils/tournamentStats';
import Card from './Card';
import ComparisonPlayerPicker from './ComparisonPlayerPicker';
import ErrorMessage from './ErrorMessage';
import FormTrajectory from './FormTrajectory';
import LoadingSpinner from './LoadingSpinner';
import '../styles/tournament-form.css';

interface TournamentFormProps {
    tournamentId: number;
    viewerId: number;
    subjectId: number;
    subjectName: string;
    players: TournamentParticipantResponse[];
    matches: TournamentMatch[];
    stats: PlayerStats;
    period: StatsPeriod;
    now: number;
}

interface ChartSeries {
    id: number;
    name: string;
    stats: PlayerStats;
}

type ComparisonState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; picks: Map<number, PredictionResponse[]> };

const xAxisLabels: Record<StatsPeriod, string> = {
    day: 'Kickoff time',
    week: 'Matchday',
    month: 'Matchday',
    year: 'Month',
    total: 'Month',
};

function seriesStyle(index: number): CSSProperties {
    return {
        '--form-hue': `${(162 + index * 137.508) % 360}deg`,
    } as CSSProperties;
}

function PitchChart({
    series,
    period,
}: {
    series: ChartSeries[];
    period: StatsPeriod;
}) {
    const chartRef = useRef<HTMLDivElement>(null);
    const [started, setStarted] = useState(false);

    useEffect(() => {
        if (started || !chartRef.current) {
            return;
        }

        let frame = 0;

        function checkPosition() {
            frame = 0;

            const chart = chartRef.current;

            if (!chart) {
                return;
            }

            const bounds = chart.getBoundingClientRect();
            const chartCenter = bounds.top + bounds.height / 2;
            const screenCenter = window.innerHeight / 2;

            if (Math.abs(chartCenter - screenCenter) <= window.innerHeight * 0.1) {
                setStarted(true);
            }
        }

        function scheduleCheck() {
            if (frame === 0) {
                frame = window.requestAnimationFrame(checkPosition);
            }
        }

        window.addEventListener('scroll', scheduleCheck, {
            capture: true,
            passive: true,
        });
        window.addEventListener('resize', scheduleCheck);
        scheduleCheck();

        return () => {
            window.removeEventListener('scroll', scheduleCheck, true);
            window.removeEventListener('resize', scheduleCheck);

            if (frame !== 0) {
                window.cancelAnimationFrame(frame);
            }
        };
    }, [started]);

    const labels = new Map<number, string>();

    for (const player of series) {
        for (const point of player.stats.form) {
            labels.set(point.key, point.label);
        }
    }

    const keys = [...labels.keys()].sort((first, second) => first - second);

    if (keys.length === 0) {
        return <p>No scored picks in this period yet.</p>;
    }

    const highestTotal = Math.max(0, ...series.map((player) => player.stats.points));
    const tickStep = Math.max(1, Math.ceil(highestTotal / 4));
    const max = tickStep * 4;

    const left = 51;
    const right = 394;
    const top = 17;
    const bottom = 150;
    const yFor = (value: number) => bottom - (bottom - top) * value / max;

    const paths = series.map((player) => {
        const pointsByTime = new Map(
            player.stats.form.map(({ key, points }) => [key, points])
        );
        let total = 0;

        return [
            { x: left, y: bottom },
            ...keys.map((key, index) => {
                total += pointsByTime.get(key) ?? 0;

                return {
                    x: left + (right - left) * (index + 1) / keys.length,
                    y: yFor(total),
                };
            }),
        ];
    });

    const firstLabel = labels.get(keys[0]);
    const lastLabel = labels.get(keys[keys.length - 1]);

    return (
        <div ref={chartRef} className="tournament-pitch">
            <svg
                className="tournament-pitch-chart"
                viewBox="0 0 412 201"
                role="img"
                aria-label={`Points by ${xAxisLabels[period].toLowerCase()} for ${
                    series.map((player) => player.name).join(', ')
                }`}
            >
                <rect
                    className="form-grass"
                    x={left}
                    y={bottom}
                    width={right - left}
                    height="17"
                />

                {Array.from({ length: 5 }, (_, index) => (
                    <rect
                        key={index}
                        className="form-grass-stripe"
                        x={left + (right - left) * index / 5}
                        y={bottom}
                        width={(right - left) / 10}
                        height="17"
                    />
                ))}

                {[0, 1, 2, 3, 4].map((tick) => {
                    const value = tick * tickStep;
                    const y = yFor(value);

                    return (
                        <g key={tick}>
                            {tick > 0 && (
                                <line
                                    className="form-gridline"
                                    x1={left}
                                    x2={right}
                                    y1={y}
                                    y2={y}
                                />
                            )}
                            <text
                                className="form-axis-tick"
                                x={left - 8}
                                y={y + 3}
                                textAnchor="end"
                            >
                                {value}
                            </text>
                        </g>
                    );
                })}

                <path
                    className="form-chalk-axis"
                    d={`M ${left} ${top} V ${bottom} H ${right}`}
                />

                {paths.map((points, index) => (
                    <g
                        key={series[index].id}
                        className="form-series"
                        style={seriesStyle(index)}
                    >
                        <FormTrajectory points={points} started={started} />
                    </g>
                ))}

                <text
                    className="form-axis-title"
                    x="13"
                    y={(top + bottom) / 2}
                    textAnchor="middle"
                    transform={`rotate(-90 13 ${(top + bottom) / 2})`}
                >
                    Points
                </text>

                <text className="form-axis-tick" x={left} y="180">Start</text>

                {keys.length > 1 ? (
                    <text
                        className="form-axis-tick"
                        x={(left + right) / 2}
                        y="180"
                        textAnchor="middle"
                    >
                        {firstLabel} – {lastLabel}
                    </text>
                ) : (
                    <text
                        className="form-axis-tick"
                        x={right}
                        y="180"
                        textAnchor="end"
                    >
                        {lastLabel}
                    </text>
                )}

                <text
                    className="form-axis-title"
                    x={(left + right) / 2}
                    y="195"
                    textAnchor="middle"
                >
                    {xAxisLabels[period]}
                </text>
            </svg>
        </div>
    );
}

function SeriesSummary({ series }: { series: ChartSeries[] }) {
    return (
        <ul className="form-series-summary" aria-label="Player comparison statistics">
            {series.map((player, index) => {
                const { stats } = player;
                const correct = stats.exact + stats.outcomeOnly;
                const accuracy = stats.scored
                    ? `${Math.round(correct / stats.scored * 100)}%`
                    : '—';

                return (
                    <li key={player.id} style={seriesStyle(index)}>
                        <h3>
                            <span className="form-color-dot" aria-hidden="true" />
                            {player.name}
                        </h3>
                        <dl>
                            <div><dt>Points</dt><dd>{stats.points}</dd></div>
                            <div><dt>Scored picks</dt><dd>{stats.scored}</dd></div>
                            <div><dt>Accuracy</dt><dd>{accuracy}</dd></div>
                            <div><dt>Exact picks</dt><dd>{stats.exact}</dd></div>
                        </dl>
                    </li>
                );
            })}
        </ul>
    );
}

export default function TournamentForm({
    tournamentId,
    viewerId,
    subjectId,
    subjectName,
    players,
    matches,
    stats,
    period,
    now,
}: TournamentFormProps) {
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [attempt, setAttempt] = useState(0);
    const [comparison, setComparison] = useState<ComparisonState>({ status: 'loading' });

    const opponents = players.filter((player) => player.userId !== subjectId);

    useEffect(() => {
        if (selectedIds.length === 0) {
            return;
        }

        let ignore = false;

        async function loadComparison() {
            try {
                const picks = new Map<number, PredictionResponse[]>();

                for (let start = 0; start < selectedIds.length; start += 4) {
                    if (ignore) {
                        return;
                    }

                    const batch = selectedIds.slice(start, start + 4);
                    const responses = await Promise.all(
                        batch.map((id) =>
                            id === viewerId
                                ? predictionApi.getMyPredictions(tournamentId)
                                : playerApi.getPredictions(tournamentId, id)
                        )
                    );

                    batch.forEach((id, index) => picks.set(id, responses[index]));
                }

                if (!ignore) {
                    setComparison({ status: 'ready', picks });
                }
            } catch (error: unknown) {
                if (!ignore) {
                    setComparison({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        }

        void loadComparison();

        return () => {
            ignore = true;
        };
    }, [tournamentId, viewerId, selectedIds, attempt]);

    function selectPlayers(ids: number[]) {
        if (
            ids.length === selectedIds.length &&
            ids.every((id) => selectedIds.includes(id))
        ) {
            return;
        }

        setComparison({ status: 'loading' });
        setSelectedIds(ids);
    }

    const series: ChartSeries[] = [
        { id: subjectId, name: subjectId === viewerId ? 'You' : subjectName, stats },
    ];

    if (comparison.status === 'ready') {
        for (const player of opponents) {
            const picks = comparison.picks.get(player.userId);

            if (picks) {
                series.push({
                    id: player.userId,
                    name: player.userId === viewerId ? 'You' : player.userName,
                    stats: calculatePlayerStats(matches, picks, period, now),
                });
            }
        }
    }

    return (
        <Card className="tournament-stats-card">
            <h2>Form</h2>

            {opponents.length > 0 && (
                <ComparisonPlayerPicker
                    players={opponents}
                    viewerId={viewerId}
                    selectedIds={selectedIds}
                    onChange={selectPlayers}
                    multiple
                />
            )}

            {selectedIds.length > 0 && comparison.status === 'loading' && (
                <LoadingSpinner message="Loading comparison…" />
            )}

            {selectedIds.length > 0 && comparison.status === 'error' && (
                <ErrorMessage
                    message={comparison.message}
                    onRetry={() => {
                        setComparison({ status: 'loading' });
                        setAttempt((value) => value + 1);
                    }}
                />
            )}

            <PitchChart
                key={`${period}:${series.map((player) => player.id).join(',')}`}
                series={series}
                period={period}
            />

            {series.length > 1 && <SeriesSummary series={series} />}
        </Card>
    );
}