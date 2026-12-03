
export interface CreateTournamentRequest {
    name: string;
    seasonId: number;
    startDate: string;
    endDate: string;
}

export interface CreatedTournamentResponse {
    id: number;
    name: string;
    invitationCode: string;
}

export interface TournamentResponse {
    id: number;
    name: string;
    seasonId: number;
    startDate: string;
    endDate: string;
    createdByUserId: number;
    participantCount: number;
    invitationCode?: string | null;
}

export interface JoinTournamentRequest {
    invitationCode: string;
}

export interface JoinTournamentResponse {
    tournamentId: number;
    tournamentName: string;
    joinedAt: string;
}

export interface TournamentParticipantResponse {
    userId: number;
    userName: string;
    totalPoints: number;
    joinedAt: string;
}

export interface UpdateTournamentRequest {
    name: string;
    startDate: string;
    endDate: string;
}
