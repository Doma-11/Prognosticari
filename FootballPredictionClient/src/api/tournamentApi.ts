import apiClient from './apiClient';
import { authStorage } from './authStorage';
import { invalidateTournamentMatches } from './predictionApi';

import type {
    CreateTournamentRequest,
    CreatedTournamentResponse,
    TournamentResponse,
    JoinTournamentRequest,
    JoinTournamentResponse,
    TournamentParticipantResponse,
    UpdateTournamentRequest,
} from '../types/tournament';

const TOURNAMENT_LIST_TTL_MS = 30_000;

interface TournamentListCache {
    accessToken: string;
    expiresAt: number;
    request: Promise<TournamentResponse[]>;
}

let tournamentListCache: TournamentListCache | undefined;

async function fetchMyTournaments(): Promise<TournamentResponse[]> {
    const response = await apiClient.get<TournamentResponse[]>('/tournaments');
    return response.data;
}

export const tournamentApi = {
    getMyTournaments(): Promise<TournamentResponse[]> {
        const accessToken = authStorage.getAccessToken();

        if (!accessToken) {
            tournamentListCache = undefined;
            return fetchMyTournaments();
        }

        if (
            tournamentListCache?.accessToken === accessToken &&
            tournamentListCache.expiresAt > Date.now()
        ) {
            return tournamentListCache.request;
        }

        const entry: TournamentListCache = {
            accessToken,
            expiresAt: Number.POSITIVE_INFINITY,
            request: fetchMyTournaments(),
        };

        tournamentListCache = entry;

        void entry.request.then(
            () => {
                entry.expiresAt = Date.now() + TOURNAMENT_LIST_TTL_MS;
            },
            () => {
                if (tournamentListCache === entry) {
                    tournamentListCache = undefined;
                }
            }
        );

        return entry.request;
    },

    async getById(id: number): Promise<TournamentResponse> {
        const response = await apiClient.get<TournamentResponse>(
            `/tournaments/${id}`
        );

        return response.data;
    },

    async create(
        request: CreateTournamentRequest
    ): Promise<CreatedTournamentResponse> {
        const response = await apiClient.post<CreatedTournamentResponse>(
            '/tournaments',
            request
        );

        tournamentListCache = undefined;
        return response.data;
    },

    async join(
        request: JoinTournamentRequest
    ): Promise<JoinTournamentResponse> {
        const response = await apiClient.post<JoinTournamentResponse>(
            '/tournaments/join',
            request
        );

        tournamentListCache = undefined;
        return response.data;
    },

    async getParticipants(
        id: number
    ): Promise<TournamentParticipantResponse[]> {
        const response = await apiClient.get<TournamentParticipantResponse[]>(
            `/tournaments/${id}/participants`
        );

        return response.data;
    },

    async update(
        id: number,
        request: UpdateTournamentRequest
    ): Promise<TournamentResponse> {
        const response = await apiClient.put<TournamentResponse>(
            `/tournaments/${id}`,
            request
        );

        tournamentListCache = undefined;
        invalidateTournamentMatches(id);
        return response.data;
    },

    async leave(id: number): Promise<void> {
        await apiClient.post(`/tournaments/${id}/leave`);

        tournamentListCache = undefined;
        invalidateTournamentMatches(id);
    },
};