import React, { useEffect, useState } from 'react';
import axios from 'axios';
import EvidenceCard from './EvidenceCard';
import GanttTimeline from './GanttTimeline';
import { ShieldCheck, AlertTriangle, Search, Filter, LayoutGrid, List } from 'lucide-react';

const Dashboard = () => {
    const [anomalies, setAnomalies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedUser, setSelectedUser] = useState(null);
    const [filterSeverity, setFilterSeverity] = useState('ALL'); // ALL, CRITICAL, HIGH, MEDIUM
    const [searchTerm, setSearchTerm] = useState('');

    const fetchData = async () => {
        try {
            const response = await axios.get('http://localhost:8000/api/anomalies');
            setAnomalies(response.data);
        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleSelectUser = (username) => {
        setSelectedUser(username === selectedUser ? null : username);
    };

    const handleRefresh = () => {
        fetchData(); // Refresh list after dismiss/escalate
    };

    // Advanced Filtering Logic
    const filteredAnomalies = anomalies.filter(a => {
        // User Filter
        if (selectedUser && a.username !== selectedUser) return false;
        // Search Filter
        if (searchTerm && !a.username.toLowerCase().includes(searchTerm.toLowerCase()) &&
            !a.description.toLowerCase().includes(searchTerm.toLowerCase())) return false;
        // Severity Filter
        if (filterSeverity === 'CRITICAL' && a.risk_score < 90) return false;
        if (filterSeverity === 'HIGH' && (a.risk_score < 80 || a.risk_score >= 90)) return false;
        if (filterSeverity === 'MEDIUM' && (a.risk_score < 50 || a.risk_score >= 80)) return false;
        return true;
    });

    const highRiskCount = anomalies.filter(a => a.risk_score >= 80).length;

    return (
        <div className="flex h-screen bg-sentinel-dark overflow-hidden font-sans">

            {/* 1. Sidebar Panel */}
            <aside className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col">
                <div className="p-6 border-b border-gray-800 flex items-center mb-6">
                    <ShieldCheck className="w-8 h-8 text-sentinel-accent mr-3" />
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-white leading-none">SENTINEL</h1>
                        <span className="text-xs text-sentinel-accent tracking-widest uppercase">PRO-VISION</span>
                    </div>
                </div>

                <div className="px-4 mb-6">
                    <div className="bg-gray-800 rounded-lg p-3 flex items-center border border-gray-700">
                        <Search size={16} className="text-gray-500 mr-2" />
                        <input
                            type="text"
                            placeholder="Search entities..."
                            className="bg-transparent border-none text-sm text-white w-full focus:outline-none"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="px-4 space-y-2 flex-1">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">Jury Filters</h3>

                    <button
                        onClick={() => setFilterSeverity('ALL')}
                        className={`w-full text-left px-4 py-2 rounded text-sm font-medium transition-colors flex justify-between items-center ${filterSeverity === 'ALL' ? 'bg-gray-800 text-white' : 'text-gray-400 hover:bg-gray-800/50'}`}
                    >
                        <span>All Alerts</span>
                        <span className="bg-gray-700 text-xs px-2 py-0.5 rounded-full">{anomalies.length}</span>
                    </button>

                    <button
                        onClick={() => setFilterSeverity('CRITICAL')}
                        className={`w-full text-left px-4 py-2 rounded text-sm font-medium transition-colors flex justify-between items-center ${filterSeverity === 'CRITICAL' ? 'bg-red-900/20 text-red-500 border border-red-900/50' : 'text-gray-400 hover:bg-gray-800/50'}`}
                    >
                        <span className="flex items-center"><AlertTriangle size={12} className="mr-2" /> Critical ({'>'}=90)</span>
                        <span className="bg-red-900/50 text-xs px-2 py-0.5 rounded-full text-red-300">
                            {anomalies.filter(a => a.risk_score >= 90).length}
                        </span>
                    </button>

                    <button
                        onClick={() => setFilterSeverity('HIGH')}
                        className={`w-full text-left px-4 py-2 rounded text-sm font-medium transition-colors flex justify-between items-center ${filterSeverity === 'HIGH' ? 'bg-orange-900/20 text-orange-500 border border-orange-900/50' : 'text-gray-400 hover:bg-gray-800/50'}`}
                    >
                        <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-orange-500 mr-2" /> High (80-89)</span>
                    </button>

                    <button
                        onClick={() => setFilterSeverity('MEDIUM')}
                        className={`w-full text-left px-4 py-2 rounded text-sm font-medium transition-colors flex justify-between items-center ${filterSeverity === 'MEDIUM' ? 'bg-blue-900/20 text-blue-500 border border-blue-900/50' : 'text-gray-400 hover:bg-gray-800/50'}`}
                    >
                        <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-blue-500 mr-2" /> Medium (50-79)</span>
                    </button>
                </div>

                <div className="p-4 border-t border-gray-800 text-xs text-gray-600 text-center">
                    EagleEye Engine v2.0
                </div>
            </aside>

            {/* 2. Main Content Grid */}
            <main className="flex-1 p-6 overflow-hidden flex flex-col">
                {/* Header Widget */}
                <div className="flex justify-between items-end mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-white mb-1">Security Operations Center</h2>
                        <p className="text-gray-400 text-sm">Real-time insider threat monitoring • <span className="text-sentinel-accent">{filteredAnomalies.length} Active Targets</span></p>
                    </div>
                    <div className="flex items-center space-x-2 bg-gray-800 rounded-lg p-1 border border-gray-700">
                        <button className="p-2 text-gray-400 hover:text-white bg-gray-700 rounded"><LayoutGrid size={18} /></button>
                        <button className="p-2 text-gray-400 hover:text-white"><List size={18} /></button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full overflow-hidden">

                    {/* Widget A: Timeline (Top/Left typically, here spanning 2 cols) */}
                    <div className="lg:col-span-2 flex flex-col h-full bg-gray-900/50 rounded-xl border border-gray-800 backdrop-blur-sm overflow-hidden shadow-2xl">
                        <div className="p-4 border-b border-gray-800 flex justify-between items-center bg-gray-900/80">
                            <h3 className="font-bold text-gray-200 text-sm flex items-center">
                                <ActivityIcon /> TACTICAL TIMELINE {selectedUser ? `// FOCUS: ${selectedUser.toUpperCase()}` : ''}
                            </h3>
                            {selectedUser && (
                                <button onClick={() => setSelectedUser(null)} className="text-xs text-red-400 hover:underline">CLEAR FOCUS</button>
                            )}
                        </div>
                        <div className="flex-1 overflow-hidden relative p-2">
                            <GanttTimeline anomalies={filteredAnomalies} />
                        </div>
                    </div>

                    {/* Widget B: Evidence Feed (Right Col) */}
                    <div className="flex flex-col h-full bg-gray-900/30 rounded-xl border border-gray-800 overflow-hidden">
                        <div className="p-4 border-b border-gray-800 bg-gray-900/80">
                            <h3 className="font-bold text-gray-200 text-sm">THREAT STREAM</h3>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                            {loading ? (
                                <p className="text-gray-400 animate-pulse text-center mt-10">Scanning neuro-logs...</p>
                            ) : filteredAnomalies.length === 0 ? (
                                <div className="text-center mt-20">
                                    <ShieldCheck className="w-16 h-16 text-green-900 mx-auto mb-4" />
                                    <p className="text-gray-500">Sector Clear.</p>
                                </div>
                            ) : (
                                filteredAnomalies.map((anomaly) => (
                                    <EvidenceCard
                                        key={anomaly.id}
                                        anomaly={anomaly}
                                        onSelectUser={handleSelectUser}
                                        onActionComplete={handleRefresh}
                                        isSelected={selectedUser === anomaly.username}
                                    />
                                ))
                            )}
                        </div>
                    </div>

                </div>
            </main>
        </div>
    );
};

const ActivityIcon = () => (
    <svg className="w-4 h-4 mr-2 text-sentinel-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

export default Dashboard;
