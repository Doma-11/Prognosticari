import { useId, useRef } from 'react';

import type { TournamentParticipantResponse } from '../types/tournament';

interface ComparisonPlayerPickerProps {
    players: TournamentParticipantResponse[];
    viewerId: number;
    selectedIds: number[];
    multiple?: boolean;
    onChange: (ids: number[]) => void;
}

export default function ComparisonPlayerPicker({
    players,
    viewerId,
    selectedIds,
    multiple = false,
    onChange,
}: ComparisonPlayerPickerProps) {
    const groupId = useId();
    const detailsRef = useRef<HTMLDetailsElement>(null);
    const summaryRef = useRef<HTMLElement>(null);

    const selectedPlayer = players.find((player) => player.userId === selectedIds[0]);

    function playerName(player: TournamentParticipantResponse) {
        return player.userId === viewerId ? 'You' : player.userName;
    }

    const selectionLabel = multiple
        ? selectedIds.length > 0 ? `${selectedIds.length} selected` : 'Choose players'
        : selectedPlayer ? playerName(selectedPlayer) : 'Choose a player';

    return (
        <details
            ref={detailsRef}
            className="form-player-picker"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && detailsRef.current?.open) {
                    detailsRef.current.open = false;
                    summaryRef.current?.focus();
                }
            }}
        >
            <summary ref={summaryRef}>
                <strong>{multiple ? 'Compare players' : 'Compare with'}</strong>
                <span>{selectionLabel}</span>
            </summary>

            {multiple && (
                <div className="form-player-actions">
                    <button
                        type="button"
                        onClick={() => onChange(players.map((player) => player.userId))}
                    >
                        Select all
                    </button>
                    <button type="button" onClick={() => onChange([])}>
                        Clear
                    </button>
                    {players.some((player) => player.userId === viewerId) && (
                        <button type="button" onClick={() => onChange([viewerId])}>
                            Compare with me
                        </button>
                    )}
                </div>
            )}

            <div className="form-player-options form-player-options--fixed">
                {players.map((player) => {
                    const id = player.userId;
                    const checked = selectedIds.includes(id);

                    return (
                        <label key={id}>
                            <input
                                type={multiple ? 'checkbox' : 'radio'}
                                name={groupId}
                                checked={checked}
                                onChange={() => {
                                    if (multiple) {
                                        onChange(
                                            checked
                                                ? selectedIds.filter((item) => item !== id)
                                                : [...selectedIds, id]
                                        );
                                        return;
                                    }

                                    onChange([id]);

                                    if (detailsRef.current) {
                                        detailsRef.current.open = false;
                                        summaryRef.current?.focus();
                                    }
                                }}
                            />
                            <span title={playerName(player)}>{playerName(player)}</span>
                        </label>
                    );
                })}
            </div>
        </details>
    );
}