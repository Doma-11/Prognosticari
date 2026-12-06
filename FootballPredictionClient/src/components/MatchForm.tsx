import { useEffect, useState } from 'react';

import apiClient from '../api/apiClient';

type FormResult = 'W' | 'D' | 'L';

interface MatchFormResponse {
    homeForm: FormResult[];
    awayForm: FormResult[];
}

interface MatchFormProps {
    tournamentId: number;
    matchId: number;
    homeTeamName: string;
    awayTeamName: string;
}

type FormState =
    | { status: 'loading' }
    | { status: 'unavailable' }
    | { status: 'ready'; data: MatchFormResponse };

const resultLabels: Record<FormResult, string> = {
    W: 'Win',
    D: 'Draw',
    L: 'Loss',
};

function FormBadges({
    teamName,
    results,
}: {
    teamName: string;
    results: FormResult[];
}) {
    if (results.length === 0) {
        return (
            <span className="match-form-message" aria-label={`${teamName}: no results yet`}>
                —
            </span>
        );
    }

    return (
        <ol className="match-form-badges" aria-label={`${teamName} form, oldest to newest`}>
            {results.map((result, index) => (
                <li
                    key={index}
                    className="match-form-badge"
                    data-result={result}
                    title={resultLabels[result]}
                >
                    <span aria-hidden="true">{result}</span>
                    <span className="home-sr-only">{resultLabels[result]}</span>
                </li>
            ))}
        </ol>
    );
}

export default function MatchForm({
    tournamentId,
    matchId,
    homeTeamName,
    awayTeamName,
}: MatchFormProps) {
    const [state, setState] = useState<FormState>({ status: 'loading' });

    useEffect(() => {
        const controller = new AbortController();

        async function loadForm() {
            try {
                const response = await apiClient.get<MatchFormResponse>(
                    `/tournaments/${tournamentId}/matches/${matchId}/form`,
                    { signal: controller.signal }
                );

                if (!controller.signal.aborted) {
                    setState({ status: 'ready', data: response.data });
                }
            } catch {
                if (!controller.signal.aborted) {
                    setState({ status: 'unavailable' });
                }
            }
        }

        void loadForm();

        return () => controller.abort();
    }, [tournamentId, matchId]);

    return (
        <div className="match-form-row" aria-label="Current form">
            {state.status === 'ready' ? (
                <>
                    <FormBadges teamName={homeTeamName} results={state.data.homeForm} />
                    <span className="match-form-label">Current form</span>
                    <FormBadges teamName={awayTeamName} results={state.data.awayForm} />
                </>
            ) : (
                <p className="match-form-message" role="status">
                    {state.status === 'loading'
                        ? 'Loading current form…'
                        : 'Current form unavailable'}
                </p>
            )}
        </div>
    );
}