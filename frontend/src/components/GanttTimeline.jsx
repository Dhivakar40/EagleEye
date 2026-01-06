import React, { useState, useEffect } from 'react';
import { format, subMinutes } from 'date-fns';
import { ArrowLeft, Activity } from 'lucide-react';
import axios from 'axios';

const GanttTimeline = ({ anomalies }) => {
    const [selectedAnomaly, setSelectedAnomaly] = useState(null);
    const [sessionLogs, setSessionLogs] = useState([]);
    const [loading, setLoading] = useState(false);

    // Group anomalies by Date (existing logic)
    const grouped = anomalies.reduce((acc, curr) => {
        const date = format(new Date(curr.timestamp), 'yyyy-MM-dd');
        if (!acc[date]) acc[date] = [];
        acc[date].push(curr);
        return acc;
    }, {});

    const dates = Object.keys(grouped).sort().reverse().slice(0, 5);

    useEffect(() => {
        if (selectedAnomaly) {
            fetchSessionLogs();
        }
    }, [selectedAnomaly]);

    const fetchSessionLogs = async () => {
        setLoading(true);
        try {
            const end = new Date(selectedAnomaly.timestamp).toISOString();
            const start = subMinutes(new Date(selectedAnomaly.timestamp), 60).toISOString();
            const res = await axios.get(`http://localhost:8000/api/logs?start=${start}&end=${end}`);
            setSessionLogs(res.data);
        } catch (error) {
            console.error("Failed to fetch session logs", error);
        } finally {
            setLoading(false);
        }
    };

    if (selectedAnomaly) {
        return (
            <div className="w-full h-full p-4 bg-gray-900/50 rounded-lg border border-gray-700 overflow-y-auto">
                <button
                    onClick={() => setSelectedAnomaly(null)}
                    className="flex items-center text-xs text-gray-400 hover:text-white mb-4 transition-colors"
                >
                    <ArrowLeft size={14} className="mr-1" /> Back to 24h View
                </button>

                <div className="mb-4">
                    <h3 className="text-gray-200 font-bold flex items-center">
                        <Activity size={16} className="text-sentinel-accent mr-2" />
                        Session Replay: {selectedAnomaly.username}
                    </h3>
                    <p className="text-xs text-gray-500 font-mono">
                        Approaching {selectedAnomaly.description} ({format(new Date(selectedAnomaly.timestamp), 'HH:mm')})
                    </p>
                </div>

                {loading ? (
                    <div className="text-center text-gray-500 py-10 animate-pulse">Loading trace...</div>
                ) : (
                    <div className="space-y-2 relative border-l border-gray-700 ml-2 pl-4">
                        {sessionLogs.map((log, idx) => (
                            <div key={idx} className="relative group">
                                <div className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border border-gray-900 ${log.event_type === 'AUTH_LOGIN' ? 'bg-green-500' :
                                        log.event_type === 'FILE_ACCESS' ? 'bg-blue-500' :
                                            log.volume_mb > 10 ? 'bg-red-500' : 'bg-gray-600'
                                    }`} />
                                <div className="text-xs text-gray-400 font-mono mb-0.5">
                                    {format(new Date(log.timestamp), 'HH:mm:ss')} <span className="text-gray-600">|</span> {log.event_type}
                                </div>
                                <div className="text-sm text-gray-300 bg-gray-800/40 p-2 rounded border border-gray-700/50 hover:bg-gray-800 transition-colors">
                                    {log.details}
                                    {log.volume_mb > 0 && <span className="ml-2 text-xs text-orange-400 font-mono">({Math.round(log.volume_mb)}MB)</span>}
                                </div>
                            </div>
                        ))}
                        {sessionLogs.length === 0 && <div className="text-gray-500 italic">No activity found in the hour prior.</div>}

                        {/* The Impact Event */}
                        <div className="relative mt-4 pt-4 border-t border-red-900/30">
                            <div className="absolute -left-[23px] top-6 w-3 h-3 rounded-full bg-red-600 border-2 border-gray-900 animate-pulse" />
                            <div className="text-red-400 font-bold text-sm bg-red-900/10 p-2 rounded border border-red-900/50">
                                🚨 DETECTED: {selectedAnomaly.description}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="w-full h-full overflow-y-auto custom-scrollbar p-2">
            {dates.length === 0 && <div className="text-center text-gray-500 mt-10">No data to display</div>}

            {dates.map(date => (
                <div key={date} className="mb-6">
                    <h4 className="text-sm font-mono text-gray-400 mb-2 border-b border-gray-700 pb-1">{date}</h4>
                    <div className="relative h-12 bg-gray-800/50 rounded-md w-full flex items-center px-4">
                        {/* Hour markers */}
                        {[0, 6, 12, 18, 24].map(h => (
                            <div key={h} className="absolute h-full border-l border-gray-700/30 text-[10px] text-gray-600 pt-1 pl-1" style={{ left: `${(h / 24) * 100}%` }}>
                                {h}:00
                            </div>
                        ))}

                        {/* Anomalies */}
                        {grouped[date].map(event => {
                            const dateObj = new Date(event.timestamp);
                            const hours = dateObj.getHours() + dateObj.getMinutes() / 60;
                            const left = (hours / 24) * 100;

                            return (
                                <div
                                    key={event.id}
                                    onClick={() => setSelectedAnomaly(event)}
                                    className="absolute h-8 w-1 bg-red-500 rounded-full hover:scale-150 hover:w-2 transition-all cursor-pointer group z-10 hover:bg-red-400"
                                    style={{ left: `${left}%`, top: '8px' }}
                                >
                                    <div className="hidden group-hover:block absolute bottom-full mb-1 left-1/2 -translate-x-1/2 w-48 bg-black border border-gray-700 p-2 rounded text-xs z-20 shadow-xl pointer-events-none">
                                        <div className="font-bold text-red-400">{event.description}</div>
                                        <div>{format(dateObj, 'HH:mm')}</div>
                                        <div className="text-[10px] text-gray-500 mt-1">Click to replay session</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
    );
};

export default GanttTimeline;
