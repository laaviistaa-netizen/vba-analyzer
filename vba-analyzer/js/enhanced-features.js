/* ==========================================================================
   SA ENTERPRISE - ENHANCED FEATURES (js/enhanced-features.js)
   ========================================================================== */

// ============================================================================
// 1. ADVANCED STATISTICS & METRICS
// ============================================================================

class AdvancedMetrics {
    constructor() {
        this.metrics = {};
    }

    // حساب تعقيد دالة (Cyclomatic Complexity)
    calculateCyclomaticComplexity(functionCode) {
        const decisions = (
            (functionCode.match(/if\s*\(/gi) || []).length +
            (functionCode.match(/else\s*if\s*\(/gi) || []).length +
            (functionCode.match(/else\s*\b/gi) || []).length +
            (functionCode.match(/for\s*\(/gi) || []).length +
            (functionCode.match(/while\s*\(/gi) || []).length +
            (functionCode.match(/do\s*\b/gi) || []).length +
            (functionCode.match(/select\s+case/gi) || []).length +
            (functionCode.match(/case\s+\w+/gi) || []).length +
            (functionCode.match(/and\s+/gi) || []).length +
            (functionCode.match(/or\s+/gi) || []).length
        );
        return Math.max(1, decisions + 1);
    }

    // حساب نسبة التعليقات
    calculateCommentRatio(code) {
        const lines = code.split('\n');
        const commentLines = lines.filter(l => {
            const trimmed = l.trim();
            return trimmed.startsWith("'") || trimmed.startsWith("rem ");
        }).length;
        return lines.length > 0 ? Math.round((commentLines / lines.length) * 100) : 0;
    }

    // اكتشاف الكود المكرر (Duplicate Code Detection)
    detectDuplicateCode(allModules) {
        const codeMap = new Map();
        const duplicates = [];

        allModules.forEach(module => {
            const code = module.code || '';
            const lines = code.split('\n');
            
            for (let i = 0; i < lines.length - 5; i++) {
                const chunk = lines.slice(i, i + 5).join('\n').trim();
                if (chunk.length > 20) {
                    if (codeMap.has(chunk)) {
                        duplicates.push({
                            module1: codeMap.get(chunk),
                            module2: module.name,
                            code: chunk
                        });
                    } else {
                        codeMap.set(chunk, module.name);
                    }
                }
            }
        });

        return duplicates;
    }

    // حساب Maintainability Index
    calculateMaintainabilityIndex(code, cycloComplexity, commentRatio) {
        const lines = code.split('\n').length;
        const halstead = this.calculateHalsteadMetrics(code);
        
        const mi = (171 - 5.2 * Math.log(halstead.volume) - 0.23 * cycloComplexity - 16.2 * Math.log(lines) + 50 * Math.sqrt(2.4 * commentRatio)) / 171 * 100;
        
        return Math.max(0, Math.min(100, mi));
    }

    // Halstead Metrics
    calculateHalsteadMetrics(code) {
        const operators = new Set();
        const operands = new Set();
        
        const opRegex = /[\+\-\*\/\%\=\<\>\!\&\|\^]/g;
        const opMatches = code.match(opRegex) || [];
        
        code.replace(opRegex, '').split(/\s+/).forEach(word => {
            if (word && /^[a-zA-Z_]\w*$/.test(word)) {
                operands.add(word);
            }
        });
        
        opMatches.forEach(op => operators.add(op));
        
        const volume = (opMatches.length + code.split(/\s+/).length) * Math.log2(operators.size + operands.size);
        
        return {
            operators: operators.size,
            operands: operands.size,
            volume: volume
        };
    }

    // اكتشاف المتغيرات غير المستخدمة (Dead Code)
    detectDeadCode(code) {
        const deadCode = [];
        const varPattern = /(?:dim|private|public|static)\s+(\w+)/gi;
        const matches = [...code.matchAll(varPattern)];
        
        matches.forEach(match => {
            const varName = match[1];
            const uses = (code.match(new RegExp(`\\b${varName}\\b`, 'g')) || []).length;
            
            if (uses === 1) { // فقط التعريف بدون استخدام
                deadCode.push(varName);
            }
        });
        
        return deadCode;
    }

    // حساب LCOM (Lack of Cohesion of Methods)
    calculateLCOM(classMethods) {
        // تبسيط الحساب
        return Math.min(100, (classMethods.length * 5));
    }
}

// ============================================================================
// 2. ADVANCED SEARCH & FILTERING
// ============================================================================

class AdvancedSearchEngine {
    constructor() {
        this.data = [];
        this.filters = {};
    }

    // Boolean Search
    booleanSearch(query, data) {
        const tokens = query.split(/\s+(AND|OR|NOT)\s+/i);
        return this.evaluateTokens(tokens, data);
    }

    evaluateTokens(tokens, data) {
        // تنفيذ البحث المنطقي
        return data.filter(item => {
            let result = true;
            for (let i = 0; i < tokens.length; i++) {
                if (tokens[i].toUpperCase() === 'AND') {
                    result = result && this.matches(tokens[i+1], item);
                    i++;
                } else if (tokens[i].toUpperCase() === 'OR') {
                    result = result || this.matches(tokens[i+1], item);
                    i++;
                } else if (tokens[i].toUpperCase() === 'NOT') {
                    result = result && !this.matches(tokens[i+1], item);
                    i++;
                }
            }
            return result;
        });
    }

    matches(query, item) {
        return item.code.toLowerCase().includes(query.toLowerCase());
    }

    // Regex Search
    regexSearch(pattern, data) {
        try {
            const regex = new RegExp(pattern, 'gi');
            return data.filter(item => regex.test(item.code));
        } catch (e) {
            return [];
        }
    }

    // Timeline Search
    timelineSearch(startDate, endDate, data) {
        return data.filter(item => {
            const date = new Date(item.date);
            return date >= startDate && date <= endDate;
        });
    }

    // Deep Search
    deepSearch(criteria) {
        const results = {
            deadCode: [],
            globalVariables: [],
            unusedFunctions: []
        };

        // اكتشاف الكود الميت
        if (criteria.deadCode) {
            results.deadCode = this.findDeadCode(this.data);
        }

        // البحث عن المتغيرات العامة
        if (criteria.globalVariables) {
            results.globalVariables = this.findGlobalVariables(this.data);
        }

        // اكتشاف الدوال غير المستخدمة
        if (criteria.unusedFunctions) {
            results.unusedFunctions = this.findUnusedFunctions(this.data);
        }

        return results;
    }

    findDeadCode(data) {
        return data.filter(item => {
            const metrics = new AdvancedMetrics();
            return metrics.detectDeadCode(item.code).length > 0;
        });
    }

    findGlobalVariables(data) {
        const globals = [];
        const globalPattern = /^public\s+(\w+)/gmi;
        
        data.forEach(item => {
            let match;
            while ((match = globalPattern.exec(item.code)) !== null) {
                globals.push({
                    module: item.name,
                    variable: match[1]
                });
            }
        });
        
        return globals;
    }

    findUnusedFunctions(data) {
        const functionMap = new Map();
        const functionCalls = new Set();

        // تجميع جميع الدوال
        data.forEach(item => {
            const funcPattern = /(?:sub|function)\s+(\w+)/gi;
            let match;
            while ((match = funcPattern.exec(item.code)) !== null) {
                functionMap.set(match[1].toLowerCase(), {
                    name: match[1],
                    module: item.name
                });
            }
        });

        // تجميع جميع استدعاءات الدوال
        data.forEach(item => {
            const callPattern = /\b(\w+)\s*\(/g;
            let match;
            while ((match = callPattern.exec(item.code)) !== null) {
                functionCalls.add(match[1].toLowerCase());
            }
        });

        // إيجاد الدوال غير المستخدمة
        const unused = [];
        functionMap.forEach((func, name) => {
            if (!functionCalls.has(name)) {
                unused.push(func);
            }
        });

        return unused;
    }
}

// ============================================================================
// 3. VERSION COMPARISON
// ============================================================================

class VersionComparison {
    constructor() {
        this.file1 = null;
        this.file2 = null;
    }

    async loadFiles(file1, file2) {
        this.file1 = await file1.text();
        this.file2 = await file2.text();
    }

    generateDiff() {
        const lines1 = this.file1.split('\n');
        const lines2 = this.file2.split('\n');
        const diffs = [];

        const maxLines = Math.max(lines1.length, lines2.length);

        for (let i = 0; i < maxLines; i++) {
            const line1 = lines1[i] || '';
            const line2 = lines2[i] || '';

            if (line1 === line2) {
                diffs.push({
                    type: 'unchanged',
                    lineNum1: i + 1,
                    lineNum2: i + 1,
                    content: line1
                });
            } else if (line1 !== '' && line2 === '') {
                diffs.push({
                    type: 'removed',
                    lineNum: i + 1,
                    content: line1
                });
            } else if (line1 === '' && line2 !== '') {
                diffs.push({
                    type: 'added',
                    lineNum: i + 1,
                    content: line2
                });
            } else {
                diffs.push({
                    type: 'modified',
                    lineNum1: i + 1,
                    lineNum2: i + 1,
                    content1: line1,
                    content2: line2
                });
            }
        }

        return diffs;
    }

    getStatistics() {
        const diffs = this.generateDiff();
        return {
            added: diffs.filter(d => d.type === 'added').length,
            removed: diffs.filter(d => d.type === 'removed').length,
            modified: diffs.filter(d => d.type === 'modified').length,
            unchanged: diffs.filter(d => d.type === 'unchanged').length,
            totalChange: (diffs.filter(d => d.type !== 'unchanged').length / diffs.length * 100).toFixed(2)
        };
    }
}

// ============================================================================
// 4. ALERT SYSTEM
// ============================================================================

class AlertSystem {
    constructor() {
        this.alerts = [];
        this.subscribers = [];
    }

    addAlert(alert) {
        this.alerts.push({
            id: Date.now(),
            timestamp: new Date(),
            ...alert
        });
        this.notifySubscribers();
    }

    createSecurityAlert(issue) {
        this.addAlert({
            type: 'security',
            severity: 'high',
            title: 'Security Issue Detected',
            message: issue
        });
    }

    createPerformanceAlert(issue) {
        this.addAlert({
            type: 'performance',
            severity: 'medium',
            title: 'Performance Issue Detected',
            message: issue
        });
    }

    createQualityAlert(issue) {
        this.addAlert({
            type: 'quality',
            severity: 'low',
            title: 'Code Quality Issue',
            message: issue
        });
    }

    subscribe(callback) {
        this.subscribers.push(callback);
    }

    notifySubscribers() {
        this.subscribers.forEach(cb => cb(this.alerts));
    }

    getAlerts(type = null) {
        if (!type) return this.alerts;
        return this.alerts.filter(a => a.type === type);
    }

    clearAlert(id) {
        this.alerts = this.alerts.filter(a => a.id !== id);
        this.notifySubscribers();
    }
}

// ============================================================================
// 5. CUSTOM REPORT GENERATOR
// ============================================================================

class ReportGenerator {
    constructor(analysisData) {
        this.data = analysisData;
    }

    generateExecutiveSummary() {
        return {
            title: 'Executive Summary',
            sections: [
                {
                    name: 'Overview',
                    content: `Analyzed ${this.data.moduleCount} modules with ${this.data.totalLines} lines of code`
                },
                {
                    name: 'Key Findings',
                    items: [
                        `Health Score: ${this.data.healthScore}%`,
                        `Total Risks: ${this.data.risks}`,
                        `Performance Issues: ${this.data.perfIssues}`,
                        `Technical Debt: ${this.data.technicalDebt}`
                    ]
                },
                {
                    name: 'Recommendations',
                    items: this.data.recommendations || []
                }
            ]
        };
    }

    generateTechnicalReport() {
        return {
            title: 'Technical Analysis Report',
            sections: [
                {
                    name: 'Code Metrics',
                    metrics: {
                        totalLines: this.data.totalLines,
                        averageModuleSize: this.data.avgModuleSize,
                        publicFunctions: this.data.publicFuncs,
                        commentRatio: this.data.commentRatio
                    }
                },
                {
                    name: 'Detailed Issues',
                    risks: this.data.risks,
                    perfIssues: this.data.perfIssues
                },
                {
                    name: 'Modules Overview',
                    modules: this.data.modules
                }
            ]
        };
    }

    generateRiskAssessment() {
        return {
            title: 'Risk Assessment Report',
            sections: [
                {
                    name: 'Risk Summary',
                    totalRisks: this.data.risks.length,
                    highRisk: this.data.risks.filter(r => r.severity === 'high').length,
                    mediumRisk: this.data.risks.filter(r => r.severity === 'medium').length,
                    lowRisk: this.data.risks.filter(r => r.severity === 'low').length
                },
                {
                    name: 'Risk Details',
                    items: this.data.risks
                },
                {
                    name: 'Mitigation Strategies',
                    strategies: this.generateMitigationStrategies()
                }
            ]
        };
    }

    generateMitigationStrategies() {
        return [
            'Add Option Explicit to all modules',
            'Implement error handling in all procedures',
            'Use meaningful variable names',
            'Add code comments for complex logic',
            'Break down large functions into smaller units'
        ];
    }

    exportAsJSON(reportType) {
        const method = `generate${reportType}`;
        if (typeof this[method] === 'function') {
            return JSON.stringify(this[method](), null, 2);
        }
        return null;
    }

    exportAsHTML(reportType) {
        const report = this.exportAsJSON(reportType);
        const parsed = JSON.parse(report);
        
        let html = `<h1>${parsed.title}</h1>`;
        parsed.sections.forEach(section => {
            html += `<h2>${section.name}</h2>`;
            if (section.items) {
                html += '<ul>';
                section.items.forEach(item => {
                    html += `<li>${item}</li>`;
                });
                html += '</ul>';
            }
            if (section.metrics) {
                html += '<dl>';
                Object.entries(section.metrics).forEach(([key, value]) => {
                    html += `<dt>${key}</dt><dd>${value}</dd>`;
                });
                html += '</dl>';
            }
        });
        
        return html;
    }
}

// ============================================================================
// 6. PERFORMANCE MONITORING
// ============================================================================

class PerformanceMonitor {
    constructor() {
        this.metrics = {};
        this.thresholds = {
            analysis: 5000, // 5 seconds
            fileLoad: 2000,  // 2 seconds
            render: 1000     // 1 second
        };
    }

    startMeasure(name) {
        this.metrics[name] = {
            start: performance.now(),
            memory: performance.memory?.usedJSHeapSize || 0
        };
    }

    endMeasure(name) {
        if (!this.metrics[name]) return;
        
        const duration = performance.now() - this.metrics[name].start;
        const memoryDelta = (performance.memory?.usedJSHeapSize || 0) - this.metrics[name].memory;
        
        this.metrics[name].duration = duration;
        this.metrics[name].memory = memoryDelta;
        
        if (duration > this.thresholds[name]) {
            console.warn(`⚠️ ${name} took ${duration.toFixed(2)}ms (threshold: ${this.thresholds[name]}ms)`);
        }
        
        return {
            duration: duration.toFixed(2),
            memory: (memoryDelta / 1024 / 1024).toFixed(2) + 'MB'
        };
    }

    getMetrics() {
        return this.metrics;
    }

    clearMetrics() {
        this.metrics = {};
    }
}

// ============================================================================
// 7. EXPORT FUNCTIONS
// ============================================================================

function initializeEnhancedFeatures() {
    window.advancedMetrics = new AdvancedMetrics();
    window.searchEngine = new AdvancedSearchEngine();
    window.alertSystem = new AlertSystem();
    window.perfMonitor = new PerformanceMonitor();
    
    console.log('✅ Enhanced Features Initialized');
}

// تهيئة الميزات المحسّنة عند تحميل الصفحة
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeEnhancedFeatures);
} else {
    initializeEnhancedFeatures();
}

// ============================================================================
// 8. ERROR HANDLING
// ============================================================================

window.addEventListener('error', (event) => {
    console.error('❌ Uncaught Error:', event.error);
    if (window.alertSystem) {
        window.alertSystem.createSecurityAlert(`Uncaught Error: ${event.error.message}`);
    }
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('❌ Unhandled Promise Rejection:', event.reason);
    if (window.alertSystem) {
        window.alertSystem.createSecurityAlert(`Promise Rejection: ${event.reason}`);
    }
});
