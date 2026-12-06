import axios from 'axios';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { getApiErrorMessage } from '../api/apiError';
import { predictionApi } from '../api/predictionApi';
import type {
    PredictionResponse,
    TournamentMatch,
    UpdatePredictionRequest,
} from '../types/prediction';
import Button from './Button';
import ErrorMessage from './ErrorMessage';
import Input from './Input';
import MatchForm from './MatchForm';

interface FixturePredictionProps {
    tournamentId: number;
    match: TournamentMatch;
    initialPrediction?: PredictionResponse | undefined;
    onSaved?: (prediction: PredictionResponse) => void;
    onAutoSaved?: (prediction: PredictionResponse) => void;
    onSkip?: (() => void) | undefined;
    onPrevious?: (() => void) | undefined;
    layout?: 'fixture' | 'home';
}

interface PendingWrite {
    score: UpdatePredictionRequest;
    promise: Promise<PredictionResponse | null>;
}

const maxGoals = 2_147_483_647;

const dateFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
});

function parseScore(home: string, away: string): UpdatePredictionRequest | null {
    if (!/^\d+$/.test(home) || !/^\d+$/.test(away)) {
        return null;
    }

    const predictedHomeGoals = Number(home);
    const predictedAwayGoals = Number(away);

    if (predictedHomeGoals > maxGoals || predictedAwayGoals > maxGoals) {
        return null;
    }

    return { predictedHomeGoals, predictedAwayGoals };
}

function sameScore(
    first: UpdatePredictionRequest,
    second: UpdatePredictionRequest
) {
    return (
        first.predictedHomeGoals === second.predictedHomeGoals &&
        first.predictedAwayGoals === second.predictedAwayGoals
    );
}

export default function FixturePrediction({
    tournamentId,
    match,
    initialPrediction,
    onSaved,
    onAutoSaved,
    onSkip,
    onPrevious,
    layout = 'fixture',
}: FixturePredictionProps) {
    const [prediction, setPrediction] = useState(initialPrediction);
    const [homeGoals, setHomeGoals] = useState(
        initialPrediction?.predictedHomeGoals.toString() ?? ''
    );
    const [awayGoals, setAwayGoals] = useState(
        initialPrediction?.predictedAwayGoals.toString() ?? ''
    );
    const [error, setError] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const savedPrediction = useRef(initialPrediction);
    const awayFieldEdited = useRef(false);
    const writeVersion = useRef(0);
    const latestWrite = useRef<PendingWrite | null>(null);
    const writeTail = useRef<Promise<void>>(Promise.resolve());

    const isHome = layout === 'home';
    const kickoff = Date.parse(match.matchDate);
    const canPredict = match.status === 'Scheduled' && kickoff > Date.now();

    async function persistScore(
        score: UpdatePredictionRequest
    ): Promise<PredictionResponse> {
        const existing = savedPrediction.current;

        if (existing) {
            return sameScore(existing, score)
                ? existing
                : predictionApi.update(tournamentId, existing.id, score);
        }

        try {
            return await predictionApi.create(tournamentId, {
                matchId: match.id,
                ...score,
            });
        } catch (requestError: unknown) {
            if (
                !axios.isAxiosError(requestError) ||
                requestError.response?.status !== 409
            ) {
                throw requestError;
            }

            const current = await predictionApi.getMyPredictionForMatch(
                tournamentId,
                match.id
            );

            if (!current) {
                throw requestError;
            }

            savedPrediction.current = current;

            return sameScore(current, score)
                ? current
                : predictionApi.update(tournamentId, current.id, score);
        }
    }

    function queueScore(score: UpdatePredictionRequest) {
        const pending = latestWrite.current;

        if (pending && sameScore(pending.score, score)) {
            return pending.promise;
        }

        const version = ++writeVersion.current;

        const promise = writeTail.current.then(async () => {
            if (version !== writeVersion.current) {
                return null;
            }

            const saved = await persistScore(score);
            savedPrediction.current = saved;

            if (version === writeVersion.current) {
                onAutoSaved?.(saved);
            }

            return saved;
        });

        latestWrite.current = { score, promise };

        writeTail.current = promise.then(
            () => undefined,
            () => {
                if (latestWrite.current?.promise === promise) {
                    latestWrite.current = null;
                }
            }
        );

        return promise;
    }

    function changeGoals(side: 'home' | 'away', value: string) {
        const nextHome = side === 'home' ? value : homeGoals;
        const nextAway = side === 'away' ? value : awayGoals;

        if (side === 'home') {
            setHomeGoals(value);
        } else {
            setAwayGoals(value);
            awayFieldEdited.current = true;
        }

        setError('');
        setConfirmation('');

        if (!isHome || !awayFieldEdited.current) {
            return;
        }

        const score = parseScore(nextHome, nextAway);

        if (!score) {
            writeVersion.current++;
            latestWrite.current = null;
            return;
        }

        if (match.status === 'Scheduled' && kickoff > Date.now()) {
            void queueScore(score);
        }
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        setError('');
        setConfirmation('');

        const score = parseScore(homeGoals, awayGoals);

        if (!score) {
            setError('Enter a valid whole number of goals for each team.');
            return;
        }

        const alreadySaved = savedPrediction.current;

        if (
            isHome &&
            alreadySaved &&
            sameScore(alreadySaved, score) &&
            (latestWrite.current === null || sameScore(latestWrite.current.score, score))
        ) {
            onSaved?.(alreadySaved);
            return;
        }

        if (match.status !== 'Scheduled' || !(kickoff > Date.now())) {
            setError('Predictions are closed for this match.');
            return;
        }

        setIsSubmitting(true);

        try {
            const saved = isHome
                ? await queueScore(score)
                : await persistScore(score);

            if (!saved) {
                return;
            }

            savedPrediction.current = saved;
            setPrediction(saved);
            setHomeGoals(String(saved.predictedHomeGoals));
            setAwayGoals(String(saved.predictedAwayGoals));

            if (onSaved) {
                onSaved(saved);
            } else {
                setConfirmation(
                    prediction ? 'Prediction updated.' : 'Prediction saved.'
                );
            }
        } catch (requestError: unknown) {
            setError(getApiErrorMessage(requestError));
        } finally {
            setIsSubmitting(false);
        }
    }

    function goalInput(
        side: 'home' | 'away',
        teamName: string,
        value: string
    ) {
        const label = `${teamName} goals`;

        return (
            <Input
                {...(isHome ? { 'aria-label': label } : { label })}
                id={`${layout}-${side}-goals-${match.id}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={maxGoals}
                step={1}
                value={value}
                onChange={(event) => changeGoals(side, event.target.value)}
                disabled={isSubmitting}
                required
            />
        );
    }

    const homeInput = goalInput('home', match.homeTeamName, homeGoals);
    const awayInput = goalInput('away', match.awayTeamName, awayGoals);
    const submitLabel = isHome
        ? 'Save prediction'
        : isSubmitting
            ? 'Saving…'
            : prediction
                ? 'Update prediction'
                : 'Save prediction';

    return (
        <div className={isHome ? 'home-prediction' : 'fixture-prediction'}>
            {!isHome && prediction && (
                <p>
                    Your prediction{' '}
                    <strong>
                        {prediction.predictedHomeGoals} – {prediction.predictedAwayGoals}
                    </strong>
                </p>
            )}

            {error && <ErrorMessage message={error} />}
            {confirmation && <p role="status">{confirmation}</p>}

            {canPredict ? (
                <form
                    onSubmit={handleSubmit}
                    className={isHome ? 'home-prediction-form' : 'fixture-prediction-form'}
                    aria-label={`Predict ${match.homeTeamName} vs ${match.awayTeamName}`}
                >
                    {isHome ? (
                        <>
                            <div className="home-prediction-matchup">
                                <div className="home-prediction-team">
                                    {match.homeTeamLogoUrl && (
                                        <img src={match.homeTeamLogoUrl} alt="" />
                                    )}
                                    <strong>{match.homeTeamName}</strong>
                                </div>

                                <div className="home-prediction-kickoff">
                                    <time dateTime={match.matchDate}>
                                        <span>{dateFormatter.format(kickoff)}</span>
                                        <strong>{timeFormatter.format(kickoff)}</strong>
                                    </time>
                                    <span>VS</span>
                                </div>

                                <div className="home-prediction-team">
                                    {match.awayTeamLogoUrl && (
                                        <img src={match.awayTeamLogoUrl} alt="" />
                                    )}
                                    <strong>{match.awayTeamName}</strong>
                                </div>
                            </div>

                            <MatchForm
                                key={`${tournamentId}:${match.id}`}
                                tournamentId={tournamentId}
                                matchId={match.id}
                                homeTeamName={match.homeTeamName}
                                awayTeamName={match.awayTeamName}
                            />

                            <hr className="home-prediction-divider" />

                            <div className="home-prediction-score-inputs">
                                {homeInput}
                                {awayInput}
                            </div>
                        </>
                    ) : (
                        <div className="fixture-prediction-inputs">
                            {homeInput}
                            {awayInput}
                        </div>
                    )}

                    <Button type="submit" disabled={isSubmitting} fullWidth={isHome}>
                        {submitLabel}
                    </Button>

                    {(onPrevious || onSkip) && (
                        <div className="home-prediction-navigation">
                            {onPrevious && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={isSubmitting}
                                    onClick={onPrevious}
                                >
                                    <ChevronLeft size={16} aria-hidden="true" />
                                    Previous match
                                </Button>
                            )}

                            {onSkip && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={isSubmitting}
                                    onClick={onSkip}
                                >
                                    Next match
                                    <ChevronRight size={16} aria-hidden="true" />
                                </Button>
                            )}
                        </div>
                    )}
                </form>
            ) : (
                <p>Predictions are closed.</p>
            )}
        </div>
    );
}