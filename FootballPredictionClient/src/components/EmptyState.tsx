
import Button from './Button';
import '../styles/components.css';

interface EmptyStateProps {
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
}

function EmptyState({
    title,
    description,
    actionLabel,
    onAction
}: EmptyStateProps) {
    return (
        <div className="empty-state">
            <h3>{title}</h3>

            <p>{description}</p>

            {actionLabel && onAction && (
                <Button onClick={onAction}>
                    {actionLabel}
                </Button>
            )}
        </div>
    );
}

export default EmptyState;
