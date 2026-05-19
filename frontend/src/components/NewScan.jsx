import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Target, Search, Server, ShieldCheck, Activity } from 'lucide-react';

const NewScan = () => {
  const [targetUrl, setTargetUrl] = useState('');
  const [tools, setTools] = useState(['nmap']);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleToolToggle = (tool) => {
    setTools(prev => 
      prev.includes(tool) ? prev.filter(t => t !== tool) : [...prev, tool]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!targetUrl || tools.length === 0) return;
    
    setLoading(true);
    try {
      const res = await axios.post('http://localhost:5000/api/scans/start', {
        targetUrl,
        tools
      });
      navigate(`/scan/${res.data.scanId}`);
    } catch (err) {
      console.error(err);
      alert('Failed to start scan');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-gradient-to-r from-blue-900/50 to-emerald-900/50 border border-blue-800/50 rounded-xl p-8 shadow-lg backdrop-blur-sm">
        <h1 className="text-3xl font-bold text-white mb-2">Initiate Security Audit</h1>
        <p className="text-gray-300 mb-8">Enter the target URL and select the analysis engines to begin scanning for vulnerabilities.</p>
        
        <form onSubmit={handleSubmit} className="space-y-8">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Target URL / Domain</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Target className="h-5 w-5 text-gray-500" />
              </div>
              <input 
                type="text" 
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://example.campus.edu" 
                className="bg-gray-800 border border-gray-700 text-white text-lg rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent block w-full pl-10 p-3"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-4">Select Audit Engines</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Nmap */}
              <div 
                onClick={() => handleToolToggle('nmap')}
                className={`cursor-pointer border rounded-xl p-4 transition-all ${tools.includes('nmap') ? 'bg-blue-900/30 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)]' : 'bg-gray-800 border-gray-700 hover:border-gray-500'}`}
              >
                <div className="flex items-center space-x-3 mb-2">
                  <Server className={`h-6 w-6 ${tools.includes('nmap') ? 'text-blue-400' : 'text-gray-400'}`} />
                  <h3 className={`font-semibold ${tools.includes('nmap') ? 'text-blue-100' : 'text-gray-300'}`}>Nmap</h3>
                </div>
                <p className="text-sm text-gray-400">Network discovery and port scanning to find open services.</p>
              </div>

              {/* Nikto */}
              <div 
                onClick={() => handleToolToggle('nikto')}
                className={`cursor-pointer border rounded-xl p-4 transition-all ${tools.includes('nikto') ? 'bg-emerald-900/30 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]' : 'bg-gray-800 border-gray-700 hover:border-gray-500'}`}
              >
                <div className="flex items-center space-x-3 mb-2">
                  <Search className={`h-6 w-6 ${tools.includes('nikto') ? 'text-emerald-400' : 'text-gray-400'}`} />
                  <h3 className={`font-semibold ${tools.includes('nikto') ? 'text-emerald-100' : 'text-gray-300'}`}>Nikto</h3>
                </div>
                <p className="text-sm text-gray-400">Web server scanner targeting outdated software and misconfigurations.</p>
              </div>

              {/* OWASP ZAP */}
              <div 
                onClick={() => handleToolToggle('zap')}
                className={`cursor-pointer border rounded-xl p-4 transition-all ${tools.includes('zap') ? 'bg-purple-900/30 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.3)]' : 'bg-gray-800 border-gray-700 hover:border-gray-500'}`}
              >
                <div className="flex items-center space-x-3 mb-2">
                  <ShieldCheck className={`h-6 w-6 ${tools.includes('zap') ? 'text-purple-400' : 'text-gray-400'}`} />
                  <h3 className={`font-semibold ${tools.includes('zap') ? 'text-purple-100' : 'text-gray-300'}`}>OWASP ZAP</h3>
                </div>
                <p className="text-sm text-gray-400">Advanced DAST tool for identifying complex web application vulnerabilities.</p>
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button 
              type="submit" 
              disabled={loading || tools.length === 0 || !targetUrl}
              className={`px-6 py-3 rounded-lg font-bold flex items-center space-x-2 transition-all ${
                loading || tools.length === 0 || !targetUrl 
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_20px_rgba(37,99,235,0.4)]'
              }`}
            >
              {loading ? (
                <span>Initiating Scan...</span>
              ) : (
                <>
                  <Activity className="h-5 w-5" />
                  <span>Launch Audit</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewScan;
