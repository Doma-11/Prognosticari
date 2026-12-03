
import type { HTMLAttributes } from 'react';
import '../styles/components.css';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    padding?: 'small' | 'medium' | 'large';
}

function Card({
    padding = 'medium',
    className = '',
    children,
    ...props
}: CardProps) {
    return (
        <div
            className={`card card--${padding} ${className}`}
            {...props}
        >
            {children}
        </div>
    );
}

export default Card;
