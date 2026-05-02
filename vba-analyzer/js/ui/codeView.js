﻿﻿﻿﻿﻿function renderCodeTable(data, applyFix) {
    let cOut = document.getElementById('code-output'); if (!cOut) return;
    cOut.innerHTML = '';
    if (!data || !data.length) { cOut.innerHTML = '<div style="padding:40px;text-align:center;color:var(--text-muted)">No code to display.</div>'; return; }
    
    let table = document.createElement('table'); table.className = 'code-table';
    let tbody = document.createElement('tbody'); table.appendChild(tbody); cOut.appendChild(table);
    
    let rawLines = [], fixedLines = [], chunkIndex = 0;
    const CHUNK_SIZE = 500;
    
    function renderChunk() {
        let frag = document.createDocumentFragment();
        let end = Math.min(chunkIndex + CHUNK_SIZE, data.length);
        
        for (let i = chunkIndex; i < end; i++) {
            let text = data[i].text, isFixed = false;
            
            if (applyFix) {
                let originalText = text;
                
                // 1. Explicit Referencing (ActiveSheet -> ThisWorkbook.ActiveSheet)
                if (/\bActiveSheet\b/i.test(text) && !/ThisWorkbook\.ActiveSheet/i.test(text)) { 
                    text = text.replace(/\bActiveSheet\b/gi, 'ThisWorkbook.ActiveSheet'); 
                }
                
                // 2. Performance Warnings (.Select & .Activate)
                if (/\.(Select|Activate)\b/i.test(text) && !/SA-FIX/i.test(text)) { 
                    text += " ' SA-FIX: Avoid .Select/.Activate for performance"; 
                }

                // NEW: Performance - Missing Application.ScreenUpdating = False (simple detection)
                // This is a heuristic, a more robust solution would check module scope.
                if (/\bSub\s+\w+\s*\(/i.test(text) && !/Application\.ScreenUpdating\s*=\s*False/i.test(data[i+1]?.text || '')) {
                    // This is a very basic heuristic. A proper fix would require inserting a line.
                    // For now, just a warning.
                    // To actually insert, you'd need to modify the `data` array itself before rendering.
                    // text += " ' SA-FIX: Consider Application.ScreenUpdating = False for performance";
                    // isFixed = true; // If you decide to insert the line
                }
                
                // 3. Overflow Prevention (Integer -> Long)
                if (/\bAs\s+Integer\b/i.test(text) && !/SA-FIX/i.test(text)) { 
                    text = text.replace(/\bAs\s+Integer\b/gi, 'As Long'); 
                    text += " ' SA-FIX: Use Long instead of Integer"; 
                }
                
                // 4. Production Clean-up (Comment out Debug.Print)
                if (/\bDebug\.Print\b/i.test(text) && !/^'/.test(text.trim()) && !/SA-FIX/i.test(text)) { 
                    text = text.replace(/\bDebug\.Print\b/gi, "' Debug.Print"); 
                    text += " ' SA-FIX: Commented out for production"; 
                }
                
                // 5. Dangerous Error Masking Warning
                if (/\bOn\s+Error\s+Resume\s+Next\b/i.test(text) && !/SA-FIX/i.test(text)) { 
                    text += " ' SA-FIX: WARNING! This masks critical errors"; 
                }

                if (text !== originalText) {
                    isFixed = true;
                }
            }
            
            rawLines.push(data[i].text); fixedLines.push(text);
            
            let safe = escapeHTML(text)
                .replace(/(".*?")/g, "<span class='str'>$1</span>")
                .replace(/('.*)/g, "<span class='cmt'>$1</span>")
                .replace(/\b(Sub|Function|End|If|Then|Else|Dim|As|For|Next|Set|Object|String|Integer|Long|Boolean|Public|Private|On Error|Resume|GoTo|Variant)\b/g, "<span class='kw'>$1</span>");
            
            if (isFixed) safe = `<span class="fixed-line">${safe}</span>`;
            
            let encodedText = ''; try { encodedText = encodeURIComponent(text); } catch(e) {}
            
            let tr = document.createElement('tr'); tr.id = `line-${i+1}`;
            tr.innerHTML = `<td class="line-num">${i+1}</td><td class="line-code">${safe||' '} <button class="copy-line-btn" data-text="${encodedText}" title="Copy"><i class="fa-regular fa-copy"></i></button></td>`;
            frag.appendChild(tr);
        }
        
        tbody.appendChild(frag); chunkIndex = end;
        if (chunkIndex < data.length) requestAnimationFrame(renderChunk);
        else { currentCodeText = rawLines.join('\n'); currentFixedCodeText = fixedLines.join('\n'); }
    }
    requestAnimationFrame(renderChunk);
}

function switchViewMode(mode) {
    if (currentAIController) { currentAIController.abort(); currentAIController = null; }
    currentViewMode = mode;
    ['raw','fixed','ai'].forEach(m => { document.getElementById('btn_'+m)?.classList.remove('active'); document.getElementById('badge-'+m)?.classList.add('hidden'); });
    document.getElementById('btn_'+mode)?.classList.add('active');
    document.getElementById('badge-'+mode)?.classList.remove('hidden');
    document.getElementById('btn_apply')?.classList.toggle('hidden', mode !== 'fixed');
    document.getElementById('btn_edit')?.classList.toggle('hidden', mode === 'ai');
    if (mode === 'ai') runGeminiAudit(document.getElementById('code-output'));
    else renderCodeTable(currentViewData, mode === 'fixed');
}

function toggleEditor() {
    if (!currentModule) return;
    let ed = document.getElementById('liveEditor'), out = document.getElementById('code-output'), lbl = document.getElementById('lbl_edit'), btn = document.getElementById('btn_edit');
    if (!ed || !out || !lbl || !btn) return;
    if (!isEditMode) {
        ed.value = currentCodeText; out.classList.add('hidden'); ed.classList.remove('hidden'); ed.style.display = 'block';
        lbl.innerText = document.getElementById('langSwitcher').value === 'ar' ? 'حفظ التعديلات' : 'Save Changes';
        isEditMode = true; btn.style.color = '#10b981';
    } else {
        let newData = ed.value.split('\n').map(t => ({ module: currentModule, text: t }));
        grouped[currentModule] = newData; currentViewData = newData;
        allData = allData.filter(d => d.module !== currentModule).concat(newData);
        out.classList.remove('hidden'); ed.classList.add('hidden'); ed.style.display = 'none';
        lbl.innerText = translations[document.getElementById('langSwitcher').value]?.edit || 'Edit Manually';
        isEditMode = false; btn.style.color = '';
        processDataAndMetrics(false); switchViewMode('raw'); showToast('Changes saved!', 'success'); saveToSession();
    }
}

function applyFixes() {
    if (!currentModule) return;
    grouped[currentModule] = currentFixedCodeText.split('\n').map(t => ({ module: currentModule, text: t }));
    allData = allData.filter(d => d.module !== currentModule).concat(grouped[currentModule]);
    processDataAndMetrics(false); saveToSession(); showToast('Auto-fixes applied!', 'success');
}

function restoreOriginal() {
    if (!currentModule) { showToast('No module selected', 'error'); return; }
    if (!originalGrouped[currentModule]) { showToast('Original version not found.', 'error'); return; }
    if (confirm(`Revert '${currentModule}' to original?`)) {
        grouped[currentModule] = JSON.parse(JSON.stringify(originalGrouped[currentModule]));
        allData = allData.filter(d => d.module !== currentModule).concat(grouped[currentModule]);
        processDataAndMetrics(false);
        if (isEditMode) { let ed = document.getElementById('liveEditor'); if (ed) ed.value = grouped[currentModule].map(x => x.text).join('\n'); }
        else switchViewMode('raw');
        showToast('Module restored', 'success'); saveToSession();
    }
}

function restoreFullProject() {
    if (!Object.keys(originalGrouped).length) { showToast('No original version found. Load a file first.', 'error'); return; }
    if (confirm('Restore ALL modules to original state? All changes will be lost.')) {
        grouped = JSON.parse(JSON.stringify(originalGrouped));
        let newAllData = [];
        for (let mod in grouped) grouped[mod].forEach(line => newAllData.push({ module: mod, text: line.text }));
        allData = newAllData; currentModule = ''; closeAllTabs();
        processDataAndMetrics(false); showToast('Full project restored.', 'success');
    }
}

// 🟢 الحل الجذري لتصدير الـ PDF - استبدال الـ Table بـ Flexbox
function buildModuleHTML(moduleName, linesArray) {
    let rows = linesArray.map((text, i) => {
        let safe = escapeHTML(text).replace(/(".*?")/g, "<span style='color:#db2777'>$1</span>").replace(/('.*)/g, "<span style='color:#059669;font-style:italic'>$1</span>").replace(/\b(Sub|Function|End|If|Then|Else|Dim|As|For|Next|Set|Object|String|Integer|Long|Boolean|Public|Private|On Error|Resume|GoTo|Variant)\b/g, "<span style='color:#7c3aed;font-weight:bold'>$1</span>");
        
        // 🟢 استخدام Flexbox يمنع انهيار الأعمدة أو اختفائها في المتصفحات التي تفرض قيود RTL
        return `<div style="page-break-inside:avoid; display:flex; flex-direction:row; align-items:flex-start; width:100%; border-bottom:1px solid #f3f4f6; padding:2px 0;">
            <div style="width:45px; min-width:45px; flex-shrink:0; color:#9ca3af; text-align:left; padding-right:10px; border-right:1px solid #e5e7eb; font-size:10px; font-family:'Courier New', Courier, 'Cairo', monospace; box-sizing:border-box; direction:ltr;">${i+1}</div>
            <div style="padding-left:15px; flex-grow:1; white-space:pre-wrap; word-break:break-all; color:#111827; font-size:10px; font-family:'Courier New', Courier, 'Cairo', monospace; box-sizing:border-box; direction:ltr; text-align:left;">${safe||' '}</div>
        </div>`;
    }).join('');
    
    return `<div style="direction:ltr !important; text-align:left !important;">
        <h3 style="color:#6366f1; background:#f5f3ff; padding:8px 12px; border-radius:6px; font-size:13px; margin-top:20px; font-family:'DM Sans', 'Cairo', sans-serif; page-break-after:avoid;">Module: ${escapeHTML(moduleName)}</h3>
        <div style="width:100%; padding-top:10px; display:flex; flex-direction:column;">${rows}</div>
    </div>`;
}

function buildPDFContainer(titleText, bodyContent) {
    let wrapper = document.createElement('div');
    wrapper.setAttribute('dir', 'ltr'); 
    // 🟢 ضبط عرض ثابت 800 بكسل مناسب لمقاس A4
    wrapper.style.cssText = 'background:#ffffff; color:#000000; padding:40px; width:800px; font-family:"Courier New", Courier, "Cairo", monospace; box-sizing:border-box; direction:ltr !important; text-align:left !important; margin:0 auto; position:relative;';
    wrapper.innerHTML = `<div style="text-align:center; padding-bottom:18px; border-bottom:2px solid #e5e7eb; margin-bottom:20px; font-family:'DM Sans', 'Cairo', sans-serif; direction:ltr;">
        <h1 style="color:#6366f1; font-size:22px; margin:0 0 6px">SA Enterprise — Audit Report</h1>
        <h2 style="color:#374151; font-size:16px; margin:0 0 6px">${escapeHTML(titleText)}</h2>
        <p style="color:#6b7280; font-size:11px; margin:0">${new Date().toLocaleString()}</p>
    </div>${bodyContent}`;
    return wrapper;
}

function triggerPDFDownload(containerEl, filename, isLarge) {
    let overlay = document.getElementById('loading-overlay');
    let progressEl = document.getElementById('loading-progress');
    overlay.style.display = 'flex';
    if (progressEl) progressEl.innerText = 'Generating PDF… please wait';
    
    let stage = document.getElementById('pdf-render-stage');
    stage.innerHTML = '';
    
    // 🟢 تثبيت المسرح في أقصى اليسار لمنع تأثر html2canvas بالـ Scroll
    stage.style.cssText = 'position:absolute; top:0; left:0; width:800px; background:#fff; z-index:-9999; direction:ltr !important; text-align:left !important;';
    stage.appendChild(containerEl);

    const opt = { 
        margin: [10, 10, 10, 10], 
        filename: filename, 
        image: { type: 'jpeg', quality: 0.98 }, 
        html2canvas: { 
            scale: isLarge ? 1 : 1.5, 
            useCORS: true, 
            logging: false, 
            backgroundColor: '#ffffff', 
            windowWidth: 800,
            x: 0,
            y: 0,
            scrollX: 0,
            scrollY: 0
        }, 
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, 
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] } 
    };
    
    // إعطاء المتصفح لحظة لرسم المحتوى الجديد
    setTimeout(() => {
        html2pdf().set(opt).from(containerEl).save().then(() => { 
            showToast('PDF downloaded successfully!', 'success'); 
        }).catch(err => { 
            showToast('PDF generation failed. Try a smaller export.', 'error'); 
            console.error(err); 
        }).finally(() => { 
            stage.innerHTML = ''; 
            stage.style.cssText = 'position:fixed; top:0; left:0; width:800px; min-height:100px; z-index:-9999; visibility:hidden; pointer-events:none;';
            overlay.style.display = 'none'; 
            if (progressEl) progressEl.innerText = 'Analyzing modules and building call graphs…'; 
        });
    }, 100);
}

function exportPDF() {
    if (!currentModule) { showToast('Select a module first.', 'error'); return; }
    let lines = currentViewMode === 'fixed' ? currentFixedCodeText.split('\n') : currentCodeText.split('\n');
    let bodyContent = buildModuleHTML(currentModule, lines);
    let container = buildPDFContainer(`${currentModule} — Source Code`, bodyContent);
    triggerPDFDownload(container, `${currentModule}_Code.pdf`, false);
}

// NEW FUNCTION: Export Executive Report PDF
function exportExecutiveReportPDF() {
    if (!Object.keys(grouped).length) { showToast('No data to export', 'error'); return; }

    let bodyContent = '';
    const lang = document.getElementById('langSwitcher').value;
    const t = translations[lang] || translations.en;

    // 1. Executive Summary
    const dashScore = document.getElementById('dash-score')?.innerText || '—';
    const dashRisks = document.getElementById('dash-risks')?.innerText || '0';
    const dashPerf = document.getElementById('dash-perf')?.innerText || '0';
    const dashLines = document.getElementById('dash-lines')?.innerText || '0';
    const dashComments = document.getElementById('dash-comments')?.innerText || '0%';
    const dashOptExplicit = document.getElementById('dash-opt-explicit')?.innerText || '0%';

    bodyContent += `<div style="margin-bottom:30px; font-family:'DM Sans', 'Cairo', sans-serif; direction:ltr; text-align:left;">
        <h3 style="color:#6366f1; font-size:16px; margin-bottom:10px;">${t.executiveSummary || 'Executive Summary'}</h3>
        <p style="font-size:12px; line-height:1.6; color:#374151;">
            ${t.reportSummaryIntro || 'This report provides a comprehensive analysis of the VBA codebase, highlighting key metrics, potential risks, and performance issues.'}
            ${t.reportSummaryScore || 'The overall health score is'} <span style="font-weight:bold; color:#facc15;">${dashScore}</span>, 
            ${t.reportSummaryRisks || 'with'} <span style="font-weight:bold; color:#ef4444;">${dashRisks}</span> ${t.reportSummaryRisksIdentified || 'identified risks'} 
            ${t.reportSummaryAnd || 'and'} <span style="font-weight:bold; color:#f59e0b;">${dashPerf}</span> ${t.reportSummaryPerfIssues || 'performance issues'}.
            ${t.reportSummaryLines || 'Total lines of code:'} ${dashLines}. ${t.reportSummaryComments || 'Comments ratio:'} ${dashComments}. ${t.reportSummaryOptionExplicit || 'Option Explicit coverage:'} ${dashOptExplicit}.
        </p>
    </div>`;

    // 2. Charts (Complexity and Risk Distribution)
    if (complexityChart) {
        bodyContent += `<div style="margin-bottom:20px; page-break-inside:avoid; direction:ltr; text-align:left;">
            <h3 style="color:#6366f1; font-size:14px; margin-bottom:10px;">${t.complexityChart || 'Complexity Chart'}</h3>
            <img src="${complexityChart.toBase64Image()}" style="width:100%; max-width:500px; height:auto; display:block; margin:0 auto;">
        </div>`;
    }
    if (riskPieChart) {
        bodyContent += `<div style="margin-bottom:20px; page-break-inside:avoid; direction:ltr; text-align:left;">
            <h3 style="color:#6366f1; font-size:14px; margin-bottom:10px;">${t.riskDist || 'Risk Distribution'}</h3>
            <img src="${riskPieChart.toBase64Image()}" style="width:100%; max-width:400px; height:auto; display:block; margin:0 auto;">
        </div>`;
    }

    // 3. Critical Modules Section
    let criticalModules = Object.keys(moduleMetrics)
        .map(mod => ({
            name: mod,
            score: (moduleMetrics[mod].risks * 5) + (moduleMetrics[mod].perf * 2) // Simple scoring based on health score formula
        }))
        .filter(m => m.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5); // Top 5

    if (criticalModules.length > 0) {
        bodyContent += `<div style="margin-top:30px; page-break-inside:avoid; direction:ltr; text-align:left;">
            <h3 style="color:#6366f1; font-size:14px; margin-bottom:10px;">${t.critical || 'Critical Modules'}</h3>
            <p style="font-size:11px; color:#4b5563; margin-bottom:15px;">Modules with the highest concentration of risk and performance issues.</p>
            ${criticalModules.map(m => {
                const metrics = moduleMetrics[m.name];
                return `<div style="background:#fff1f2; border-left: 4px solid #ef4444; padding: 8px 12px; margin-bottom:8px; font-size:12px; font-family:'Courier New', Courier, monospace;"><b>${escapeHTML(m.name)}</b> - ${metrics.risks} risks, ${metrics.perf} perf. issues</div>`;
            }).join('')}
        </div>`;
    }

    // 4. Modules Summary Table
    let modulesTableHTML = `<div style="margin-top:30px; page-break-inside:avoid; direction:ltr; text-align:left;">
        <h3 style="color:#6366f1; font-size:14px; margin-bottom:10px;">${t.modOverview || 'Modules Overview'}</h3>
        <table style="width:100%; border-collapse:collapse; font-size:10px; font-family:'Courier New', Courier, monospace;">
            <thead>
                <tr style="background-color:#f3f4f6; text-align:left;">
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.module || 'Module'}</th>
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.lines || 'Lines'}</th>
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.risks || 'Risks'}</th>
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.perf || 'Perf'}</th>
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.publicFuncs || 'Public Funcs'}</th>
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.commentsRatio || 'Comments %'}</th>
                    <th style="padding:8px; border:1px solid #e5e7eb;">${t.optExplicit || 'Option Explicit'}</th>
                </tr>
            </thead>
            <tbody>`;
    Object.keys(grouped).forEach(mod => {
        const m = moduleMetrics[mod] || { lines: grouped[mod].length, risks:0, perf:0, public:0, commentsRatio:0, optExplicit:false };
        modulesTableHTML += `
                <tr>
                    <td style="padding:8px; border:1px solid #e5e7eb;">${escapeHTML(mod)}</td>
                    <td style="padding:8px; border:1px solid #e5e7eb;">${m.lines}</td>
                    <td style="padding:8px; border:1px solid #e5e7eb; color:${m.risks > 0 ? '#f43f5e' : '#374151'};">${m.risks}</td>
                    <td style="padding:8px; border:1px solid #e5e7eb; color:${m.perf > 0 ? '#f59e0b' : '#374151'};">${m.perf}</td>
                    <td style="padding:8px; border:1px solid #e5e7eb;">${m.public}</td>
                    <td style="padding:8px; border:1px solid #e5e7eb;">${m.commentsRatio}%</td>
                    <td style="padding:8px; border:1px solid #e5e7eb; color:${m.optExplicit ? '#10b981' : '#f43f5e'};">${m.optExplicit ? 'Yes' : 'No'}</td>
                </tr>`;
    });
    modulesTableHTML += `</tbody></table></div>`;
    bodyContent += modulesTableHTML;

    // 5. Smart Recommendations (re-using existing logic)
    let recDiv = document.createElement('div');
    recDiv.innerHTML = generateRecommendationsHTML(); // Assuming generateRecommendations can return HTML string
    if (recDiv.innerHTML) {
        bodyContent += `<div style="margin-top:30px; page-break-inside:avoid; direction:ltr; text-align:left;">
            <h3 style="color:#6366f1; font-size:14px; margin-bottom:10px;">${t.smartRecs || 'Smart Recommendations'}</h3>
            ${recDiv.innerHTML}
        </div>`;
    }

    let container = buildPDFContainer(t.executiveReport || 'Executive Analysis Report', bodyContent);
    triggerPDFDownload(container, 'Executive_Report.pdf', true);
}

function exportFullProjectPDF() {
    if (!Object.keys(grouped).length) { showToast('No data to export', 'error'); return; }
    let bodyContent = '';
    Object.keys(grouped).forEach(mod => { bodyContent += buildModuleHTML(mod, grouped[mod].map(x => x.text)); });
    let container = buildPDFContainer('Full Project — Source Code', bodyContent);
    triggerPDFDownload(container, 'Full_Project_Export.pdf', true);
}

function copyCode() { if (!currentModule) return; navigator.clipboard.writeText(currentViewMode === 'fixed' ? currentFixedCodeText : currentCodeText); showToast('Copied to clipboard!', 'success'); }
function saveTXT() {
    if (!allData.length) { showToast('No data to export', 'error'); return; }
    let isFullProject = !currentModule || !document.getElementById('view-dashboard').classList.contains('hidden');
    let textOut = '';
    if (isFullProject) { Object.keys(grouped).forEach(mod => { textOut += `' ==========================================\n' MODULE: ${mod}\n' ==========================================\n\n`; textOut += grouped[mod].map(x => x.text).join('\n') + '\n\n'; }); }
    else textOut = currentViewMode === 'fixed' ? currentFixedCodeText : currentCodeText;
    let blob = new Blob([textOut], { type:'text/plain' });
    let a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${isFullProject ? 'Full_Project' : currentModule}.txt`; a.click(); URL.revokeObjectURL(a.href);
}
function exportWord() {
    if (!allData.length) { showToast('No data to export', 'error'); return; }
    let isFullProject = !currentModule || !document.getElementById('view-dashboard').classList.contains('hidden');
    let html = `<html><head><meta charset='utf-8'></head><body style="font-family:monospace;color:#000;background:#fff">`;
    html += `<h1 style="color:#6366f1">SA Audit Report — ${isFullProject ? 'Full Project' : escapeHTML(currentModule)}</h1>`;
    if (isFullProject) { Object.keys(grouped).forEach(mod => { html += `<h2 style="color:#db2777;border-bottom:1px solid #ccc;padding-bottom:5px;margin-top:30px">Module: ${escapeHTML(mod)}</h2><pre style="background:#f9fafb;padding:15px;border:1px solid #e5e7eb;white-space:pre-wrap">${escapeHTML(grouped[mod].map(x=>x.text).join('\n'))}</pre>`; }); }
    else { html += `<h2 style="color:#db2777">Module: ${escapeHTML(currentModule)}</h2><pre style="background:#f9fafb;padding:15px;border:1px solid #e5e7eb;white-space:pre-wrap">${escapeHTML(currentViewMode === 'fixed' ? currentFixedCodeText : currentCodeText)}</pre>`; }
    html += '</body></html>';
    let a = document.createElement('a'); a.href = 'data:application/msword;charset=utf-8,' + encodeURIComponent(html); a.download = `${isFullProject ? 'Full_Project' : currentModule}.doc`; a.click();
}
function exportFullReport() {
    if (!allData.length) { showToast('No data to export', 'error'); return; }
    let reportData = { timestamp: new Date().toISOString(), modules: Object.keys(grouped).map(m => ({ name: m, lines: grouped[m].length, risks: moduleMetrics[m]?.risks||0, perf: moduleMetrics[m]?.perf||0 })), risks: riskData, performance: perfData };
    let blob = new Blob([JSON.stringify(reportData, null, 2)], { type:'application/json' });
    let a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'full_report.json'; a.click(); URL.revokeObjectURL(a.href);
    showToast('Full JSON report exported', 'success');
}
function exportModulesCSV() {
    if (!Object.keys(grouped).length) { showToast('No data to export', 'error'); return; }
    let csv = 'Module,Lines,Risks,Perf,Public\n';
    Object.keys(grouped).forEach(m => { let met = moduleMetrics[m] || { lines: grouped[m].length, risks:0, perf:0, public:0 }; csv += `"${m.replace(/"/g,'""')}",${met.lines},${met.risks},${met.perf},${met.public}\n`; });
    let blob = new Blob([csv], { type:'text/csv' });
    let a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modules_report.csv'; a.click(); URL.revokeObjectURL(a.href);
}