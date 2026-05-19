import React, { useState } from 'react';
import { UploadCloud, File, X, CheckCircle } from 'lucide-react';

const ReportUpload = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.name.endsWith('.xml')) {
      setFile(droppedFile);
    } else {
      alert('Please upload a valid XML report file.');
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleUpload = () => {
    if (!file) return;
    setUploading(true);
    
    // Simulate upload and parsing
    setTimeout(() => {
      setUploading(false);
      setSuccess(true);
      setFile(null);
      // reset after 3 seconds
      setTimeout(() => setSuccess(false), 3000);
    }, 2000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white mb-2">Manual Report Upload</h1>
      <p className="text-gray-400 mb-8">Upload Burp Suite XML reports or other manual scan results to integrate them into the dashboard analytics.</p>
      
      <div 
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
          file ? 'border-blue-500 bg-blue-500/5' : 'border-gray-600 hover:border-gray-500 bg-gray-800'
        }`}
      >
        {!file ? (
          <div className="flex flex-col items-center space-y-4">
            <div className="bg-gray-700 p-4 rounded-full">
              <UploadCloud className="h-10 w-10 text-gray-300" />
            </div>
            <div>
              <p className="text-lg font-medium text-white">Drag and drop your report here</p>
              <p className="text-gray-400 mt-1">Supported formats: XML (Burp Suite)</p>
            </div>
            <label className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg cursor-pointer transition-colors mt-2">
              Browse Files
              <input type="file" className="hidden" accept=".xml" onChange={handleFileChange} />
            </label>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-4">
            <div className="bg-blue-500/20 p-4 rounded-full relative">
              <File className="h-10 w-10 text-blue-400" />
              <button 
                onClick={() => setFile(null)}
                className="absolute -top-2 -right-2 bg-gray-800 rounded-full p-1 border border-gray-600 hover:bg-gray-700"
              >
                <X className="h-4 w-4 text-gray-400" />
              </button>
            </div>
            <div>
              <p className="text-lg font-medium text-white">{file.name}</p>
              <p className="text-gray-400 mt-1">{(file.size / 1024).toFixed(2)} KB</p>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end pt-4">
        <button 
          onClick={handleUpload}
          disabled={!file || uploading}
          className={`px-6 py-3 rounded-lg font-bold flex items-center space-x-2 transition-all ${
            !file || uploading 
            ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.4)]'
          }`}
        >
          {uploading ? (
            <span>Processing...</span>
          ) : success ? (
            <>
              <CheckCircle className="h-5 w-5" />
              <span>Imported Successfully</span>
            </>
          ) : (
            <span>Import Report</span>
          )}
        </button>
      </div>
    </div>
  );
};

export default ReportUpload;
