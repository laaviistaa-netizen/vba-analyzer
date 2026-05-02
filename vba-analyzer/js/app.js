﻿/* ==========================================================================
   SA ENTERPRISE - MAIN APPLICATION LOGIC (js/app.js)
   ========================================================================== */

const getProp = (obj, keys, def) => { for (const k of keys) { if (obj[k] != null) return obj[k]; } return def; };

// Maximum file size limit (10MB)
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// ============================================================================
// PHASE 1: GLOBAL ERROR HANDLING & ANALYSIS CACHE
// ============================================================================

// Global Error Handlers to prevent silent failures
window.addEventListener('error', (event) => {
    console.error('SA Enterprise Uncaught Error:', event.error);
    if(typeof showToast === 'function') showToast('An unexpected system error occurred. Check console.', 'error');
});
window.addEventListener('unhandledrejection', (event) => {
    console.error('SA Enterprise Unhandled Rejection:', event.reason);
    if(typeof showToast === 'function') showToast('An async background task failed.', 'error');
});

// Analysis Cache System to avoid re-analyzing identical files
const analysisCache = new Map();

// PHASE 1: Advanced File Processing with Task Queueing & Caching

/**
 * 🟢 FIX: Asynchronously handles Excel files (.xlsx, .xlsm, .xls) without blocking the UI.
 * It reads the file, identifies sheet names, and detects if a VBA project exists.
 * It creates a summary report as a virtual module instead of attempting complex VBA parsing, which prevents hangs.
 * @param {File} file The Excel file to process.
 * @returns {Promise<Array<Object>>} A promise that resolves with an array of virtual module data.
 */
async function handleExcelFile(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, {type: 'array'});
                const hasVba = workbook.vba ? 'Yes' : 'No';

                let results = [];
                let reportModuleName = `[Excel Report] ${file.name}`;
                
                let reportText = `EXCEL FILE ANALYSIS\n=====================\n\n`;
                reportText += `  File: ${file.name}\n`;
                reportText += `  Sheets (${workbook.SheetNames.length}): ${workbook.SheetNames.join(', ')}\n`;
                reportText += `  VBA Project Found: ${hasVba}\n\n`;
                if (hasVba === 'Yes') {
                    reportText += `NOTE: For a full analysis of the VBA code, please use the "Extract from Excel" tool and upload the exported files (.bas, .cls).\n`;
                }
                results.push({ module: reportModuleName, text: reportText });
                resolve(results);
            } catch (err) {
                console.error("Error processing Excel file:", err);
                showToast(`Failed to analyze Excel file: ${file.name}`, 'error');
                resolve([]); // Resolve with empty array on error to not break the flow
            }
        };
        reader.onerror = () => { showToast(`Error reading file: ${file.name}`, 'error'); resolve([]); };
        reader.readAsArrayBuffer(file);
    });
}

async function processMultipleFiles(filesArray) {
    if (!filesArray || filesArray.length === 0) return;
    
    const loadingOverlay = document.getElementById('loading-overlay');
    const loadingProgress = document.getElementById('loading-progress');
    if (loadingOverlay) loadingOverlay.style.display = 'flex';
    
    let newItems = [];
    let totalSize = 0;
    
    for (let i = 0; i < filesArray.length; i++) {
        let file = filesArray[i];
        if (loadingProgress) loadingProgress.innerText = `Processing file ${i + 1} of ${filesArray.length}...\n${file.name}`;
        
        // Yield to main thread to keep UI responsive during heavy loops
        await new Promise(resolve => setTimeout(resolve, 10)); 

        totalSize += file.size;
        if (file.size > MAX_FILE_SIZE) { 
            showToast(`File ${file.name} exceeds limits. Skipped.`, 'error'); 
            continue; 
        }
        
        // Cache key based on file metadata (name, size, last modified)
        const fileKey = `${file.name}_${file.size}_${file.lastModified}`;
        if (analysisCache.has(fileKey)) {
            newItems = newItems.concat(analysisCache.get(fileKey));
            if (loadingProgress) loadingProgress.innerText += ` [CACHED]`;
            continue;
        }

        let fileResults = [];
        const fileName = file.name.toLowerCase();
        const isExcelFile = fileName.endsWith('.xlsx') || fileName.endsWith('.xlsm') || fileName.endsWith('.xls');
        const isVbaFile = fileName.endsWith('.bas') || fileName.endsWith('.cls') || fileName.endsWith('.frm') || fileName.endsWith('.txt');
        
        try {
            if (isExcelFile) {
                fileResults = await handleExcelFile(file);
            } else if (isVbaFile) {
                const content = await file.text();
                const moduleName = file.name.replace(/\.(bas|cls|frm|txt)$/i, '');
                const lines = content.split(/\r?\n/);
                lines.forEach(lineText => {
                    fileResults.push({ module: moduleName, text: lineText });
                });
            } else if (fileName.endsWith('.json')) {
                const content = await file.text();
                let parsed = JSON.parse(content);
                let dataArr = Array.isArray(parsed) ? parsed : [];
                if (!Array.isArray(parsed) && typeof parsed === 'object') {
                    Object.keys(parsed).forEach(k => { if (Array.isArray(parsed[k])) dataArr = dataArr.concat(parsed[k]); });
                    if (!dataArr.length) dataArr = [parsed];
                }
                dataArr.forEach(x => {
                    fileResults.push({ 
                        module: String(x.module || x.Module || x.name || x.Name || 'Unknown'), 
                        text: typeof x.text === 'string' ? x.text : typeof x.Text === 'string' ? x.Text : typeof x.code === 'string' ? x.code : typeof x.Code === 'string' ? x.Code : typeof x.content === 'string' ? x.content : (x.text != null ? JSON.stringify(x.text) : '')
                    });
                });
            } else {
                showToast(`Unsupported file: ${file.name}`, 'error');
            }
            
            if (fileResults.length > 0) {
                // Store in cache for future uploads
                analysisCache.set(fileKey, fileResults);
                newItems = newItems.concat(fileResults);
            }
        } catch (err) {
            console.error(err);
            showToast(`Error reading ${file.name}`, 'error');
        }
    }
    
    if (newItems.length > 0) {
        allData = [...allData, ...newItems].filter(x => typeof x.text === 'string' && x.text.trim() !== '');
        
        let fnElement = document.getElementById('fileName');
        if (fnElement && allData.length > 0) {
            let uniqueModules = new Set(allData.map(x => x.module)).size;
            fnElement.innerText = `${uniqueModules} Modules Loaded`;
        }
        
        let fsElement = document.getElementById('fileSize');
        if(fsElement) {
            fsElement.innerText = (totalSize / 1024).toFixed(2) + ' KB+';
            fsElement.classList.remove('hidden');
        }
        
        closeAllTabs();
        processDataAndMetrics(true);
    } else {
        if (loadingOverlay) loadingOverlay.style.display = 'none';
    }
}

function handleFileUpload(files) {
    processMultipleFiles(Array.from(files));
}

// 🟢 التحديث الشامل لدالة الريسيت
async function resetApp() {
    if (!confirm('Clear the workspace? All unsaved analysis will be lost.')) return;
    
    // 1. تصفير البيانات من الذاكرة
    allData = []; grouped = {}; originalGrouped = {}; riskData = []; perfData = []; moduleMetrics = {};
    allSubsList = []; allFuncsList = []; 
    
    // 1.1. إيقاف أي عملية تحليل حالية لمنع تعليق الصفحة بعد الريست
    if (activeWorker) { activeWorker.terminate(); activeWorker = null; }
    
    // 2. إغلاق كل التابات بالقوة والرجوع للداشبورد (حسب طلبك)
    closeAllTabs(); 
    currentCodeText = ''; currentModule = ''; callGraphData = [];
    if (currentAIController && typeof currentAIController.abort === 'function') { currentAIController.abort(); currentAIController = null; }
    
    // 3. تصفير واجهة الداشبورد بالكامل
    document.getElementById('fileInput').value = '';
    document.getElementById('fileName').innerText = 'Awaiting File';
    document.getElementById('fileSize').classList.add('hidden');
    document.getElementById('loading-overlay').style.display = 'none';
    
    // تصفير الأرقام
    const upd = (id, val, color) => { let el = document.getElementById(id); if (el) { el.innerText = val; if(color !== undefined) el.style.color = color; else el.style.color = ''; } };
    const statsToReset = {
        'dash-score': '—', 'dash-tech-debt': '0h 0m', 'dash-risks': '0', 'dash-perf': '0', 'dash-lines': '0', 
        'dash-avg-size': '0', 'dash-public': '0', 'dash-comments': '0%', 'dash-opt-explicit': '0%', 
        'dash-longest': '0', 'dash-subs': '0', 'dash-funcs': '0', 'dash-crit': '0'
    };
    Object.entries(statsToReset).forEach(([id, value]) => {
        upd(id, value, '');
    });
    
    // تصفير الشريط الأيسر والقوائم
    let sEl = document.getElementById('excelObjects'), fEl = document.getElementById('formsList'), mEl = document.getElementById('modulesList');
    if (sEl) sEl.innerHTML = ''; if (fEl) fEl.innerHTML = ''; if (mEl) mEl.innerHTML = '';
    upd('sCount', '0'); upd('fCount', '0'); upd('mCount', '0');

    let tbody = document.getElementById('modules-tbody'); if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4" style="color:var(--text-muted)">No data</td></tr>';
    let recList = document.getElementById('recommendations-list'); if (recList) recList.innerHTML = '<div style="color:var(--text-muted);font-size:13px">Upload JSON to analyze workspace.</div>';
    
    // 4. تدمير الشارتات لمنع تداخل البيانات القديمة
    if (typeof complexityChart !== 'undefined' && complexityChart !== null) { complexityChart.destroy(); complexityChart = null; }
    if (typeof riskPieChart !== 'undefined' && riskPieChart !== null) { riskPieChart.destroy(); riskPieChart = null; }

    // 5. مسح الجلسة من المتصفح عشان لو عملت Refresh تلاقي الموقع فاضي
    try { 
        await setDB('sa_vba_data', null); 
        await setDB('sa_vba_original', null); 
        localStorage.removeItem('sa_vba_name'); 
    } catch(e) { console.error(e); }

    showToast('Workspace reset successfully', 'success');
}

async function saveToSession() {
    try { await setDB('sa_vba_data', allData); await setDB('sa_vba_original', originalGrouped); let fn = document.getElementById('fileName'); if (fn) localStorage.setItem('sa_vba_name', fn.innerText); } catch(e) { console.error(e); }
}

async function restoreSession() {
    try {
        let saved = await getDB('sa_vba_data'), original = await getDB('sa_vba_original'), name = localStorage.getItem('sa_vba_name');
        if (saved && name) {
            try {
                allData = saved; if (original) originalGrouped = original;
                let fn = document.getElementById('fileName'); if (fn) fn.innerText = name;
                processDataAndMetrics(false);
                if (!originalGrouped || !Object.keys(originalGrouped).length) originalGrouped = JSON.parse(JSON.stringify(grouped));
                showToast('Session restored', 'success');
            } catch(e) { console.error('Restore session error:', e); }
        } else {
            // No saved session - hide overlay and show welcome message
            let overlay = document.getElementById('loading-overlay');
            if (overlay) overlay.style.display = 'none';
        }
    } catch(e) { console.error('Session restore failed:', e); let overlay = document.getElementById('loading-overlay'); if (overlay) overlay.style.display = 'none'; }
    sessionRestored = true; // Always set to true after restore attempt
}

window.updateDashboardUI = () => {
    if (allData && allData.length > 0) processDataAndMetrics(false);
};

/**
 * Initializes UI enhancements for a more professional look and feel.
 * This function is called once the DOM is fully loaded.
 */
function initializeUIEnhancements() {
    // --- 1. Create and inject animated logo styles and dropdown styles ---
    const style = document.createElement('style');
    style.textContent = `
        .header-title-container {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .animated-logo {
            font-weight: bold;
            font-size: 1.6em;
            color: var(--primary-color);
            display: inline-block;
            cursor: pointer;
        }
        .animated-logo .char {
            display: inline-block;
            transition: transform 0.3s cubic-bezier(0.68, -0.55, 0.27, 1.55);
        }
        .animated-logo:hover .char1 {
            transform: translateY(-4px) scale(1.1) rotate(-5deg);
        }
        .animated-logo:hover .char2 {
            transform: translateY(4px) scale(1.1) rotate(5deg);
        }
        .enterprise-text {
            font-size: 0.8em;
            font-weight: normal;
            color: var(--text-muted);
            margin-left: 5px;
            align-self: flex-end;
            padding-bottom: 2px;
        }
        /* Dropdown for export buttons */
        .toolbar-item.dropdown {
            position: relative;
        }
        .dropdown-menu {
            position: absolute;
            top: 100%;
            right: 0;
            background-color: var(--sidebar-bg);
            border: 1px solid var(--border-color);
            border-radius: 6px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            padding: 6px;
            margin-top: 8px;
            min-width: 220px;
            z-index: 1000;
            display: none; /* Initially hidden */
            flex-direction: column;
            gap: 4px;
        }
        .dropdown:hover .dropdown-menu {
            display: flex;
        }
        .dropdown-menu .toolbar-item {
            width: 100%;
            justify-content: flex-start;
            padding: 8px 12px;
        }
        .dropdown-menu .toolbar-item:hover {
            background-color: var(--primary-hover);
            color: #fff;
        }
    `;
    document.head.appendChild(style);

    // --- 2. Replace header title with the new animated logo ---
    // Assuming the title is inside a div in the header. We will target it.
    const headerTitle = document.querySelector('.header-title'); // You might need to add this class to your title's container div in index.html
    if (headerTitle) {
        headerTitle.classList.add('header-title-container');
        headerTitle.innerHTML = `
            <div class="animated-logo" title="Sayed Allam">
                <span class="char char1">S</span><span class="char char2">A</span>
            </div>
            <span class="enterprise-text">Enterprise</span>
        `;
    }
}

// Run UI enhancements when the page is loaded
document.addEventListener('DOMContentLoaded', initializeUIEnhancements);

async function analyzeSnippet() {
    const inputArea = document.getElementById('snippetInput');
    const resultsContainer = document.getElementById('snippetResultsContainer');
    const analyzeBtn = document.getElementById('analyzeSnippetBtn');

    const code = inputArea.value.trim();
    if (!code) {
        showToast('Please enter VBA code to analyze.', 'error');
        return;
    }

    // 1. Set loading state
    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = `<div class="loader-ring-small"></div> Analyzing...`;
    resultsContainer.innerHTML = `<div class="text-center text-muted-xs p-10 m-auto"><div class="loader-ring mx-auto mb-4"></div><p>Performing deep analysis on your code...</p></div>`;

    // 2. Prepare data for the worker
    const snippetData = code.split('\n').map(line => ({ module: 'ManualSnippet', text: line }));

    // 3. Use a temporary worker to avoid conflicts with the main one
    const snippetWorker = new Worker('js/worker.js');

    snippetWorker.onmessage = (e) => {
        const analysis = e.data;
        renderSnippetResults(analysis, resultsContainer);
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = `<i class="fa-solid fa-microchip"></i> Analyze Code`;
        snippetWorker.terminate();
    };

    snippetWorker.onerror = (err) => {
        console.error("Snippet Worker Error:", err);
        resultsContainer.innerHTML = `<div class="text-center text-rose-400 p-10 m-auto"><i class="fa-solid fa-triangle-exclamation text-3xl mb-4"></i><p class="font-bold">Analysis Failed</p><p class="text-xs mt-2 text-muted-small">${escapeHTML(err.message)}</p></div>`;
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = `<i class="fa-solid fa-microchip"></i> Analyze Code`;
        snippetWorker.terminate();
    };

    snippetWorker.postMessage({ allData: snippetData });
}

function renderSnippetResults(analysis, container) {
    const { riskData, perfData, moduleMetrics, longestFunctionInfo } = analysis;
    
    let suggestions = [];
    if (longestFunctionInfo && longestFunctionInfo.length > 100) {
        suggestions.push({ text: `The function '${longestFunctionInfo.name}' is very long (${longestFunctionInfo.length} lines). Consider breaking it down into smaller, more manageable functions.`, type: 'quality' });
    }
    if (!moduleMetrics['ManualSnippet']?.optExplicit) {
        suggestions.push({ text: "Add 'Option Explicit' at the top of your code to enforce variable declaration and prevent typos.", type: 'quality' });
    }
    if (perfData.length > 2) {
        suggestions.push({ text: `Found ${perfData.length} potential performance issues. Avoid using .Select/.Activate and reference objects directly.`, type: 'perf' });
    }
    if (riskData.some(r => r.fix.includes('GoTo'))) {
        suggestions.push({ text: 'The use of "GoTo" was detected. This can make code hard to read and maintain. Consider refactoring to use loops or If/Then/Else structures.', type: 'quality' });
    }

    let resultsHTML = `
        <div class="flex justify-between items-center mb-4">
            <h3 class="text-lg font-bold text-cyan-400">Analysis Report</h3>
            <div class="flex gap-2">
                <button onclick="copySnippetResults()" class="header-btn text-xs"><i class="fa-regular fa-copy"></i> Copy</button>
                <button onclick="exportSnippetPDF()" class="header-btn text-xs"><i class="fa-solid fa-file-pdf text-rose-400"></i> PDF</button>
            </div>
        </div>
        <div id="snippet-report-content" class="space-y-4">
    `;

    resultsHTML += createResultSection('⚠️ Security & Code Risks', 'danger', riskData, item => `<strong>Line ${item.line}:</strong> ${escapeHTML(item.fix)}<br><code class="text-xs text-muted-small bg-black/20 p-1 rounded">${escapeHTML(item.text)}</code>`);
    resultsHTML += createResultSection('⚡ Performance Issues', 'warning', perfData, item => `<strong>Line ${item.line}:</strong> ${escapeHTML(item.fix)}<br><code class="text-xs text-muted-small bg-black/20 p-1 rounded">${escapeHTML(item.text)}</code>`);
    resultsHTML += createResultSection('💡 Quality Suggestions', 'info', suggestions, item => escapeHTML(item.text));

    if (riskData.length === 0 && perfData.length === 0 && suggestions.length === 0) {
        resultsHTML += `<div class="text-center text-emerald-400 p-10"><i class="fa-solid fa-check-circle text-3xl mb-4"></i><p>No issues found. Your code looks clean!</p></div>`;
    }

    resultsHTML += `</div>`;
    container.innerHTML = resultsHTML;
}

function createResultSection(title, type, data, formatter) {
    if (!data || data.length === 0) return '';
    let colorClass = `text-${type === 'danger' ? 'rose' : type === 'warning' ? 'yellow' : 'cyan'}-400`;
    let borderClass = `border-${type === 'danger' ? 'rose' : type === 'warning' ? 'yellow' : 'cyan'}-500/30`;
    let iconClass = `fa-solid ${type === 'danger' ? 'fa-shield-virus' : type === 'warning' ? 'fa-bolt' : 'fa-lightbulb'}`;

    return `<div class="p-4 rounded-lg border ${borderClass} bg-black/20">
        <h4 class="font-bold mb-3 ${colorClass} flex items-center gap-2"><i class="${iconClass}"></i>${title} <span class="text-xs px-2 py-0.5 rounded-full bg-white/10">${data.length}</span></h4>
        <ul class="space-y-3 text-sm text-main-color list-disc list-inside pl-2">${data.map(item => `<li>${formatter(item)}</li>`).join('')}</ul>
    </div>`;
}

function copySnippetResults() {
    const content = document.getElementById('snippet-report-content');
    if (!content) return;
    let textToCopy = '';
    content.querySelectorAll('div.p-4').forEach(section => {
        const title = section.querySelector('h4').innerText.replace(/\s\d+$/, '');
        textToCopy += `${title}\n====================\n`;
        section.querySelectorAll('li').forEach(li => { textToCopy += `- ${li.innerText.replace(/\n/g, ' ')}\n`; });
        textToCopy += '\n';
    });
    navigator.clipboard.writeText(textToCopy.trim()).then(() => showToast('Report copied!', 'success')).catch(() => showToast('Failed to copy.', 'error'));
}

function exportSnippetPDF() {
    const content = document.getElementById('snippet-report-content');
    if (!content) { showToast('No report to export.', 'error'); return; }
    const contentForPDF = content.cloneNode(true);
    contentForPDF.style.fontFamily = "'DM Sans', 'Cairo', sans-serif";
    contentForPDF.style.color = '#111827';
    contentForPDF.querySelectorAll('div.p-4').forEach(el => { el.style.background = '#f9fafb'; el.style.border = '1px solid #e5e7eb'; });
    contentForPDF.querySelectorAll('h4').forEach(el => el.style.color = '#6366f1');
    contentForPDF.querySelectorAll('code').forEach(el => { el.style.background = '#e5e7eb'; el.style.padding = '2px 4px'; el.style.borderRadius = '4px'; el.style.color = '#4b5563'; });
    const container = buildPDFContainer('VBA Snippet Analysis Report', contentForPDF.innerHTML);
    triggerPDFDownload(container, 'VBA_Snippet_Report.pdf', false);
}