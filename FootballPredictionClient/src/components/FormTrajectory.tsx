import { useEffect, useRef } from 'react';

interface Point {
    x: number;
    y: number;
}

export default function FormTrajectory({
    points,
    started,
}: {
    points: Point[];
    started: boolean;
}) {
    const lineRef = useRef<SVGPolylineElement>(null);
    const ballRef = useRef<SVGGElement>(null);
    const coordinates = points.map(({ x, y }) => `${x},${y}`).join(' ');
    const origin = points[0];

    useEffect(() => {
        const line = lineRef.current;
        const ball = ballRef.current;

        if (!line || !ball) {
            return;
        }

        const length = line.getTotalLength();

        function draw(progress: number) {
            if (!line || !ball) {
                return;
            }

            const point = line.getPointAtLength(length * progress);
            line.style.strokeDashoffset = String(1 - progress);
            ball.setAttribute(
                'transform',
                `translate(${point.x} ${point.y}) rotate(${progress * 360})`
            );
        }

        if (!started) {
            draw(0);
            return;
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            draw(1);
            return;
        }

        let frame = 0;
        const start = performance.now();

        function animate(now: number) {
            const elapsed = Math.min((now - start) / 950, 1);
            const progress = 1 - (1 - elapsed) ** 2;

            draw(progress);

            if (elapsed < 1) {
                frame = window.requestAnimationFrame(animate);
            }
        }

        draw(0);
        frame = window.requestAnimationFrame(animate);

        return () => window.cancelAnimationFrame(frame);
    }, [coordinates, started]);

    return (
        <>
            <polyline
                ref={lineRef}
                className="form-travel-line"
                points={coordinates}
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset="1"
            />

            <g
                ref={ballRef}
                transform={`translate(${origin.x} ${origin.y})`}
                aria-hidden="true"
            >
                <circle r="4" fill="#fff" stroke="currentColor" strokeWidth="1.1" />
                <polygon
                    points="0,-1.9 1.8,-0.6 1.1,1.5 -1.1,1.5 -1.8,-0.6"
                    fill="#172019"
                />
                <path
                    d="M0 -1.9V-3.4 M1.8 -.6L3.1 -1.1 M1.1 1.5L2 2.8 M-1.1 1.5L-2 2.8 M-1.8 -.6L-3.1 -1.1"
                    fill="none"
                    stroke="#172019"
                    strokeWidth="0.55"
                />
            </g>
        </>
    );
}