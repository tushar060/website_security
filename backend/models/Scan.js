const mongoose = require('mongoose');

const scanSchema = new mongoose.Schema({
  targetUrl: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending'
  },
  tools: [{
    type: String,
    enum: ['nmap', 'nikto', 'zap']
  }],
  startTime: {
    type: Date,
    default: Date.now
  },
  endTime: {
    type: Date
  },
  vulnerabilitiesFound: {
    type: Number,
    default: 0
  }
});

module.exports = mongoose.model('Scan', scanSchema);
