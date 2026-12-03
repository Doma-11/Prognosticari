import apiClient from './apiClient';
import type { PredictionResponse } from '../types/prediction';

export const playerApi = {
    async getPredictions(
        tournamentId: number,
        userId: number
    ): Promise<PredictionResponse[]> {
        const response = await apiClient.get<PredictionResponse[]>(
            `/tournaments/${tournamentId}/players/${userId}/predictions`
        );

        return response.data;
    },
};