import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, Link } from 'react-router-dom';
import { AlertTriangle, Info, ShieldAlert, ArrowLeft, Loader2, Download, CheckCircle, ShieldCheck } from 'lucide-react';
import { jsPDF } from 'jspdf';

const ScanResults = () => {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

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

  // Helper to categorize findings dynamically
  const categorizeFinding = (vuln) => {
    const nameLower = vuln.name.toLowerCase();
    const isErrorOrStatus = 
      nameLower.includes('limitation') || 
      nameLower.includes('unreachable') || 
      nameLower.includes('skipped') || 
      nameLower.includes('completed') || 
      nameLower.includes('passed') || 
      nameLower.includes('connection issue') || 
      nameLower.includes('resolution failure') || 
      nameLower.includes('could not resolve') || 
      nameLower.includes('unreachable for full audit');
      
    if (isErrorOrStatus) return 'error';
    if (vuln.severity === 'Info') return 'info';
    return 'vuln';
  };

  const vulnerabilitiesList = vulnerabilities.filter(v => categorizeFinding(v) === 'vuln');
  const infoList = vulnerabilities.filter(v => categorizeFinding(v) === 'info');
  const errorList = vulnerabilities.filter(v => categorizeFinding(v) === 'error');

  const exportToPDF = async () => {
    if (!data) return;
    try {
      setExporting(true);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'letter'
      });

      const margin = 40;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const contentWidth = pageWidth - 2 * margin;
      let y = margin;
      let pageNum = 1;

      const addHeader = () => {
        // Top accent line
        doc.setFillColor(30, 41, 59); // slate-800
        doc.rect(0, 0, pageWidth, 8, 'F');
      };

      const addFooter = (currentNum) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Page ${currentNum}`, pageWidth / 2, pageHeight - 20, { align: 'center' });
        doc.text('Campus Website Security Audit', margin, pageHeight - 20);
        const dateStr = new Date().toLocaleDateString();
        doc.text(dateStr, pageWidth - margin, pageHeight - 20, { align: 'right' });
      };

      const checkPageBreak = (neededHeight) => {
        if (y + neededHeight > pageHeight - 60) {
          doc.addPage();
          pageNum++;
          addHeader();
          addFooter(pageNum);
          y = margin + 20;
        }
      };

      addHeader();
      addFooter(pageNum);

      // Title
      y += 25;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(15, 23, 42); // slate 900
      doc.text('Security Audit Report', margin, y);
      
      y += 20;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 100, 100);
      doc.text(`Generated on: ${new Date(scan.startTime).toLocaleString()}`, margin, y);

      // Divider line
      y += 15;
      doc.setDrawColor(226, 232, 240); // slate 200
      doc.setLineWidth(1);
      doc.line(margin, y, pageWidth - margin, y);

      // Metadata block
      y += 20;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105); // slate 600
      doc.text('Target Website:', margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(37, 99, 235); // blue 600
      doc.text(scan.targetUrl, margin + 90, y);

      y += 18;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('Scan Status:', margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(16, 185, 129); // emerald 500
      doc.text(scan.status.toUpperCase(), margin + 90, y);

      // Stats Summary grid box
      y += 25;
      const boxHeight = 55;
      doc.setFillColor(248, 250, 252); // slate 50 background
      doc.setDrawColor(241, 245, 249); // slate 100 border
      doc.rect(margin, y, contentWidth, boxHeight, 'FD');

      const totalVal = vulnerabilities.length;
      const critical = vulnerabilities.filter(v => v.severity === 'Critical').length;
      const high = vulnerabilities.filter(v => v.severity === 'High').length;
      const medium = vulnerabilities.filter(v => v.severity === 'Medium').length;
      const low = vulnerabilities.filter(v => v.severity === 'Low').length;
      const info = vulnerabilities.filter(v => v.severity === 'Info').length;

      let gridX = margin + 25;
      
      // Total
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(30, 41, 59);
      doc.text(totalVal.toString(), gridX, y + 22, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('Total Findings', gridX, y + 36, { align: 'center' });

      gridX += 85;
      // Critical
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(239, 68, 68);
      doc.text(critical.toString(), gridX, y + 22, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('Critical', gridX, y + 36, { align: 'center' });

      gridX += 85;
      // High
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(249, 115, 22);
      doc.text(high.toString(), gridX, y + 22, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('High', gridX, y + 36, { align: 'center' });

      gridX += 85;
      // Medium
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(234, 179, 8);
      doc.text(medium.toString(), gridX, y + 22, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('Medium', gridX, y + 36, { align: 'center' });

      gridX += 85;
      // Low
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(59, 130, 246);
      doc.text(low.toString(), gridX, y + 22, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('Low', gridX, y + 36, { align: 'center' });

      gridX += 85;
      // Info
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(168, 85, 247);
      doc.text(info.toString(), gridX, y + 22, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('Info', gridX, y + 36, { align: 'center' });

      y += boxHeight + 30;

      // Group-rendering helper inside PDF
      const renderPDFSection = (sectionTitle, items, isErrorGroup) => {
        if (items.length === 0) return;

        checkPageBreak(40);
        y += 10;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(15, 23, 42);
        doc.text(sectionTitle, margin, y);
        y += 15;

        if (isErrorGroup) {
          checkPageBreak(30);
          // Highlight warning about limits
          doc.setFillColor(254, 243, 199); // Amber 100 background
          doc.setDrawColor(252, 211, 77); // Amber 300 border
          doc.rect(margin, y, contentWidth, 22, 'FD');
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8);
          doc.setTextColor(146, 64, 14); // Amber 800
          doc.text('Notice: The logs below represent connection limits, WAF blocks, or scanner configurations, not target vulnerabilities.', margin + 10, y + 14);
          y += 32;
        }

        items.forEach((vuln, index) => {
          const titleLines = doc.splitTextToSize(`${index + 1}. ${vuln.name}`, contentWidth - 85);
          const descLines = vuln.description ? doc.splitTextToSize(vuln.description, contentWidth - 20) : [];
          const solLines = vuln.solution ? doc.splitTextToSize(vuln.solution, contentWidth - 30) : [];

          let requiredHeight = 10 + (titleLines.length * 14) + 12;
          if (descLines.length > 0) requiredHeight += 12 + (descLines.length * 11.5);
          if (solLines.length > 0) requiredHeight += 15 + (solLines.length * 11.5) + 12;
          requiredHeight += 15;

          checkPageBreak(requiredHeight);

          // Render title
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(15, 23, 42);
          doc.text(titleLines, margin, y);

          // Severity tag
          let badgeColor = [150, 150, 150];
          if (vuln.severity === 'Critical') badgeColor = [239, 68, 68];
          else if (vuln.severity === 'High') badgeColor = [249, 115, 22];
          else if (vuln.severity === 'Medium') badgeColor = [234, 179, 8];
          else if (vuln.severity === 'Low') badgeColor = [59, 130, 246];
          else if (vuln.severity === 'Info') badgeColor = isErrorGroup ? [217, 119, 6] : [168, 85, 247]; // amber for limits, purple for info

          doc.setFillColor(...badgeColor);
          const badgeWidth = 65;
          const badgeHeight = 13;
          const badgeX = pageWidth - margin - badgeWidth;
          doc.rect(badgeX, y - 9, badgeWidth, badgeHeight, 'F');
          
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(255, 255, 255);
          doc.text(isErrorGroup ? 'SCAN LIMIT' : vuln.severity.toUpperCase(), badgeX + badgeWidth / 2, y - 0.5, { align: 'center' });

          y += titleLines.length * 14;

          // Metadata
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(120, 120, 120);
          let meta = `Scanner: ${vuln.tool.toUpperCase()}`;
          if (vuln.port) meta += `  |  Port: ${vuln.port}/${vuln.protocol || 'tcp'}`;
          doc.text(meta, margin, y);
          y += 14;

          // Description
          if (descLines.length > 0) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(71, 85, 105);
            doc.text('Description:', margin, y);
            y += 11;
            
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(51, 65, 85);
            doc.text(descLines, margin, y);
            y += descLines.length * 11.5;
          }

          // Remediation (shaded box)
          if (solLines.length > 0) {
            y += 6;
            const textHeight = solLines.length * 11.5;
            const sh = textHeight + 20;
            
            doc.setFillColor(240, 253, 250); // emerald 50
            doc.setDrawColor(204, 251, 241); // emerald 100
            doc.rect(margin, y, contentWidth, sh, 'FD');

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(13, 148, 136); // teal 600
            doc.text('Remediation:', margin + 10, y + 11);
            
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(20, 110, 100);
            doc.text(solLines, margin + 10, y + 22);
            
            y += sh + 8;
          }

          // Separator line
          y += 6;
          doc.setDrawColor(241, 245, 249);
          doc.setLineWidth(1);
          doc.line(margin, y, pageWidth - margin, y);
          y += 12;
        });
      };

      // Render the sections sequentially
      renderPDFSection('1. Security Vulnerabilities', vulnerabilitiesList, false);
      renderPDFSection('2. Informational Findings & Ports', infoList, false);
      renderPDFSection('3. Scan Logs & Limitations', errorList, true);

      const domain = scan.targetUrl.replace(/^https?:\/\//, '').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `Security_Report_${domain}_${Date.now()}.pdf`;
      doc.save(filename);

    } catch (e) {
      console.error('PDF export error:', e);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setExporting(false);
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
          <button 
            onClick={exportToPDF}
            disabled={exporting}
            className="flex items-center space-x-2 bg-gray-800 hover:bg-gray-700 border border-gray-600 text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{exporting ? 'Generating PDF...' : 'Export PDF'}</span>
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
        <div className="space-y-6">
          {/* 1. SECURITY VULNERABILITIES */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-lg">
            <div className="px-6 py-4 border-b border-gray-700 bg-gray-850 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-white flex items-center space-x-2">
                <ShieldAlert className="h-5 w-5 text-red-500" />
                <span>Security Vulnerabilities</span>
              </h2>
              <span className={`text-sm px-3 py-1 rounded-full font-bold ${
                vulnerabilitiesList.length > 0 ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              }`}>
                Found: {vulnerabilitiesList.length}
              </span>
            </div>
            
            {vulnerabilitiesList.length === 0 ? (
              <div className="p-8 text-center text-gray-400 flex flex-col items-center">
                <ShieldCheck className="h-12 w-12 text-emerald-500 mb-3 opacity-80" />
                <p className="font-medium text-white mb-1">No Security Vulnerabilities Detected!</p>
                <p className="text-sm text-gray-500">The target passed security checks related to HTTPS redirection, Content Security Policy, and HTTP headers.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-700">
                {vulnerabilitiesList.map(vuln => (
                  <div key={vuln._id} className="p-6 hover:bg-gray-700/20 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-3">
                        <div className={`p-2 rounded-lg border ${getSeverityColor(vuln.severity)}`}>
                          {getSeverityIcon(vuln.severity)}
                        </div>
                        <div>
                          <h3 className="text-lg font-medium text-white">{vuln.name}</h3>
                          <p className="text-sm text-gray-400 flex items-center space-x-2 mt-0.5">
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
                        <div className="bg-emerald-900/10 border border-emerald-900/20 p-3 rounded-lg">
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

          {/* 2. INFORMATIONAL OBSERVATIONS */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-lg">
            <div className="px-6 py-4 border-b border-gray-700 bg-gray-850 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-white flex items-center space-x-2">
                <Info className="h-5 w-5 text-purple-400" />
                <span>Informational Findings & Open Ports</span>
              </h2>
              <span className="bg-gray-700 text-gray-300 text-sm px-3 py-1 rounded-full border border-gray-600">
                Count: {infoList.length}
              </span>
            </div>
            
            {infoList.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                No active informational findings or open ports were reported.
              </div>
            ) : (
              <div className="divide-y divide-gray-700">
                {infoList.map(vuln => (
                  <div key={vuln._id} className="p-6 hover:bg-gray-700/20 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-3">
                        <div className={`p-2 rounded-lg border ${getSeverityColor(vuln.severity)}`}>
                          {getSeverityIcon(vuln.severity)}
                        </div>
                        <div>
                          <h3 className="text-lg font-medium text-white">{vuln.name}</h3>
                          <p className="text-sm text-gray-400 flex items-center space-x-2 mt-0.5">
                            <span className="capitalize font-mono bg-gray-900 px-2 py-0.5 rounded text-xs border border-gray-700">Scanner: {vuln.tool}</span>
                            {vuln.port && <span>• Port: {vuln.port}</span>}
                          </p>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getSeverityColor(vuln.severity)}`}>
                        {vuln.severity.toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-2 pl-14 text-sm text-gray-400 leading-relaxed">
                      {vuln.description}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. SCAN LOGS & LIMITATIONS */}
          {errorList.length > 0 && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-lg">
              <div className="px-6 py-4 border-b border-gray-700 bg-gray-850 flex justify-between items-center">
                <h2 className="text-lg font-semibold text-white flex items-center space-x-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <span>Scan Logs & Limitations</span>
                </h2>
                <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-sm px-3 py-1 rounded-full">
                  Warnings: {errorList.length}
                </span>
              </div>
              
              <div className="p-4 bg-amber-900/10 border-b border-gray-700 flex items-start space-x-3">
                <Info className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-300 leading-relaxed">
                  <strong>Notice:</strong> The items below indicate tool limitations, connection rate-limits, or firewall/WAF blocks encountered by the scanners. 
                  They reflect execution boundaries rather than security vulnerabilities in the target host itself.
                </p>
              </div>

              <div className="divide-y divide-gray-700">
                {errorList.map(vuln => (
                  <div key={vuln._id} className="p-6 hover:bg-gray-700/20 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 rounded-lg border border-amber-500/20 bg-amber-500/5 text-amber-400">
                          <AlertTriangle className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-lg font-medium text-white">{vuln.name}</h3>
                          <p className="text-sm text-gray-400 mt-0.5">
                            <span className="capitalize font-mono bg-gray-900 px-2 py-0.5 rounded text-xs border border-gray-700">Scanner: {vuln.tool}</span>
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold border border-amber-500/20 bg-amber-500/5 text-amber-400">
                        LIMITATION
                      </span>
                    </div>
                    <div className="mt-2 pl-14 text-sm text-gray-400 leading-relaxed">
                      {vuln.description}
                      {vuln.solution && (
                        <div className="mt-3 bg-gray-900 border border-gray-700 p-2.5 rounded text-xs text-gray-300">
                          <span className="text-amber-400 font-semibold block mb-0.5">Suggested Action</span>
                          {vuln.solution}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ScanResults;
