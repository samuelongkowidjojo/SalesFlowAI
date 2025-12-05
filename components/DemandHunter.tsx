
import React, { useState, useEffect } from 'react';
import { analyzeMarketDemand, getDailyMarketTrends, generateBusinessSolution } from '../services/geminiService';
import { MarketTrends, TrendItem, BusinessSolution } from '../types';

const DemandHunter: React.FC = () => {
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState<string | null>(null);
    const [sources, setSources] = useState<any[]>([]);
    
    // Market Trends State
    const [trends, setTrends] = useState<MarketTrends | null>(null);
    const [loadingTrends, setLoadingTrends] = useState(true);
    const [loadingProgress, setLoadingProgress] = useState(0); // 0 to 100
    const [selectedTrend, setSelectedTrend] = useState<TrendItem | null>(null);

    // Solution Generator State
    const [showSolutionModal, setShowSolutionModal] = useState(false);
    const [solutionResult, setSolutionResult] = useState<BusinessSolution | null>(null);
    const [isGeneratingSolution, setIsGeneratingSolution] = useState(false);

    // Initial Fetch for Market Pulse
    useEffect(() => {
        const fetchTrends = async () => {
            // Fake progress animation
            const interval = setInterval(() => {
                setLoadingProgress(prev => {
                    if (prev >= 90) return prev;
                    return prev + 10;
                });
            }, 500);

            try {
                const data = await getDailyMarketTrends();
                clearInterval(interval);
                setLoadingProgress(100);
                setTrends(data);
            } catch (err) {
                console.error("Failed to fetch trends", err);
                clearInterval(interval);
            } finally {
                setTimeout(() => setLoadingTrends(false), 500); // Slight delay for smooth UI
            }
        };
        fetchTrends();
    }, []);

    const handleAnalyze = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!query.trim()) return;

        setLoading(true);
        setReport(null);
        setSources([]);

        try {
            const result = await analyzeMarketDemand(query);
            setReport(result.text);
            setSources(result.sources);
        } catch (error) {
            alert("Gagal menganalisis. Pastikan koneksi aman dan API Key valid.");
        } finally {
            setLoading(false);
        }
    };

    const handleGenerateSolution = async () => {
        if (!selectedTrend) return;
        setIsGeneratingSolution(true);
        setShowSolutionModal(true); // Open modal immediately with loading state
        
        try {
            const solution = await generateBusinessSolution(selectedTrend);
            setSolutionResult(solution);
        } catch (error) {
            console.error(error);
            alert("Gagal merancang solusi.");
            setShowSolutionModal(false);
        } finally {
            setIsGeneratingSolution(false);
        }
    };

    const TrendCard = ({ title, items, icon, color }: { title: string, items: TrendItem[], icon: string, color: string }) => (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col h-full">
            <h4 className={`font-bold text-lg mb-4 flex items-center gap-2 ${color}`}>
                <i className={`fa-solid ${icon}`}></i> {title}
            </h4>
            <div className="space-y-3 flex-1">
                {items.slice(0, 5).map((item, idx) => (
                    <div 
                        key={idx} 
                        onClick={() => setSelectedTrend(item)}
                        className="p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 border border-transparent hover:border-slate-300 transition group"
                    >
                        <div className="flex justify-between items-start mb-1">
                            <span className="font-bold text-slate-700 text-sm group-hover:text-indigo-600 line-clamp-1">{item.title}</span>
                            <span className="text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-medium whitespace-nowrap">{item.region}</span>
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-2">{item.insight}</p>
                    </div>
                ))}
            </div>
            {/* Removed View All Button as requested */}
        </div>
    );

    return (
        <div className="flex flex-col gap-6 pb-12">
            
            {/* --- MODAL 1: TREND DETAILS --- */}
            {selectedTrend && !showSolutionModal && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl relative">
                        <button 
                            onClick={() => setSelectedTrend(null)}
                            className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
                        >
                            <i className="fa-solid fa-times text-xl"></i>
                        </button>
                        
                        <h3 className="text-xl font-bold text-slate-800 mb-2">{selectedTrend.title}</h3>
                        <div className="flex gap-2 mb-4">
                            <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-1 rounded">
                                <i className="fa-solid fa-map-pin mr-1"></i> {selectedTrend.region}
                            </span>
                            <span className="bg-green-100 text-green-700 text-xs font-bold px-2 py-1 rounded">
                                <i className="fa-solid fa-chart-line mr-1"></i> {selectedTrend.volume}
                            </span>
                        </div>
                        
                        <div className="bg-slate-50 p-4 rounded-lg border-l-4 border-indigo-500 mb-4">
                            <p className="text-sm text-slate-700 italic">"{selectedTrend.insight}"</p>
                        </div>

                        <div className="mb-6">
                            <p className="text-xs font-bold text-slate-500 uppercase mb-2">How to Verify / Access Data:</p>
                            <div className="bg-yellow-50 border border-yellow-100 p-3 rounded text-sm text-yellow-800 flex gap-3">
                                <i className="fa-solid fa-key mt-1"></i>
                                <p>{selectedTrend.source_tip}</p>
                            </div>
                        </div>

                        <div className="flex gap-2">
                             <button 
                                onClick={() => setSelectedTrend(null)}
                                className="flex-1 bg-slate-100 text-slate-600 py-3 rounded-lg font-bold hover:bg-slate-200"
                            >
                                Close
                            </button>
                            <button 
                                onClick={handleGenerateSolution}
                                className="flex-1 bg-gradient-to-r from-rose-500 to-indigo-600 text-white py-3 rounded-lg font-bold hover:opacity-90 shadow-lg flex items-center justify-center gap-2"
                            >
                                <i className="fa-solid fa-lightbulb"></i> Buat Solusi Bisnis
                            </button>
                        </div>
                    </div>
                </div>
            )}

             {/* --- MODAL 3: BUSINESS SOLUTION GENERATOR --- */}
             {showSolutionModal && (
                <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl max-w-2xl w-full p-0 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6 text-white flex justify-between items-start">
                            <div>
                                <h3 className="text-2xl font-bold flex items-center gap-2">
                                    <i className="fa-solid fa-rocket"></i> AI Business Architect
                                </h3>
                                <p className="text-indigo-100 text-sm mt-1">Designing a vehicle to capitalize on: <strong>{selectedTrend?.title}</strong></p>
                            </div>
                            <button onClick={() => setShowSolutionModal(false)} className="text-white/70 hover:text-white">
                                <i className="fa-solid fa-times text-2xl"></i>
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
                            {isGeneratingSolution ? (
                                <div className="flex flex-col items-center justify-center py-12">
                                    <div className="w-16 h-16 bg-white rounded-xl shadow-lg flex items-center justify-center mb-6 animate-bounce">
                                        <i className="fa-solid fa-wand-magic-sparkles text-3xl text-indigo-600"></i>
                                    </div>
                                    <h4 className="text-xl font-bold text-slate-800 mb-2">Merancang Model Bisnis...</h4>
                                    <p className="text-slate-500 text-center max-w-sm">AI sedang menganalisis gap pasar, menentukan harga, dan strategi marketing.</p>
                                </div>
                            ) : solutionResult ? (
                                <div className="space-y-6">
                                    <div className="bg-white p-6 rounded-xl border-l-4 border-indigo-500 shadow-sm">
                                        <p className="text-xs font-bold text-indigo-500 uppercase mb-1">Nama Produk / Brand</p>
                                        <h2 className="text-3xl font-extrabold text-slate-800">{solutionResult.productName}</h2>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100">
                                            <h5 className="font-bold text-slate-700 mb-2 flex items-center gap-2"><i className="fa-solid fa-car"></i> The Concept (Vehicle)</h5>
                                            <p className="text-sm text-slate-600 leading-relaxed">{solutionResult.concept}</p>
                                        </div>
                                        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100">
                                            <h5 className="font-bold text-slate-700 mb-2 flex items-center gap-2"><i className="fa-solid fa-bullseye"></i> Target Market</h5>
                                            <p className="text-sm text-slate-600 leading-relaxed">{solutionResult.targetMarket}</p>
                                        </div>
                                    </div>

                                    <div className="bg-yellow-50 p-5 rounded-xl border border-yellow-100">
                                        <h5 className="font-bold text-yellow-800 mb-2 flex items-center gap-2"><i className="fa-solid fa-star"></i> Unique Selling Proposition (USP)</h5>
                                        <p className="text-sm text-yellow-900 font-medium">{solutionResult.usp}</p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                         <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100">
                                            <h5 className="font-bold text-slate-700 mb-2 flex items-center gap-2"><i className="fa-solid fa-tag"></i> Pricing Strategy</h5>
                                            <p className="text-sm text-slate-600 leading-relaxed">{solutionResult.pricingStrategy}</p>
                                        </div>
                                        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100">
                                            <h5 className="font-bold text-slate-700 mb-2 flex items-center gap-2"><i className="fa-solid fa-bullhorn"></i> Marketing Hook</h5>
                                            <p className="text-sm text-slate-600 leading-relaxed italic">"{solutionResult.marketingAngle}"</p>
                                        </div>
                                    </div>
                                    
                                    <button 
                                        onClick={() => setShowSolutionModal(false)}
                                        className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold hover:bg-slate-900 shadow-lg"
                                    >
                                        Simpan Ide Ini (Save to Notes)
                                    </button>
                                </div>
                            ) : (
                                <p className="text-center text-red-500">Gagal generate solusi.</p>
                            )}
                        </div>
                    </div>
                </div>
             )}


            {/* Header / Input Section */}
            <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-rose-600 rounded-xl flex items-center justify-center shadow-lg">
                        <i className="fa-solid fa-crosshairs text-white text-2xl"></i>
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800">AI Demand Hunter</h2>
                        <p className="text-slate-500">Market Psychology Analyzer: From Pain to Hope</p>
                    </div>
                </div>

                <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-lg p-4 mb-6 text-white text-sm flex items-start gap-3 shadow-md">
                    <i className="fa-solid fa-lightbulb text-yellow-400 mt-1"></i>
                    <div>
                        <p className="font-bold text-yellow-400 mb-1">Business Philosophy: The Golden Bridge</p>
                        <p className="text-slate-300 leading-relaxed">
                            Bisnis adalah <strong>KENDARAAN</strong> untuk membawa customer keluar dari 
                            masalah (Pain/Neraka) menuju kondisi ideal yang mereka impikan (Hope/Surga).
                        </p>
                    </div>
                </div>

                <form onSubmit={handleAnalyze} className="relative max-w-3xl">
                    <input 
                        type="text" 
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Masukkan niche/topik (Contoh: 'obat jerawat', 'belajar coding', 'katering diet')" 
                        className="w-full pl-6 pr-32 py-4 rounded-xl border-2 border-slate-200 focus:border-rose-500 focus:ring-0 outline-none text-lg shadow-sm"
                        disabled={loading}
                    />
                    <button 
                        type="submit" 
                        disabled={loading}
                        className="absolute right-2 top-2 bottom-2 bg-rose-600 hover:bg-rose-700 text-white font-bold px-6 rounded-lg transition disabled:opacity-70 flex items-center gap-2"
                    >
                        {loading ? (
                            <><i className="fa-solid fa-spinner fa-spin"></i> Analyzing...</>
                        ) : (
                            <><i className="fa-solid fa-magnifying-glass"></i> Analyze</>
                        )}
                    </button>
                </form>
            </div>

            {/* MARKET PULSE DASHBOARD (Auto-Loaded) */}
            {!report && !loading && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                            <h3 className="text-lg font-bold text-slate-700 uppercase tracking-wide">Indonesia Market Pulse (Live)</h3>
                        </div>
                        {loadingTrends && (
                            <span className="text-xs text-slate-500 font-mono">{loadingProgress}% Scanned</span>
                        )}
                    </div>
                    
                    {/* Progress Bar for Loading */}
                    {loadingTrends && (
                        <div className="w-full bg-slate-200 rounded-full h-1.5 mb-4 overflow-hidden">
                            <div 
                                className="bg-rose-500 h-1.5 rounded-full transition-all duration-300 ease-out" 
                                style={{ width: `${loadingProgress}%` }}
                            ></div>
                        </div>
                    )}

                    {loadingTrends && loadingProgress < 100 ? (
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[1,2,3,4].map(i => (
                                <div key={i} className="h-64 bg-slate-100 rounded-xl border border-slate-200 p-4 flex flex-col gap-4">
                                     <div className="h-6 w-1/2 bg-slate-200 rounded animate-pulse"></div>
                                     <div className="flex-1 space-y-3">
                                        {[1,2,3,4,5].map(j => (
                                            <div key={j} className="h-8 bg-slate-200 rounded animate-pulse"></div>
                                        ))}
                                     </div>
                                </div>
                            ))}
                        </div>
                    ) : trends ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                            <TrendCard 
                                title="Barang Terlaris" 
                                items={trends.products} 
                                icon="fa-box-open" 
                                color="text-blue-600" 
                            />
                            <TrendCard 
                                title="Jasa Terlaris" 
                                items={trends.services} 
                                icon="fa-hand-holding-hand" 
                                color="text-indigo-600"
                            />
                            <TrendCard 
                                title="Keluhan (Pain)" 
                                items={trends.complaints} 
                                icon="fa-triangle-exclamation" 
                                color="text-red-600" 
                            />
                            <TrendCard 
                                title="Impian (Hope)" 
                                items={trends.wishes} 
                                icon="fa-wand-magic-sparkles" 
                                color="text-yellow-600" 
                            />
                        </div>
                    ) : (
                        <div className="p-4 bg-red-50 text-red-600 rounded-lg">Gagal memuat tren pasar.</div>
                    )}
                </div>
            )}

            {/* Result Section */}
            <div className={`flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col min-h-[60vh] ${!report && !loading ? 'hidden' : ''}`}>
                
                {loading && (
                    <div className="flex flex-col items-center justify-center h-full p-12 text-center">
                        <div className="relative mb-8">
                            <div className="w-20 h-20 border-4 border-rose-100 border-t-rose-600 rounded-full animate-spin"></div>
                            <i className="fa-solid fa-brain absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-rose-300 text-2xl"></i>
                        </div>
                        <h3 className="text-xl font-bold text-slate-700 mb-2">Sedang Menggali "Pain & Hope"...</h3>
                        <p className="text-slate-500 animate-pulse">Mencari curhatan di sosmed, keluhan di forum, dan impian terpendam...</p>
                    </div>
                )}

                {report && (
                    <div className="p-8">
                        <div className="max-w-4xl mx-auto">
                            {/* Sources Banner */}
                            {sources.length > 0 && (
                                <div className="mb-8 p-4 bg-slate-50 rounded-lg border border-slate-200">
                                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
                                        <i className="fa-solid fa-link"></i> Verified Data Sources
                                    </h4>
                                    <div className="flex flex-wrap gap-2">
                                        {sources.slice(0, 5).map((s, i) => s.web?.uri ? (
                                            <a key={i} href={s.web.uri} target="_blank" rel="noreferrer" className="text-[10px] bg-white border border-slate-200 px-2 py-1 rounded text-blue-600 hover:underline truncate max-w-[200px]">
                                                {s.web.title || new URL(s.web.uri).hostname}
                                            </a>
                                        ) : null)}
                                        {sources.length > 5 && <span className="text-[10px] text-slate-400 self-center">+{sources.length - 5} more</span>}
                                    </div>
                                </div>
                            )}

                            {/* Markdown Report Content */}
                            <div className="prose prose-slate max-w-none prose-headings:text-rose-700 prose-headings:font-bold prose-a:text-blue-600 prose-strong:text-slate-800">
                                <div className="whitespace-pre-wrap leading-relaxed font-sans text-slate-700">
                                    {report.split('\n').map((line, idx) => {
                                        if (line.trim().includes('PHASE 1')) {
                                            return (
                                                <div key={idx} className="bg-red-50 border-l-4 border-red-500 p-4 mt-8 mb-4 rounded-r-lg">
                                                    <h3 className="text-xl font-bold text-red-800 m-0"><i className="fa-solid fa-fire mr-2"></i>{line.replace(/###/g, '')}</h3>
                                                </div>
                                            );
                                        }
                                        if (line.trim().includes('PHASE 2')) {
                                            return (
                                                <div key={idx} className="bg-yellow-50 border-l-4 border-yellow-500 p-4 mt-8 mb-4 rounded-r-lg">
                                                    <h3 className="text-xl font-bold text-yellow-800 m-0"><i className="fa-solid fa-sun mr-2"></i>{line.replace(/###/g, '')}</h3>
                                                </div>
                                            );
                                        }
                                        if (line.trim().includes('PHASE 3')) {
                                            return (
                                                <div key={idx} className="bg-indigo-50 border-l-4 border-indigo-500 p-4 mt-8 mb-4 rounded-r-lg">
                                                    <h3 className="text-xl font-bold text-indigo-800 m-0"><i className="fa-solid fa-rocket mr-2"></i>{line.replace(/###/g, '')}</h3>
                                                </div>
                                            );
                                        }
                                        if (line.trim().startsWith('### ')) {
                                            return <h3 key={idx} className="text-lg font-bold text-slate-800 mt-6 mb-2 border-b pb-1">{line.replace('### ', '')}</h3>;
                                        }
                                        if (line.trim().startsWith('"') || line.trim().startsWith('>')) {
                                            return <p key={idx} className="italic text-slate-600 border-l-2 border-slate-300 pl-4 py-1 my-2 bg-slate-50">{line.replace('>', '')}</p>;
                                        }
                                        if (line.trim().startsWith('- ')) {
                                            return <li key={idx} className="ml-4 mb-1 list-disc pl-1">{line.replace('- ', '')}</li>;
                                        }
                                        return <p key={idx} className="mb-2">{line}</p>;
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DemandHunter;
