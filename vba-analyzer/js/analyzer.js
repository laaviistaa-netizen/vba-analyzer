let activeWorker = null; // 🟢 متغير لمراقبة الـ Worker وإدارة الذاكرة

function processDataAndMetrics(isNewFile = false) {
    document.getElementById('loading-overlay').style.display = 'flex';
    
    // 🟢 إنهاء العامل القديم لو موجود لمنع تداخل العمليات وتسريب الذاكرة
    if (activeWorker) {
        activeWorker.terminate();
    }
    
    // Safety timeout - hide overlay if Worker doesn't respond in 10 seconds
    const overlayTimeout = setTimeout(() => {
        let overlay = document.getElementById('loading-overlay');
        if (overlay && overlay.style.display !== 'none') {
            overlay.style.display = 'none';
            console.warn('Worker timeout - overlay hidden after 10s');
        }
    }, 10000);
    
    activeWorker = new Worker('js/worker.js');
    
    activeWorker.onmessage = async function(e) {
        clearTimeout(overlayTimeout); // Clear the safety timeout
        try {
            const data = e.data;
            grouped = data.grouped;
        
        // 🟢 استخدام JSON Deep Copy لضمان عدم التعديل العكسي
        if (isNewFile) originalGrouped = JSON.parse(JSON.stringify(grouped));
        
        riskData = data.riskData; perfData = data.perfData; moduleMetrics = data.moduleMetrics;
        allSubsList = data.allSubsList; allFuncsList = data.allFuncsList;
        callGraphData = data.callGraphData; window._longestFunctionInfo = data.longestFunctionInfo;
        let mTotalLines = data.totalLines || 0, mModuleCount = data.moduleCount || 0;
        let mTotalComments = data.totalComments || 0, mTotalOptExplicit = data.totalOptExplicit || 0, mTotalPublic = data.totalPublic || 0;
        let avgSize = mModuleCount ? Math.round(mTotalLines / mModuleCount) : 0;
        let commentsRatio = mTotalLines ? Math.round((mTotalComments / mTotalLines) * 100) : 0;
        let optExplicitPercent = mModuleCount ? Math.round((mTotalOptExplicit / mModuleCount) * 100) : 0;
        let score = Math.max(0, 100 - riskData.length * 5 - perfData.length * 2);
        let scoreColor = score >= 90 ? '#10b981' : score >= 70 ? '#f59e0b' : '#f43f5e';
        const upd = (id, val, color) => { let el = document.getElementById(id); if (el) { el.innerText = val; if (color) el.style.color = color; } };
        upd('dash-score', mTotalLines ? score + '%' : '—', scoreColor);
        upd('dash-risks', riskData.length); upd('dash-perf', perfData.length);
        upd('dash-lines', mTotalLines); upd('dash-avg-size', avgSize);
        upd('dash-public', mTotalPublic); upd('dash-comments', commentsRatio + '%');
        upd('dash-opt-explicit', optExplicitPercent + '%');
        upd('dash-longest', window._longestFunctionInfo ? window._longestFunctionInfo.length : 0);
        upd('dash-subs', allSubsList.length); upd('dash-funcs', allFuncsList.length);
        let critSet = new Set([...riskData.map(r => r.module), ...perfData.map(p => p.module)]);
        upd('dash-crit', critSet.size);
        buildSidebarTree(); updateDashboardCharts(); updateModulesTable(); generateRecommendations();
        let currTitle = document.getElementById('current-mod-title')?.innerText || '';
        if (currTitle.includes('Sub Procedures')) renderOverviewDetails('subs');
        else if (currTitle.includes('Functions Details')) renderOverviewDetails('funcs');
        else if (currTitle.includes('Critical Modules')) renderOverviewDetails('critical');
        else if (currentModule && grouped[currentModule]) openCodeTab(currentModule);
            document.getElementById('loading-overlay').style.display = 'none';
            if (isNewFile && mTotalLines > 0) { await saveToSession(); showToast(`Processed ${mTotalLines} lines successfully`, 'success'); }
            
            // تنظيف المتغير بعد الانتهاء
            activeWorker.terminate();
            activeWorker = null;
        } catch(err) {
            console.error('Worker message error:', err);
            document.getElementById('loading-overlay').style.display = 'none';
            activeWorker.terminate();
            activeWorker = null;
        }
    };
    
    activeWorker.onerror = (event) => { 
        console.error('Worker processing error:', event.message || event.error || event);
        document.getElementById('loading-overlay').style.display = 'none'; 
        showToast('Processing error. Please try again. See console for details.', 'error'); 
        activeWorker.terminate(); 
        activeWorker = null; 
    };
    
    activeWorker.postMessage({ allData });
}

function stripCommentsForSyntax(line) {
    let result = '', inString = false, stringChar = '', i = 0;
    while (i < line.length) {
        let c = line[i];
        if ((c === '"' || c === "'") && (i === 0 || line[i-1] !== '\\')) {
            if (!inString) { inString = true; stringChar = c; }
            else if (c === stringChar) inString = false;
            result += c; i++; continue;
        }
        if (!inString && (c === "'" || line.substr(i,4).toLowerCase() === 'rem ')) break;
        result += c; i++;
    }
    return result.trim();
}

function validateSyntax() {
    if (!currentModule) { showToast('No module selected', 'error'); return; }
    let ed = document.getElementById('liveEditor');
    let rawCode = isEditMode && ed ? ed.value : currentCodeText;
    let lines = rawCode.split('\n'), cleanLines = [], hasUnqualified = false;
    for (let line of lines) {
        let cl = stripCommentsForSyntax(line); cleanLines.push(cl);
        let idx = cl.toLowerCase().indexOf('activesheet.');
        if (idx > -1) { let prefix = cl.substring(0, idx).trim(); if (!prefix.toLowerCase().endsWith('thisworkbook.')) { if (!prefix.slice(-1).match(/[a-z0-9_]/i)) hasUnqualified = true; } }
    }
    let cleanCode = cleanLines.join('\n'), errors = [];
    let subStarts = (cleanCode.match(/(?:^|\n)[ \t]*(?:(?:Public|Private|Friend)\s+)?(?:Static\s+)?Sub\s+[A-Za-z0-9_]+\b/gi) || []).length;
    let subEnds = (cleanCode.match(/(?:^|\n)[ \t]*End\s+Sub\b/gi) || []).length;
    let funcStarts = (cleanCode.match(/(?:^|\n)[ \t]*(?:(?:Public|Private|Friend)\s+)?(?:Static\s+)?Function\s+[A-Za-z0-9_]+\b/gi) || []).length;
    let funcEnds = (cleanCode.match(/(?:^|\n)[ \t]*End\s+Function\b/gi) || []).length;
    if (subStarts !== subEnds) errors.push(`Sub blocks: ${subStarts} opened vs ${subEnds} closed`);
    if (funcStarts !== funcEnds) errors.push(`Function blocks: ${funcStarts} opened vs ${funcEnds} closed`);
    if (hasUnqualified) errors.push('Unqualified ActiveSheet reference found');
    if (errors.length) showToast('Issues:\n' + errors.join('\n'), 'error');
    else showToast('Syntax OK — no block errors detected.', 'success');
}

function sanitizeForAI(text) {
    let s = text.replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '[REDACTED_IP]');
    s = s.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
    s = s.replace(/(password|pwd|secret)\s*[:=]\s*["'].*?["']/gi, '$1="[REDACTED]"');
    return s.substring(0, 10000);
}

async function runGeminiAudit(container) {
    if (isAiProcessing || !container) return;
    if (!SA_SETTINGS.apiKey) { container.innerHTML = `<div style="padding:40px;text-align:center"><p style="margin-bottom:12px;color:var(--text-muted)">API Key required.</p><button onclick="openSettings()" class="header-btn">⚙ Settings</button></div>`; return; }
    isAiProcessing = true;
    let btnAi = document.getElementById('btn_ai'); if (btnAi) btnAi.disabled = true;
    let codeSnippet = sanitizeForAI(currentCodeText);
    container.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:12px;color:#a78bfa"><i class="fa-solid fa-brain fa-2x fa-fade"></i><span style="font-size:13px">Analyzing securely…</span></div>`;
    let controller = new AbortController(); currentAIController = controller;
    let timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
        let res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${SA_SETTINGS.apiKey}`, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ contents:[{ parts:[{ text:`Analyze this VBA module '${currentModule}'. Provide HTML: <h3 style="color:#6366f1">Summary</h3><p>...</p><h3 style="color:#f43f5e">Risks</h3><ul><li>...</li></ul><h3 style="color:#10b981">Recommendations</h3><ul><li>...</li></ul>. Code:\n${codeSnippet}` }] }] }),
            signal: controller.signal
        });
        clearTimeout(timeoutId); let data = await res.json();
        if (data.error) throw new Error(data.error.message);
        let html = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';
        html = html.replace(/```html|```/g, '');
        container.innerHTML = `<div style="padding:24px;max-width:760px;margin:0 auto;font-size:13px;line-height:1.7">${html}</div>`;
    } catch(e) {
        clearTimeout(timeoutId);
        let errMsg = e.name === 'AbortError' ? 'Timeout (30s) reached.' : e.message;
        container.innerHTML = `<div style="padding:40px;text-align:center;color:#fb7185"><i class="fa-solid fa-triangle-exclamation" style="font-size:20px;margin-bottom:8px;display:block"></i>AI failed: ${escapeHTML(errMsg)}</div>`;
    } finally { currentAIController = null; isAiProcessing = false; if (btnAi) btnAi.disabled = false; }
}