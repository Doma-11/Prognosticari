
import { useNavigate } from 'react-router-dom';
import EmptyState from '../components/EmptyState';

function NotFoundPage() {
    const navigate = useNavigate();

    return (
        <div className="page">
            <EmptyState
                title="404 — Page not found"
                description="The page you are looking for does not exist."
                actionLabel="Back to home"
                onAction={() => navigate('/')}
            />
        </div>
    );
}

export default NotFoundPage;
