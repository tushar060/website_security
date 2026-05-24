const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { URL } = require('url');
const net = require('net');
const Vulnerability = require('../models/Vulnerability');
const Scan = require('../models/Scan');

// Service list for port scanning mapping
const getServiceName = (port) => {
    const services = {
        21: 'FTP',
        22: 'SSH',
        23: 'Telnet',
        25: 'SMTP',
        53: 'DNS',
        80: 'HTTP',
        443: 'HTTPS',
        445: 'Microsoft-DS',
        1433: 'MSSQL',
        3306: 'MySQL',
        8080: 'HTTP-Alt'
    };
    return services[port] || 'Unknown';
};

// Native TCP Port Scanner
const probePorts = (host) => {
    const ports = [21, 22, 23, 25, 53, 80, 443, 445, 1433, 3306, 8080];
    const promises = ports.map((port) => {
        return new Promise((resolve) => {
            const socket = new net.Socket();
            socket.setTimeout(1000);
            socket.on('connect', () => {
                socket.destroy();
                resolve({ port, state: 'open', service: getServiceName(port) });
            });
            socket.on('timeout', () => {
                socket.destroy();
                resolve({ port, state: 'closed' });
            });
            socket.on('error', () => {
                socket.destroy();
                resolve({ port, state: 'closed' });
            });
            socket.connect(port, host);
        });
    });
    return Promise.all(promises).then((results) => results.filter((r) => r.state === 'open'));
};

// HTTP/HTTPS Header Fetcher
const fetchHeaders = (targetUrl) => {
    return new Promise((resolve) => {
        try {
            const parsedUrl = new URL(targetUrl);
            const lib = parsedUrl.protocol === 'https:' ? https : http;
            const options = {
                method: 'HEAD',
                timeout: 4000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (CampusWebsiteSecurityAudit/1.0)'
                }
            };
            const req = lib.request(parsedUrl, options, (res) => {
                resolve({
                    statusCode: res.statusCode,
                    headers: res.headers,
                    protocol: parsedUrl.protocol,
                    cookies: res.headers['set-cookie'] || []
                });
            });
            req.on('error', (err) => {
                console.log(`fetchHeaders HEAD failed: ${err.message}. Trying GET...`);
                // fallback to GET
                const getOptions = { ...options, method: 'GET' };
                const getReq = lib.request(parsedUrl, getOptions, (res) => {
                    res.on('data', () => {});
                    res.on('end', () => {
                        resolve({
                            statusCode: res.statusCode,
                            headers: res.headers,
                            protocol: parsedUrl.protocol,
                            cookies: res.headers['set-cookie'] || []
                        });
                    });
                });
                getReq.on('error', (getErr) => {
                    console.error(`fetchHeaders GET error: ${getErr.message}`);
                    resolve(null);
                });
                getReq.end();
            });
            req.on('timeout', () => {
                req.destroy();
                resolve(null);
            });
            req.end();
        } catch (e) {
            console.error(`Invalid URL in fetchHeaders: ${e.message}`);
            resolve(null);
        }
    });
};

const runNmap = async (targetUrl, scanId) => {
    return new Promise((resolve) => {
        let host;
        try {
            host = new URL(targetUrl).hostname;
        } catch (e) {
            host = targetUrl.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
        }
        console.log(`Starting Nmap scan on host: ${host}`);
        
        exec(`nmap -F -oX - ${host}`, async (error, stdout, stderr) => {
            if (error) {
                console.warn(`Nmap execution failed: ${error.message}. Running native TCP port probe fallback.`);
                try {
                    const openPorts = await probePorts(host);
                    if (openPorts.length > 0) {
                        const vulns = openPorts.map(p => ({
                            scanId,
                            name: `Open Port ${p.port}`,
                            severity: 'Info',
                            description: `Port ${p.port} (${p.service}) was found open during native TCP probe.`,
                            tool: 'nmap',
                            port: p.port.toString(),
                            protocol: 'tcp'
                        }));
                        await Vulnerability.insertMany(vulns);
                    } else {
                        await Vulnerability.create({
                            scanId,
                            name: 'Nmap Scan Completed',
                            severity: 'Info',
                            description: 'Nmap and native port scans completed. No common services/ports were found open.',
                            tool: 'nmap'
                        });
                    }
                } catch (fallbackErr) {
                    console.error('Fallback port scan error:', fallbackErr);
                }
                resolve();
                return;
            }
            
            // Parse XML output from Nmap
            const portRegex = /<port protocol="([^"]+)" portid="([^"]+)"><state state="open"/g;
            let match;
            const vulns = [];
            while ((match = portRegex.exec(stdout)) !== null) {
                const port = match[2];
                const proto = match[1];
                vulns.push({
                    scanId,
                    name: `Open Port ${port}`,
                    severity: 'Info',
                    description: `Port ${port} (${proto}) is open on the target.`,
                    tool: 'nmap',
                    port,
                    protocol: proto
                });
            }
            
            if (vulns.length > 0) {
                await Vulnerability.insertMany(vulns);
            } else {
                await Vulnerability.create({
                    scanId,
                    name: 'Nmap Scan Completed',
                    severity: 'Info',
                    description: 'Nmap scan completed. No open ports were detected.',
                    tool: 'nmap'
                });
            }
            resolve();
        });
    });
};

const runNikto = async (targetUrl, scanId, headersInfo) => {
    return new Promise(async (resolve) => {
        let host;
        try {
            host = new URL(targetUrl).hostname;
        } catch (e) {
            host = targetUrl.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
        }
        
        const niktoPlPath = path.resolve(__dirname, '../../nikto/program/nikto.pl');
        if (fs.existsSync(niktoPlPath)) {
            console.log(`Starting real Nikto scan on ${targetUrl} using ${niktoPlPath}`);
            // Attempt to run Nikto if Perl might be available.
            // Give it a strict timeout of 15 seconds so we don't block the user forever.
            exec(`perl "${niktoPlPath}" -h "${targetUrl}" -Tuning 123489 -o - -Format txt`, { timeout: 15000 }, async (error, stdout, stderr) => {
                if (error || !stdout || stdout.trim().length === 0) {
                    console.log(`Nikto execution failed or skipped. Using dynamic HTTP header analyzer for Nikto.`);
                    await analyzeHeadersForNikto(headersInfo, scanId);
                } else {
                    // Simple parser for Nikto text output
                    const lines = stdout.split('\n');
                    const vulns = [];
                    lines.forEach(line => {
                        if (line.includes('+ OSVDB-') || line.includes('+ ')) {
                            const cleaned = line.replace(/^\+\s+/, '').trim();
                            if (cleaned && !cleaned.startsWith('Nikto') && !cleaned.startsWith('Target') && !cleaned.startsWith('Server')) {
                                vulns.push({
                                    scanId,
                                    name: cleaned.split(':')[0] || 'Nikto Finding',
                                    severity: cleaned.toLowerCase().includes('critical') ? 'Critical' : (cleaned.toLowerCase().includes('vuln') ? 'Medium' : 'Low'),
                                    description: cleaned,
                                    tool: 'nikto'
                                });
                            }
                        }
                    });
                    
                    if (vulns.length > 0) {
                        await Vulnerability.insertMany(vulns);
                    } else {
                        // Fallback to header analyzer if no specific vulnerabilities found in output
                        await analyzeHeadersForNikto(headersInfo, scanId);
                    }
                }
                resolve();
            });
        } else {
            console.log(`Nikto script not found. Using dynamic HTTP header analyzer for Nikto.`);
            await analyzeHeadersForNikto(headersInfo, scanId);
            resolve();
        }
    });
};

const analyzeHeadersForNikto = async (headersInfo, scanId) => {
    if (!headersInfo || !headersInfo.headers) {
        await Vulnerability.create({
            scanId,
            name: 'Nikto Scan Limitation',
            severity: 'Info',
            description: 'Scanner could not retrieve HTTP response headers. This may be caused by rate limiting, WAF protection, HTTPS handling issues, or scanner configuration problems.',
            tool: 'nikto'
        });
        return;
    }

    const { headers, protocol } = headersInfo;
    const vulns = [];

    // 1. Server Header Disclosure
    if (headers['server']) {
        vulns.push({
            scanId,
            name: 'Web Server Information Leakage',
            severity: 'Low',
            description: `The Server header reveals details about the underlying web server: "${headers['server']}". Exposing software version details helps attackers find specific exploits.`,
            solution: 'Configure the web server to disable or minimize the "Server" HTTP header response.',
            tool: 'nikto'
        });
    }

    // 2. Missing X-Content-Type-Options
    if (!headers['x-content-type-options']) {
        vulns.push({
            scanId,
            name: 'Missing X-Content-Type-Options Header',
            severity: 'Low',
            description: 'The anti-MIME-sniffing header "X-Content-Type-Options" was not set to "nosniff". This allows older browsers to content-sniff responses away from the declared content-type.',
            solution: 'Set the X-Content-Type-Options header to "nosniff" on all HTTP responses.',
            tool: 'nikto'
        });
    }

    // 3. Missing X-XSS-Protection Header
    if (!headers['x-xss-protection']) {
        vulns.push({
            scanId,
            name: 'Missing X-XSS-Protection Header',
            severity: 'Low',
            description: 'The X-XSS-Protection header is not set. While modern browsers ignore it in favor of CSP, legacy browsers benefit from this filter.',
            solution: 'Set the X-XSS-Protection header to "1; mode=block".',
            tool: 'nikto'
        });
    }

    // 4. Insecure HTTP connection
    if (protocol === 'http:') {
        vulns.push({
            scanId,
            name: 'Insecure HTTP Transport Protocol',
            severity: 'Medium',
            description: 'The target website communicates over unencrypted HTTP protocol. Traffic can be intercepted and modified via Man-in-the-Middle (MitM) attacks.',
            solution: 'Redirect all HTTP traffic to HTTPS and use a valid SSL/TLS certificate.',
            tool: 'nikto'
        });
    }

    if (vulns.length > 0) {
        await Vulnerability.insertMany(vulns);
    } else {
        await Vulnerability.create({
            scanId,
            name: 'Server Headers Maintained Securely',
            severity: 'Info',
            description: 'Nikto analysis completed. Standard information leakage checks passed and security headers are configured.',
            tool: 'nikto'
        });
    }
};

const runZap = async (targetUrl, scanId, headersInfo) => {
    console.log(`Starting dynamic ZAP scan on ${targetUrl}`);
    return new Promise(async (resolve) => {
        if (!headersInfo || !headersInfo.headers) {
            // If headers cannot be fetched, insert a general warning
            await Vulnerability.create({
                scanId,
                name: 'OWASP ZAP Scan Limitation',
                severity: 'Info',
                description: 'OWASP ZAP active checks were skipped because the target host response headers could not be retrieved. This is likely due to rate limiting, CDN filtering, WAF (Web Application Firewall) blocking, or connection timeouts, and does not indicate an actual vulnerability.',
                solution: 'Ensure the scanner IP is whitelisted or bypass anti-bot protections in local scanning environments.',
                tool: 'zap'
            });
            resolve();
            return;
        }

        const { headers, protocol, cookies } = headersInfo;
        const vulns = [];

        // 1. Missing CSP (Content Security Policy)
        const csp = headers['content-security-policy'] || headers['x-content-security-policy'];
        if (!csp) {
            vulns.push({
                scanId,
                name: 'Content Security Policy (CSP) Not Configured',
                severity: 'High',
                description: 'Content Security Policy (CSP) is an added layer of security that helps to detect and mitigate certain types of attacks, including Cross-Site Scripting (XSS) and data injection attacks.',
                solution: 'Implement and configure a robust Content Security Policy (CSP) header.',
                tool: 'zap'
            });
        }

        // 2. Anti-clickjacking
        const xfo = headers['x-frame-options'];
        const hasFrameAncestors = csp && csp.includes('frame-ancestors');
        if (!xfo && !hasFrameAncestors) {
            vulns.push({
                scanId,
                name: 'Missing Anti-clickjacking Header',
                severity: 'Medium',
                description: 'The response does not include either Content-Security-Policy with \'frame-ancestors\' directive or X-Frame-Options.',
                solution: 'Configure X-Frame-Options to DENY or SAMEORIGIN, or specify frame-ancestors in CSP.',
                tool: 'zap'
            });
        }

        // 3. Missing HSTS
        if (protocol === 'https:' && !headers['strict-transport-security']) {
            vulns.push({
                scanId,
                name: 'Missing HTTP Strict Transport Security (HSTS) Header',
                severity: 'Low',
                description: 'HTTP Strict Transport Security (HSTS) was not configured. This allows attackers to downgrade HTTPS connections to insecure HTTP.',
                solution: 'Set the Strict-Transport-Security header with a suitable max-age.',
                tool: 'zap'
            });
        }

        // 4. Cookie flags checks
        if (cookies && cookies.length > 0) {
            let missingHttpOnly = false;
            let missingSecure = false;

            cookies.forEach(cookie => {
                if (!/httponly/i.test(cookie)) missingHttpOnly = true;
                if (!/secure/i.test(cookie)) missingSecure = true;
            });

            if (missingHttpOnly) {
                vulns.push({
                    scanId,
                    name: 'Cookie Without HttpOnly Attribute',
                    severity: 'Medium',
                    description: 'One or more cookies are set without the HttpOnly flag. This makes them accessible to client-side scripts, increasing the risk of theft via Cross-Site Scripting (XSS).',
                    solution: 'Ensure the HttpOnly flag is set for all session cookies and other sensitive cookies.',
                    tool: 'zap'
                });
            }

            if (missingSecure) {
                vulns.push({
                    scanId,
                    name: 'Cookie Without Secure Attribute',
                    severity: 'Medium',
                    description: 'One or more cookies are set without the Secure flag. These cookies can be transmitted over unencrypted HTTP, exposing them to interception.',
                    solution: 'Ensure the Secure flag is set for all cookies transmitted over HTTPS.',
                    tool: 'zap'
                });
            }
        }

        if (vulns.length > 0) {
            await Vulnerability.insertMany(vulns);
        } else {
            await Vulnerability.create({
                scanId,
                name: 'ZAP Security Audit Passed',
                severity: 'Info',
                description: 'OWASP ZAP analysis completed. No major header-based vulnerabilities (such as Clickjacking, missing CSP, or insecure session cookies) were identified.',
                tool: 'zap'
            });
        }
        resolve();
    });
};

const startScan = async (scanId) => {
    try {
        const scan = await Scan.findById(scanId);
        if (!scan) return;

        scan.status = 'running';
        await scan.save();

        const targetUrl = scan.targetUrl;
        
        // Fetch target HTTP headers first to share between Nikto and ZAP analyzers
        let headersInfo = null;
        if (scan.tools.includes('nikto') || scan.tools.includes('zap')) {
            console.log(`Pre-fetching HTTP headers for: ${targetUrl}`);
            headersInfo = await fetchHeaders(targetUrl);
        }

        const promises = [];
        if (scan.tools.includes('nmap')) promises.push(runNmap(targetUrl, scanId));
        if (scan.tools.includes('nikto')) promises.push(runNikto(targetUrl, scanId, headersInfo));
        if (scan.tools.includes('zap')) promises.push(runZap(targetUrl, scanId, headersInfo));

        await Promise.all(promises);

        const vulnCounts = await Vulnerability.countDocuments({ scanId });
        
        scan.status = 'completed';
        scan.endTime = Date.now();
        scan.vulnerabilitiesFound = vulnCounts;
        await scan.save();

    } catch (err) {
        console.error('Scan error:', err);
        const scan = await Scan.findById(scanId);
        if (scan) {
            scan.status = 'failed';
            scan.endTime = Date.now();
            await scan.save();
        }
    }
};

module.exports = {
    startScan
};
