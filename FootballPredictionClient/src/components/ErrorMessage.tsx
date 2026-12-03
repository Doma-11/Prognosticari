
import Button from './Button';
import '../styles/components.css';

interface ErrorMessageProps {
    message: string;
    onRetry?: () => void;
}

function ErrorMessage({
    message,
    onRetry
}: ErrorMessageProps) {
    return (
        <div className="error-message" role="alert">
            <h3>Something went wrong</h3>

            <p>{message}</p>

            {onRetry && (
                <Button variant="secondary" onClick={onRetry}>
                    Try again
                </Button>
            )}
        </div>
    );
}

export default ErrorMessage;
