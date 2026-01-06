import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { XCircle, CheckCircle, AlertOctagon, User, ShieldAlert, Activity, GitBranch } from 'lucide-react';
import axios from 'axios';
import Sparkline from './Sparkline';
import LateralMap from './LateralMap';

const EvidenceCard = ({ anomaly, onSelectUser, onActionComplete, isSelected }) => {
    const [actionLoading, setActionLoading] = useState(false);
    const [localStatus, setLocalStatus] = useState(anomaly.status);
    const [trendData, setTrendData] = useState([]);
    const [dismissReason, setDismissReason] = useState("");
    const [showDismissInput, setShowDismissInput] = useState(false);

    useEffect(() => {
        // Fetch risk trend
        const fetchTrend = async () => {
            try {
                const res = await axios.get(`http://localhost:8000/api/anomalies/${anomaly.username}/history`);
                setTrendData(res.data);
            } catch (e) { console.error("Trend fetch failed", e); }
        };
        fetchTrend();
    }, [anomaly.username]);

    const getRiskColor = (score) => {
        if (score >= 80) return 'text-red-500 bg-red-500/10 border-red-500/50';
        if (score >= 50) return 'text-orange-500 bg-orange-500/10 border-orange-500/50';
        return 'text-blue-500 bg-blue-500/10 border-blue-500/50';
    };

    const handleTriage = async (e, status) => {
        e.stopPropagation();
        if (status === 'DISMISSED' && !showDismissInput) {
            setShowDismissInput(true);
            return;
        }

        setActionLoading(true);
        try {
            await axios.patch(`http://localhost:8000/api/anomalies/${anomaly.id}?status=${status}&reason=${dismissReason}`);
            setLocalStatus(status);
            if (onActionComplete) onActionComplete();
        } catch (error) {
            console.error("Triage error", error);
        } finally {
            setActionLoading(false);
        }
    };

    // Parse Features and Graph
    const features = anomaly.feature_contributions ? JSON.parse(anomaly.feature_contributions) : null;
    const graphData = anomaly.graph_data ? JSON.parse(anomaly.graph_data) : null;

    if (localStatus === 'DISMISSED') return null;

    return (
        <div
            onClick={() => onSelectUser(anomaly.username)}
            className={`bg-gray-900/80 border rounded-lg p-4 transition-all cursor-pointer group relative overflow-hidden backdrop-blur-sm
                ${isSelected ? 'border-sentinel-accent ring-1 ring-sentinel-accent bg-gray-800/80' : 'border-gray-800 hover:border-gray-600'}
            `}
        >
            {actionLoading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-20">
                    <span className="text-xs text-shimmer animate-pulse">Processing...</span>
                </div>
            )}

            {/* Header: Score & Badge */}
            <div className="flex justify-between items-start mb-3">
                <div className="flex items-center space-x-2">
                    <div className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getRiskColor(anomaly.risk_score)}`}>
                        MITRE {anomaly.mitre_id || 'T1204'}
                    </div>
                    {localStatus === 'ESCALATED' && (
                        <div className="px-2 py-0.5 rounded text-[10px] font-bold border border-yellow-500/50 text-yellow-500 bg-yellow-500/10 animate-pulse">
                            🟡 TICKET #404
                        </div>
                    )}
                </div>
                <div className="text-right">
                    <span className={`text-base font-bold font-mono ${anomaly.risk_score > 80 ? 'text-red-500' : 'text-orange-500'}`}>
                        {Math.round(anomaly.risk_score)}
                    </span>
                    <div className="text-[10px] text-gray-500 uppercase tracking-wide">Risk Score</div>
                </div>
            </div>

            {/* Subject Identity & Sparkline */}
            <div className="flex justify-between items-end mb-4 border-b border-gray-800 pb-3">
                <div className="flex items-center space-x-2">
                    <User size={16} className="text-gray-400" />
                    <div>
                        <div className="text-sm text-gray-200 font-semibold">{anomaly.username}</div>
                        <div className="text-xs text-gray-500">{anomaly.role}</div>
                    </div>
                </div>
                <div className="w-24 flex flex-col items-end">
                    <Sparkline data={trendData} width={80} height={25} />
                    <span className="text-[9px] text-gray-600 mt-0.5">7-Day Trend</span>
                </div>
            </div>

            <h3 className="font-semibold text-gray-100 mb-2 text-sm leading-snug">{anomaly.description}</h3>

            {/* Content Grid: Features | Graph | Actions */}
            <div className="space-y-4">

                {/* 1. Reasoning Breakdown (Explainable AI) */}
                {features && (
                    <div className="space-y-1">
                        <div className="text-[10px] text-gray-500 uppercase flex items-center"><Activity size={10} className="mr-1" /> Reasoning Breakdown</div>
                        <div className="space-y-1">
                            {Object.entries(features).map(([key, value]) => (
                                <div key={key} className="flex items-center text-xs">
                                    <span className="w-20 text-gray-400 truncate">{key}</span>
                                    <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden mx-2">
                                        <div
                                            className="h-full bg-sentinel-accent"
                                            style={{ width: `${value * 100}%` }}
                                        />
                                    </div>
                                    <span className="text-[10px] text-gray-500 w-6 text-right">{(value * 100).toFixed(0)}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 2. Lateral Map (Visual Graph) */}
                {graphData && (
                    <div>
                        <div className="text-[10px] text-gray-500 uppercase mb-1 flex items-center"><GitBranch size={10} className="mr-1" /> Network Impact</div>
                        <LateralMap data={graphData} />
                    </div>
                )}

                {/* 3. Blast Radius */}
                {anomaly.assets_at_risk && (
                    <div className="bg-red-900/10 border border-red-900/20 p-2 rounded">
                        <div className="flex items-center space-x-1 mb-1">
                            <ShieldAlert size={10} className="text-red-400" />
                            <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider">Assets at Risk</span>
                        </div>
                        <div className="text-xs text-gray-300">
                            {anomaly.assets_at_risk}
                        </div>
                    </div>
                )}
            </div>

            {/* Lifecycle Actions */}
            <div className="flex space-x-2 mt-4 pt-3 border-t border-gray-800">
                {showDismissInput ? (
                    <div className="flex flex-1 space-x-2 animate-in fade-in slide-in-from-bottom-2">
                        <select
                            className="flex-1 bg-gray-900 border border-gray-700 text-xs text-gray-300 rounded focus:border-sentinel-accent outline-none p-1"
                            value={dismissReason}
                            onChange={(e) => setDismissReason(e.target.value)}
                        >
                            <option value="">Select Reason...</option>
                            <option value="False Positive">False Positive</option>
                            <option value="Admin Task">Known Admin Task</option>
                            <option value="Testing">Security Testing</option>
                        </select>
                        <button
                            onClick={(e) => handleTriage(e, 'DISMISSED')}
                            disabled={!dismissReason}
                            className="bg-gray-700 hover:bg-gray-600 text-white text-xs px-3 rounded disabled:opacity-50"
                        >
                            Confirm
                        </button>
                    </div>
                ) : (
                    <>
                        <button
                            onClick={(e) => handleTriage(e, 'ESCALATED')}
                            className="flex-1 bg-red-600/10 hover:bg-red-600/20 text-red-500 text-xs py-2 rounded border border-red-600/20 flex items-center justify-center space-x-1 transition-colors"
                        >
                            <AlertOctagon size={14} /> <span>Escalate</span>
                        </button>
                        <button
                            onClick={(e) => handleTriage(e, 'DISMISSED')}
                            className="flex-1 bg-gray-700/30 hover:bg-gray-700/50 text-gray-400 text-xs py-2 rounded border border-gray-700 flex items-center justify-center space-x-1 transition-colors"
                        >
                            <CheckCircle size={14} /> <span>Dismiss</span>
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default EvidenceCard;
