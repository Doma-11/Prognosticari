import apiClient from './apiClient';
import { authStorage } from './authStorage';

import type {
    CreatePredictionRequest,
    UpdatePredictionRequest,
    PredictionResponse,
    TournamentMatch,
} from '../types/prediction';

const MATCH_CACHE_TTL_MS = 2 * 60_000;

interface MatchCacheEntry {
    request: Promise<TournamentMatch[]>;
    expiresAt: number;
}

const matchesByTournament = new Map<number, MatchCacheEntry>();
let cacheToken: string | null = null;

async function fetchTournamentMatches(
    tournamentId: number
): Promise<TournamentMatch[]> {
    const response = await apiClient.get<TournamentMatch[]>(
        `/tournaments/${tournamentId}/matches`
    );

    return response.data;
}

export function invalidateTournamentMatches(tournamentId: number): void {
    matchesByTournament.delete(tournamentId);
}

export const predictionApi = {
    async create(
        tournamentId: number,
        request: CreatePredictionRequest
    ): Promise<PredictionResponse> {
        const response = await apiClient.post<PredictionResponse>(
            `/tournaments/${tournamentId}/predictions`,
            request
        );

        return response.data;
    },

    async update(
        tournamentId: number,
        predictionId: number,
        request: UpdatePredictionRequest
    ): Promise<PredictionResponse> {
        const response = await apiClient.put<PredictionResponse>(
            `/tournaments/${tournamentId}/predictions/${predictionId}`,
            request
        );

        return response.data;
    },

    async getMyPredictions(
        tournamentId: number
    ): Promise<PredictionResponse[]> {
        const response = await apiClient.get<PredictionResponse[]>(
            `/tournaments/${tournamentId}/predictions/me`
        );

        return response.data;
    },

    async getMyPredictionForMatch(
        tournamentId: number,
        matchId: number
    ): Promise<PredictionResponse | null> {
        const response = await apiClient.get<PredictionResponse | null>(
            `/tournaments/${tournamentId}/predictions/me/${matchId}`
        );

        return response.status === 204 ? null : response.data;
    },

    getTournamentMatches(tournamentId: number): Promise<TournamentMatch[]> {
        const accessToken = authStorage.getAccessToken();

        if (accessToken !== cacheToken) {
            matchesByTournament.clear();
            cacheToken = accessToken;
        }

        if (!accessToken) {
            return fetchTournamentMatches(tournamentId);
        }

        const cached = matchesByTournament.get(tournamentId);

        if (cached && cached.expiresAt > Date.now()) {
            return cached.request;
        }

        const entry: MatchCacheEntry = {
            request: fetchTournamentMatches(tournamentId),
            expiresAt: Number.POSITIVE_INFINITY,
        };

        matchesByTournament.set(tournamentId, entry);

        void entry.request.then(
            () => {
                if (matchesByTournament.get(tournamentId) === entry) {
                    entry.expiresAt = Date.now() + MATCH_CACHE_TTL_MS;
                }
            },
            () => {
                if (matchesByTournament.get(tournamentId) === entry) {
                    matchesByTournament.delete(tournamentId);
                }
            }
        );

        return entry.request;
    },
};