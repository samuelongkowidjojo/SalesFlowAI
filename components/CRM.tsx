import React, { useState, useEffect } from 'react';
import { onSnapshot, orderBy, query, addDoc } from 'firebase/firestore';
import { getUserCollection } from '../services/firebase';
import { Lead, LeadStatus, ProductContext, GeneratedContent, Prospect } from '../types';
import { generateNurturingSequence, analyzeLeadStatus, findProspectsWithGrounding } from '../services/geminiService';

interface CRMProps {
  userId: string;
  productContext: ProductContext;
}

const CRM: React.FC<CRMProps> = ({ userId, productContext }) => {
  const [activeTab, setActiveTab] = useState<'leads' | 'radar'>('leads');
  
  // Leads State
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [generatedSequence, setGeneratedSequence] = useState<GeneratedContent[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<string>('');
  const [campaignLanguage, setCampaignLanguage] = useState<string>('Bahasa Indonesia');
  
  // Radar State
  const [radarKeyword, setRadarKeyword] = useState('');
  const [radarCountry, setRadarCountry] = useState('Indonesia');
  const [radarCity, setRadarCity] = useState('');
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [radarSources, setRadarSources] = useState<any[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  // Real-time Firestore Sync
  useEffect(() => {
    const q = query(getUserCollection(userId, 'leads'), orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const fetchedLeads = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        } as Lead));
        setLeads(fetchedLeads);
        setError(null);
      },
      (err) => {
        console.error("CRM Sync Error:", err);
        if (err.code === 'permission-denied') {
            setError("Permission denied. Check Firestore Rules.");
        } else {
            setError("Error loading leads: " + err.message);
        }
      }
    );
    return () => unsubscribe();
  }, [userId]);

  const statusColors = {
    [LeadStatus.NEW]: 'bg-blue-100 text-blue-700',
    [LeadStatus.ENGAGED]: 'bg-purple-100 text-purple-700',
    [LeadStatus.WARM]: 'bg-orange-100 text-orange-700',
    [LeadStatus.HOT]: 'bg-red-100 text-red-700',
    [LeadStatus.CLOSING]: 'bg-teal-100 text-teal-700',
    [LeadStatus.CLOSED]: 'bg-green-100 text-green-700',
  };

  const handleGenerateSequence = async () => {
    if (!selectedLead) return;
    setIsGenerating(true);
    setGeneratedSequence([]);
    setAiRecommendation('');
    
    try {
      const sequence = await generateNurturingSequence(selectedLead, productContext, campaignLanguage);
      setGeneratedSequence(sequence);
      
      const mockHistory = [
          "Opened Welcome Email", 
          "Clicked Pricing Page", 
          `Submitted Form with problem: ${selectedLead.responses.problem}`
      ];
      const rec = await analyzeLeadStatus(selectedLead, mockHistory);
      setAiRecommendation(rec);

    } catch (error) {
      alert("Failed to generate sequence. Check API Key.");
    } finally {
      setIsGenerating(false);
    }
  };

  const executeSend = (item: GeneratedContent) => {
      if (!selectedLead) return;

      if (item.type === 'WHATSAPP') {
          // Sanitize number: remove spaces, dashes, parentheses, plus
          let phone = selectedLead.whatsapp.replace(/[^0-9]/g, '');
          
          // Basic handling for ID numbers (convert 0812 to 62812)
          if (phone.startsWith('0')) {
              phone = '62' + phone.substring(1);
          }

          if (phone.length < 5) {
              alert("Invalid WhatsApp Number");
              return;
          }

          // Use WhatsApp Web directly
          const url = `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(item.content)}`;
          window.open(url, '_blank');

      } else if (item.type === 'EMAIL') {
          const subject = item.subject || `Information about ${productContext.name}`;
          const body = item.content;
          
          // Use Gmail Compose URL
          const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(selectedLead.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
          window.open(url, '_blank');
      }
  };

  const handleRadarScan = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!radarKeyword || !radarCity) {
          alert("Please enter keyword and city.");
          return;
      }

      setIsScanning(true);
      setScanError(null);
      setProspects([]);
      setRadarSources([]);

      try {
          const result = await findProspectsWithGrounding(radarKeyword, radarCountry, radarCity);
          setProspects(result.prospects);
          setRadarSources(result.sources);
          if(result.prospects.length === 0) {
              setScanError("No prospects found matching criteria. Try broader keywords.");
          }
      } catch (err: any) {
          console.error(err);
          setScanError("Scan failed: " + err.message);
      } finally {
          setIsScanning(false);
      }
  };

  const saveProspectToLeads = async (prospect: Prospect) => {
      const newLead: Omit<Lead, 'id'> = {
          name: prospect.name,
          email: prospect.contact_info.includes('@') ? prospect.contact_info : 'N/A',
          whatsapp: prospect.contact_info.match(/[\d+ \-()]{7,}/) ? prospect.contact_info : '',
          status: LeadStatus.NEW,
          responses: {
              trigger: 'Prospect Radar Scan',
              perception: prospect.description,
              problem: `Industry: ${prospect.industry} - ${prospect.location}`
          },
          tags: ['Radar Scan', 'Cold Lead', radarCountry], // Tagging with Country for context
          createdAt: new Date().toISOString(),
          score: 5
      };

      try {
          await addDoc(getUserCollection(userId, 'leads'), newLead);
          alert(`Saved ${prospect.name} to Leads!`);
      } catch (e: any) {
          alert("Failed to save lead: " + e.message);
      }
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Top Navigation */}
      <div className="flex bg-white p-1 rounded-lg shadow-sm border border-slate-200 self-start">
          <button 
            onClick={() => setActiveTab('leads')}
            className={`px-4 py-2 text-sm font-bold rounded-md transition ${activeTab === 'leads' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <i className="fa-solid fa-users mr-2"></i> My Leads
          </button>
          <button 
            onClick={() => setActiveTab('radar')}
            className={`px-4 py-2 text-sm font-bold rounded-md transition ${activeTab === 'radar' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <i className="fa-solid fa-satellite-dish mr-2"></i> Prospect Radar
          </button>
      </div>

      {activeTab === 'leads' && (
        <div className="flex flex-1 gap-6 overflow-hidden">
        {/* Lead List */}
        <div className={`flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col ${selectedLead ? 'hidden md:flex md:w-1/3 md:flex-none' : 'w-full'}`}>
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h3 className="font-bold text-slate-700">Leads ({leads.length})</h3>
            <button className="text-xs bg-white border border-slate-300 px-2 py-1 rounded hover:bg-slate-50">Filter</button>
            </div>
            
            {error && (
                <div className="p-4 bg-red-50 text-red-600 text-xs border-b border-red-100">
                    <i className="fa-solid fa-triangle-exclamation mr-1"></i> {error}
                </div>
            )}

            <div className="overflow-y-auto flex-1">
            {leads.map(lead => (
                <div 
                key={lead.id}
                onClick={() => setSelectedLead(lead)}
                className={`p-4 border-b border-slate-100 cursor-pointer hover:bg-slate-50 transition ${selectedLead?.id === lead.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : ''}`}
                >
                <div className="flex justify-between items-start mb-1">
                    <span className="font-semibold text-slate-800">{lead.name}</span>
                    <span className="text-xs text-slate-400">
                        {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : 'N/A'}
                    </span>
                </div>
                <div className="flex justify-between items-center">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[lead.status]}`}>
                    {lead.status}
                    </span>
                    <i className="fa-brands fa-whatsapp text-green-500"></i>
                </div>
                </div>
            ))}
            {leads.length === 0 && !error && (
                <div className="p-8 text-center text-slate-400">
                    <p>No leads found. Waiting for sync...</p>
                </div>
            )}
            </div>
        </div>

        {/* Lead Detail & AI Panel */}
        {selectedLead ? (
            <div className="flex-[2] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full">
                <div className="p-6 border-b border-slate-100 flex justify-between items-start">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <h2 className="text-2xl font-bold text-slate-800">{selectedLead.name}</h2>
                            <span className={`text-xs px-2 py-1 rounded-full font-bold ${statusColors[selectedLead.status]}`}>
                                {selectedLead.status}
                            </span>
                        </div>
                        <div className="flex gap-4 text-sm text-slate-500">
                            <span className="flex items-center gap-1"><i className="fa-regular fa-envelope"></i> {selectedLead.email}</span>
                            <span className="flex items-center gap-1"><i className="fa-brands fa-whatsapp"></i> {selectedLead.whatsapp}</span>
                        </div>
                    </div>
                    <button 
                    onClick={() => setSelectedLead(null)}
                    className="md:hidden text-slate-400"
                    >
                        <i className="fa-solid fa-times text-xl"></i>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    
                    {/* Insights Section */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                            <p className="text-xs text-slate-500 uppercase font-bold mb-1">Trigger</p>
                            <p className="text-sm font-medium text-slate-800">{selectedLead.responses.trigger}</p>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                            <p className="text-xs text-slate-500 uppercase font-bold mb-1">Problem</p>
                            <p className="text-sm font-medium text-slate-800">{selectedLead.responses.problem}</p>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                            <p className="text-xs text-slate-500 uppercase font-bold mb-1">Perception</p>
                            <p className="text-sm font-medium text-slate-800">{selectedLead.responses.perception}</p>
                        </div>
                    </div>

                    {/* AI Action Area */}
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6 mb-8">
                        <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                            <h3 className="font-bold text-indigo-900 flex items-center gap-2">
                                <i className="fa-solid fa-wand-magic-sparkles"></i> AI Automation Center
                            </h3>
                            
                            {!generatedSequence.length && !isGenerating && (
                                <div className="flex gap-2 w-full md:w-auto">
                                    <select 
                                        className="text-xs border border-indigo-200 rounded px-2 py-1.5 text-indigo-800 bg-white focus:outline-none"
                                        value={campaignLanguage}
                                        onChange={(e) => setCampaignLanguage(e.target.value)}
                                    >
                                        <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                                        <option value="English">English (Global)</option>
                                        <option value="Malay">Bahasa Melayu</option>
                                        <option value="Chinese">Chinese (Simplified)</option>
                                        <option value="Spanish">Español</option>
                                    </select>
                                    <button 
                                        onClick={handleGenerateSequence}
                                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-md transition-all whitespace-nowrap"
                                    >
                                        Generate Sequence
                                    </button>
                                </div>
                            )}
                        </div>

                        {isGenerating && (
                            <div className="flex items-center justify-center py-12">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                                <span className="ml-3 text-indigo-700 font-medium">Analyzing profile & drafting campaign in {campaignLanguage}...</span>
                            </div>
                        )}

                        {aiRecommendation && (
                            <div className="mb-6 bg-white p-4 rounded-lg border-l-4 border-yellow-400 shadow-sm">
                                <p className="text-xs font-bold text-yellow-600 uppercase mb-1">AI Recommendation</p>
                                <p className="text-sm text-slate-700">{aiRecommendation}</p>
                            </div>
                        )}

                        {generatedSequence.length > 0 && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center mb-2">
                                     <p className="text-sm text-indigo-700 font-medium">Campaign Drafts Ready ({campaignLanguage}):</p>
                                     <button 
                                        onClick={() => setGeneratedSequence([])}
                                        className="text-xs text-slate-400 hover:text-slate-600"
                                     >
                                         Clear & Regenerate
                                     </button>
                                </div>
                                {generatedSequence.map((item, idx) => (
                                    <div key={idx} className="bg-white p-4 rounded-lg border border-indigo-100 shadow-sm hover:shadow-md transition">
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="flex items-center gap-2">
                                                <span className="bg-indigo-100 text-indigo-800 text-xs font-bold px-2 py-1 rounded">Day {item.day}</span>
                                                <span className={`text-xs px-2 py-1 rounded border ${item.type === 'EMAIL' ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-green-50 text-green-600 border-green-100'}`}>
                                                    <i className={`fa-brands ${item.type === 'EMAIL' ? 'fa-google' : 'fa-whatsapp'} mr-1`}></i>
                                                    {item.type}
                                                </span>
                                                <span className="text-xs text-slate-400 font-medium uppercase tracking-wide">{item.category}</span>
                                            </div>
                                        </div>
                                        {item.subject && (
                                            <p className="text-sm font-bold text-slate-800 mb-2">Subject: {item.subject}</p>
                                        )}
                                        <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed border-l-2 border-slate-200 pl-3">
                                            {item.content}
                                        </p>
                                        <div className="mt-3 flex gap-2">
                                            <button 
                                                onClick={() => navigator.clipboard.writeText(item.content)}
                                                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded transition"
                                            >
                                                <i className="fa-regular fa-copy mr-1"></i> Copy
                                            </button>
                                            <button 
                                                onClick={() => executeSend(item)}
                                                className={`text-xs px-3 py-1.5 rounded transition text-white font-medium flex items-center gap-1 ${item.type === 'WHATSAPP' ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                                            >
                                                <i className={`fa-solid ${item.type === 'WHATSAPP' ? 'fa-paper-plane' : 'fa-envelope'} mr-1`}></i>
                                                {item.type === 'WHATSAPP' ? 'Open WA Web' : 'Open Gmail'}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Activity Timeline (Static Mockup) */}
                    <div>
                        <h3 className="font-bold text-slate-700 mb-4">Activity Timeline</h3>
                        <div className="border-l-2 border-slate-200 pl-4 space-y-6">
                            <div className="relative">
                                <div className="absolute -left-[21px] top-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
                                <p className="text-sm font-medium text-slate-800">Lead Created</p>
                                <p className="text-xs text-slate-400">
                                    {selectedLead.createdAt ? new Date(selectedLead.createdAt).toLocaleString() : 'N/A'}
                                </p>
                            </div>
                            <div className="relative">
                                <div className="absolute -left-[21px] top-1 w-3 h-3 bg-slate-300 rounded-full border-2 border-white"></div>
                                <p className="text-sm font-medium text-slate-800">Form Submitted</p>
                                <p className="text-xs text-slate-400">Source: Landing Page A</p>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        ) : (
            <div className="flex-[2] bg-white rounded-xl shadow-sm border border-slate-200 flex items-center justify-center text-slate-400">
                <div className="text-center">
                    <i className="fa-regular fa-folder-open text-4xl mb-3 opacity-30"></i>
                    <p>Select a lead to view details and AI actions.</p>
                </div>
            </div>
        )}
        </div>
      )}

      {/* PROSPECT RADAR VIEW */}
      {activeTab === 'radar' && (
        <div className="flex-1 flex gap-6 overflow-hidden">
            {/* SEARCH PANEL */}
            <div className="w-1/3 bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col">
                <div className="mb-6">
                    <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <i className="fa-solid fa-crosshairs text-indigo-600"></i> Radar Control
                    </h3>
                    <p className="text-sm text-slate-500">Search for potential leads using real-time Google data.</p>
                </div>

                <form onSubmit={handleRadarScan} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Target Industry / Keyword</label>
                        <input 
                            required
                            type="text" 
                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="e.g. Coffee Shop, Distro, Consultant"
                            value={radarKeyword}
                            onChange={(e) => setRadarKeyword(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Country</label>
                        <select 
                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                            value={radarCountry}
                            onChange={(e) => setRadarCountry(e.target.value)}
                        >
                            <option value="Indonesia">Indonesia</option>
                            <option value="Singapore">Singapore</option>
                            <option value="Malaysia">Malaysia</option>
                            <option value="USA">USA</option>
                            <option value="Global">Global</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">City / Region</label>
                        <input 
                            required
                            type="text" 
                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="e.g. Jakarta Selatan, Surabaya"
                            value={radarCity}
                            onChange={(e) => setRadarCity(e.target.value)}
                        />
                    </div>

                    <button 
                        type="submit" 
                        disabled={isScanning}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg shadow-lg hover:shadow-xl transition-all flex justify-center items-center gap-2 disabled:opacity-50"
                    >
                        {isScanning ? (
                            <><i className="fa-solid fa-spinner fa-spin"></i> Scanning Network...</>
                        ) : (
                            <><i className="fa-solid fa-radar"></i> Scan for Prospects</>
                        )}
                    </button>
                </form>

                {scanError && (
                    <div className="mt-4 p-3 bg-red-50 text-red-600 rounded text-sm border border-red-100">
                        {scanError}
                    </div>
                )}
                
                <div className="mt-auto pt-6 text-xs text-slate-400">
                    <p><i className="fa-brands fa-google"></i> Powered by Google Search Grounding</p>
                </div>
            </div>

            {/* RESULTS PANEL */}
            <div className="flex-[2] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-800">Scan Results ({prospects.length})</h3>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {prospects.length === 0 && !isScanning && (
                         <div className="flex flex-col items-center justify-center h-full text-slate-300">
                            <i className="fa-solid fa-globe text-6xl mb-4 opacity-30"></i>
                            <p className="font-medium">Ready to scan the market.</p>
                            <p className="text-sm">Enter criteria to find fresh leads.</p>
                        </div>
                    )}
                    
                    {isScanning && (
                         <div className="flex flex-col items-center justify-center h-full text-indigo-500 space-y-4">
                            <div className="relative">
                                <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                                <i className="fa-solid fa-search absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"></i>
                            </div>
                            <p className="animate-pulse">Analyzing search data...</p>
                        </div>
                    )}

                    {prospects.map((prospect, idx) => (
                        <div key={idx} className="border border-slate-200 rounded-xl p-5 hover:border-indigo-400 transition hover:shadow-md bg-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h4 className="font-bold text-lg text-slate-800">{prospect.name}</h4>
                                    <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded font-medium">{prospect.industry}</span>
                                </div>
                                <button 
                                    onClick={() => saveProspectToLeads(prospect)}
                                    className="bg-green-600 text-white text-xs px-3 py-2 rounded-lg font-bold hover:bg-green-700 transition flex items-center gap-1 shadow-sm"
                                >
                                    <i className="fa-solid fa-plus"></i> Add to CRM
                                </button>
                            </div>
                            <p className="text-sm text-slate-600 mt-2 mb-3 leading-relaxed">{prospect.description}</p>
                            <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                                {prospect.contact_info && (
                                    <span className="flex items-center gap-1"><i className="fa-solid fa-address-book text-slate-400"></i> {prospect.contact_info}</span>
                                )}
                                {prospect.website && (
                                    <a href={prospect.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-600 hover:underline">
                                        <i className="fa-solid fa-link"></i> Website
                                    </a>
                                )}
                                <span className="flex items-center gap-1"><i className="fa-solid fa-location-dot text-slate-400"></i> {prospect.location}</span>
                            </div>
                        </div>
                    ))}
                    
                    {radarSources.length > 0 && (
                        <div className="mt-8 pt-4 border-t border-slate-100">
                             <p className="text-xs font-bold text-slate-400 uppercase mb-2">Sources Found:</p>
                             <div className="flex flex-wrap gap-2">
                                {radarSources.map((chunk, i) => chunk.web?.uri ? (
                                    <a key={i} href={chunk.web.uri} target="_blank" rel="noreferrer" className="text-[10px] text-blue-500 border border-blue-100 bg-blue-50 px-2 py-1 rounded truncate max-w-[200px] hover:underline">
                                        {chunk.web.title || chunk.web.uri}
                                    </a>
                                ) : null)}
                             </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default CRM;