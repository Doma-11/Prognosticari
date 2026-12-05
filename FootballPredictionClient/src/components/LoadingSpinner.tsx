import { matchPath, useLocation } from 'react-router-dom';

import '../styles/components.css';
import '../styles/loading-skeletons.css';

interface LoadingSpinnerProps {
    message?: string;
}

const skeletonRoutes = [
    { path: '/tournaments', variant: 'competition' },
    { path: '/fixtures', variant: 'matches' },
    { path: '/leaderboards', variant: 'standings' },
    { path: '/stats', variant: 'stats' },
    { path: '/settings', variant: 'settings' },
] as const;

type SkeletonVariant = (typeof skeletonRoutes)[number]['variant'];

const tableRows = [1, 2, 3, 4, 5];
const matchRows = [1, 2, 3];
const summaryCards = [1, 2];

function Shape({ kind }: { kind?: string }) {
    return (
        <span
            className={
                kind
                    ? `loading-skeleton-shape loading-skeleton-shape--${kind}`
                    : 'loading-skeleton-shape'
            }
        />
    );
}

function TeamPlaceholder() {
    return (
        <span className="loading-skeleton-team">
            <Shape kind="crest" />
            <Shape />
        </span>
    );
}

function TablePlaceholder({ clubs = false }: { clubs?: boolean }) {
    const tableType = clubs ? 'clubs' : 'players';

    return (
        <div
            className={`loading-skeleton-panel loading-skeleton-table loading-skeleton-table--${tableType}`}
        >
            {tableRows.map((row) => (
                <div key={row} className="loading-skeleton-table-row">
                    <Shape />
                    {clubs ? <TeamPlaceholder /> : <Shape kind="label" />}
                    <Shape />
                    {clubs && (
                        <>
                            <Shape />
                            <Shape />
                            <Shape />
                            <Shape />
                        </>
                    )}
                </div>
            ))}
        </div>
    );
}

function SkeletonContent({ variant }: { variant: SkeletonVariant }) {
    switch (variant) {
        case 'competition':
            return (
                <>
                    <Shape kind="logo" />
                    <div className="loading-skeleton-controls">
                        <Shape kind="control" />
                        <Shape kind="control" />
                    </div>
                    <TablePlaceholder clubs />
                </>
            );

        case 'matches':
            return (
                <>
                    {matchRows.map((row) => (
                        <div
                            key={row}
                            className="loading-skeleton-panel loading-skeleton-match"
                        >
                            <Shape kind="label" />
                            <div className="loading-skeleton-match-teams">
                                <TeamPlaceholder />
                                <TeamPlaceholder />
                            </div>
                            <div className="loading-skeleton-match-scores">
                                <Shape />
                                <Shape />
                            </div>
                        </div>
                    ))}
                </>
            );

        case 'standings':
            return <TablePlaceholder />;

        case 'stats':
            return (
                <>
                    <div className="loading-skeleton-summary">
                        {summaryCards.map((card) => (
                            <div key={card} className="loading-skeleton-panel">
                                <Shape kind="label" />
                                <Shape kind="value" />
                            </div>
                        ))}
                    </div>
                    <div className="loading-skeleton-panel">
                        <Shape kind="label" />
                        <div className="loading-skeleton-chart">
                            {tableRows.map((bar) => <Shape key={bar} />)}
                        </div>
                    </div>
                </>
            );

        case 'settings':
            return <Shape kind="setting" />;
    }
}

export default function LoadingSpinner({
    message = 'Loading...',
}: LoadingSpinnerProps) {
    const { pathname, search } = useLocation();

    const route = skeletonRoutes.find(({ path }) =>
        matchPath({ path, end: true }, pathname)
    );

    const showingPlayerDetail =
        route?.variant === 'standings' &&
        new URLSearchParams(search).has('player');

    const variant = showingPlayerDetail ? 'stats' : route?.variant;

    if (!variant) {
        return (
            <div className="loading-state" role="status">
                <div className="loading-spinner" aria-hidden="true" />
                <p>{message}</p>
            </div>
        );
    }

    return (
        <div role="status">
            <span className="loading-skeleton-status">{message}</span>
            <div
                className={`loading-skeleton loading-skeleton--${variant}`}
                aria-hidden="true"
            >
                <SkeletonContent variant={variant} />
            </div>
        </div>
    );
}