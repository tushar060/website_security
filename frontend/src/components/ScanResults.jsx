import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, Link } from 'react-router-dom';
import { AlertTriangle, Info, ShieldAlert, ArrowLeft, Loader2, Download } from 'lucide-react';

const ScanResults = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let interval;
    const fetchResults = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/scans/${id}`);
        setData(res.data);
        if (res.data.scan.status === 'completed' || res.data.scan.status === 'failed') {
          clearInterval(interval);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
    // Poll every 3 seconds if not completed
    interval = setInterval(() => {
      if (data?.scan?.status !== 'completed' && data?.scan?.status !== 'failed') {
        fetchResults();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [id, data?.scan?.status]);

  if (loading && !data) return (
    <div className="flex flex-col items-center justify-center h-full space-y-4 text-gray-400">
      <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      <p>Fetching scan details...</p>
    </div>
  );

  if (!data) return <div className="text-red-400">Scan not found</div>;

  const { scan, vulnerabilities } = data;

  const getSeverityColor = (severity) => {
    switch(severity) {
      case 'Critical': return 'text-red-500 bg-red-500/10 border-red-500/20';
      case 'High': return 'text-orange-500 bg-orange-500/10 border-orange-500/20';
      case 'Medium': return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
      case 'Low': return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      case 'Info': return 'text-purple-500 bg-purple-500/10 border-purple-500/20';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
    }
  };

  const getSeverityIcon = (severity) => {
    switch(severity) {
      case 'Critical':
      case 'High': return <ShieldAlert className="h-5 w-5" />;
      case 'Medium':
      case 'Low': return <AlertTriangle className="h-5 w-5" />;
      default: return <Info className="h-5 w-5" />;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between border-b border-gray-700 pb-4">
        <div className="flex items-center space-x-4">
          <Link to="/" className="p-2 hover:bg-gray-800 rounded-full transition-colors">
            <ArrowLeft className="h-6 w-6 text-gray-400" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center space-x-3">
              <span>Scan Report</span>
              <span className={`text-xs px-3 py-1 rounded-full border ${
                scan.status === 'running' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                scan.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                'bg-red-500/20 text-red-400 border-red-500/30'
              }`}>
                {scan.status.toUpperCase()}
              </span>
            </h1>
            <p className="text-gray-400 mt-1">Target: <a href={scan.targetUrl} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">{scan.targetUrl}</a></p>
          </div>
        </div>
        
        {scan.status === 'completed' && (
          <button className="flex items-center space-x-2 bg-gray-800 hover:bg-gray-700 border border-gray-600 text-white px-4 py-2 rounded-lg transition-colors">
            <Download className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        )}
      </div>

      {scan.status === 'running' && (
        <div className="bg-blue-900/20 border border-blue-800 rounded-xl p-6 flex items-center justify-center space-x-4">
          <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
          <p className="text-blue-200">The scan is currently in progress. This page will update automatically...</p>
        </div>
      )}

      {scan.status === 'completed' && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-lg">
          <div className="px-6 py-4 border-b border-gray-700 bg-gray-800/50 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-white">Detected Vulnerabilities</h2>
            <span className="bg-gray-700 text-gray-300 text-sm px-3 py-1 rounded-full">Total: {vulnerabilities.length}</span>
          </div>
          
          {vulnerabilities.length === 0 ? (
            <div className="p-8 text-center text-gray-500 flex flex-col items-center">
              <ShieldAlert className="h-12 w-12 text-emerald-500 mb-3 opacity-50" />
              <p>No vulnerabilities detected! The target appears secure based on the selected scans.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-700">
              {vulnerabilities.map(vuln => (
                <div key={vuln._id} className="p-6 hover:bg-gray-700/30 transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-lg border ${getSeverityColor(vuln.severity)}`}>
                        {getSeverityIcon(vuln.severity)}
                      </div>
                      <div>
                        <h3 className="text-lg font-medium text-white">{vuln.name}</h3>
                        <p className="text-sm text-gray-400 flex items-center space-x-2">
                          <span className="capitalize font-mono bg-gray-900 px-2 py-0.5 rounded text-xs border border-gray-700">Scanner: {vuln.tool}</span>
                          {vuln.port && <span>• Port: {vuln.port}</span>}
                        </p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getSeverityColor(vuln.severity)}`}>
                      {vuln.severity.toUpperCase()}
                    </span>
                  </div>
                  
                  <div className="mt-4 pl-14 space-y-3 text-sm">
                    {vuln.description && (
                      <div>
                        <strong className="text-gray-300 block mb-1">Description</strong>
                        <p className="text-gray-400 leading-relaxed">{vuln.description}</p>
                      </div>
                    )}
                    {vuln.solution && (
                      <div className="bg-emerald-900/10 border border-emerald-900/30 p-3 rounded-lg">
                        <strong className="text-emerald-400 block mb-1">Remediation</strong>
                        <p className="text-gray-300 leading-relaxed">{vuln.solution}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ScanResults;
