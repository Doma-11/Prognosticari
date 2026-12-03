
import '../styles/components.css';

interface LoadingSpinnerProps {
    message?: string;
}

function LoadingSpinner({
    message = 'Loading...'
}: LoadingSpinnerProps) {
    return (
        <div className="loading-state" role="status">
            <div className="loading-spinner" aria-hidden="true" />
            <p>{message}</p>
        </div>
    );
}

export default LoadingSpinner;
