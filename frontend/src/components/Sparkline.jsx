import React from 'react';

const Sparkline = ({ data, width = 100, height = 30 }) => {
    if (!data || data.length < 2) return null;

    const max = Math.max(...data.map(d => d.risk_score), 100);
    const min = 0;

    // Calculate points
    const points = data.map((d, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((d.risk_score - min) / (max - min)) * height;
        return `${x},${y}`;
    }).join(' ');

    // Fill area
    const areaPoints = `${points} ${width},${height} 0,${height}`;

    const last = data[data.length - 1];
    const isHighRisk = last.risk_score > 80;
    const color = isHighRisk ? "#ef4444" : "#f97316"; // Red or Orange

    return (
        <svg width={width} height={height} className="overflow-visible">
            <defs>
                <linearGradient id={`grad-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
            </defs>
            <polygon points={areaPoints} fill={`url(#grad-${color})`} />
            <polyline
                fill="none"
                stroke={color}
                strokeWidth="1.5"
                points={points}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            {/* Dot at the end */}
            <circle cx={width} cy={height - ((last.risk_score - min) / (max - min)) * height} r="2" fill={color} />
        </svg>
    );
};

export default Sparkline;
