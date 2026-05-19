const express = require('express');
const router = express.Router();
const Scan = require('../models/Scan');
const Vulnerability = require('../models/Vulnerability');
const scannerService = require('../services/scannerService');

// Start a new scan
router.post('/start', async (req, res) => {
    try {
        const { targetUrl, tools } = req.body;
        
        if (!targetUrl || !tools || tools.length === 0) {
            return res.status(400).json({ error: 'targetUrl and tools are required' });
        }

        const newScan = new Scan({
            targetUrl,
            tools,
            status: 'pending'
        });

        await newScan.save();

        // Start scan asynchronously
        scannerService.startScan(newScan._id);

        res.status(201).json({ message: 'Scan initiated', scanId: newScan._id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all scans
router.get('/', async (req, res) => {
    try {
        const scans = await Scan.find().sort({ startTime: -1 });
        res.json(scans);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get scan details with vulnerabilities
router.get('/:id', async (req, res) => {
    try {
        const scan = await Scan.findById(req.params.id);
        if (!scan) return res.status(404).json({ error: 'Scan not found' });

        const vulnerabilities = await Vulnerability.find({ scanId: scan._id });
        
        res.json({
            scan,
            vulnerabilities
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get dashboard statistics
router.get('/dashboard/stats', async (req, res) => {
    try {
        const totalScans = await Scan.countDocuments();
        const activeScans = await Scan.countDocuments({ status: 'running' });
        const vulns = await Vulnerability.find();
        
        let critical = 0, high = 0, medium = 0, low = 0, info = 0;
        vulns.forEach(v => {
            if (v.severity === 'Critical') critical++;
            if (v.severity === 'High') high++;
            if (v.severity === 'Medium') medium++;
            if (v.severity === 'Low') low++;
            if (v.severity === 'Info') info++;
        });

        res.json({
            totalScans,
            activeScans,
            totalVulnerabilities: vulns.length,
            severityDistribution: { critical, high, medium, low, info }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
