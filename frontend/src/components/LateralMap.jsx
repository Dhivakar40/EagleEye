import React, { useEffect, useRef } from 'react';

const LateralMap = ({ data }) => {
    const canvasRef = useRef(null);

    useEffect(() => {
        if (!data || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const { nodes, links } = typeof data === 'string' ? JSON.parse(data) : data;

        // Reset
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Simple Force-Directed-ish layout
        // Center the attacker
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = 60; // Distance to targets

        const nodeMap = {};

        // Position nodes
        nodes.forEach((node, i) => {
            if (node.type === 'attacker') {
                nodeMap[node.id] = { x: centerX, y: centerY, color: '#ef4444' }; // Red
            } else {
                // Distribute targets in a circle
                // We need to know how many targets to distribute evenly
                const targetCount = nodes.length - 1;
                const angle = ((i - 1) / targetCount) * 2 * Math.PI;
                nodeMap[node.id] = {
                    x: centerX + radius * Math.cos(angle),
                    y: centerY + radius * Math.sin(angle),
                    color: '#f97316' // Orange
                };
            }
        });

        // Draw Links
        links.forEach(link => {
            const start = nodeMap[link.source];
            const end = nodeMap[link.target];

            if (start && end) {
                ctx.beginPath();
                ctx.moveTo(start.x, start.y);
                ctx.lineTo(end.x, end.y);
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        });

        // Draw Nodes
        nodes.forEach(node => {
            const pos = nodeMap[node.id];

            // Halo for attacker
            if (node.type === 'attacker') {
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 10, 0, 2 * Math.PI);
                ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
                ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(pos.x, pos.y, node.type === 'attacker' ? 5 : 4, 0, 2 * Math.PI);
            ctx.fillStyle = pos.color;
            ctx.fill();

            // Label
            ctx.fillStyle = '#9ca3af'; // Gray-400
            ctx.font = '8px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(node.id, pos.x, pos.y + 15);
        });

    }, [data]);

    return (
        <div className="flex flex-col items-center bg-black/20 rounded p-2 border border-gray-800">
            <h4 className="text-[10px] uppercase font-bold text-gray-500 mb-1 tracking-wider">Lateral Impact Map</h4>
            <canvas ref={canvasRef} width={200} height={150} className="w-full h-auto" />
        </div>
    );
};

export default LateralMap;
