﻿function showCallGraph() {
    if (!callGraphData.length) { showToast('No dependencies found.', 'info'); return; }
    let modal = document.getElementById('callGraphModal');
    let content = document.getElementById('callGraphContent');
    let groupedCalls = new Map();
    callGraphData.forEach(c => { if (!groupedCalls.has(c.fromModule)) groupedCalls.set(c.fromModule, []); groupedCalls.get(c.fromModule).push(c); });
    let frag = document.createDocumentFragment();
    for (let [fromMod, calls] of groupedCalls) {
        let div = document.createElement('div'); div.className = 'mb-4';
        div.innerHTML = `<strong style="color:var(--accent)">📁 ${escapeHTML(fromMod)}</strong> calls:`;
        let ul = document.createElement('ul'); ul.className = 'ml-6 mb-5 space-y-1';
        calls.forEach(c => {
            let li = document.createElement('li'); li.className = 'graph-item flex items-center justify-between';
            li.onclick = () => jumpToCall(c.fromModule, c.fromLine, c.toModule, c.toLine, c.toRoutine);
            li.innerHTML = `<span><i class="fa-solid fa-arrow-right text-emerald-400 mr-2"></i><span class="text-yellow-400">${escapeHTML(c.toRoutine)}</span> <span style="font-size:11px;color:var(--text-muted)">(in ${escapeHTML(c.toModule)})</span></span><button style="font-size:10px;background:rgba(99,102,241,0.2);color:var(--accent);padding:3px 10px;border-radius:6px;border:1px solid var(--border-accent)" class="hover:bg-[var(--accent)] hover:text-white transition-colors">Jump</button>`;
            ul.appendChild(li);
        });
        div.appendChild(ul); frag.appendChild(div);
    }
    content.innerHTML = ''; content.appendChild(frag);
    modal.style.display = 'flex'; modal.classList.remove('hidden');
}

function jumpToCall(fromModule, fromLine, toModule, toLine, toRoutine) {
    closeCallGraph(); openCodeTab(fromModule);
    setTimeout(() => { let row = document.getElementById(`line-${fromLine}`); if (row) { row.scrollIntoView({ behavior:'smooth', block:'center' }); row.classList.add('highlight-flash'); setTimeout(() => row.classList.remove('highlight-flash'), 2000); showToast(`Call to ${toRoutine} at line ${fromLine}`, 'success'); } else showToast(`Could not find line ${fromLine}`, 'error'); }, 200);
}

function closeCallGraph() { let m = document.getElementById('callGraphModal'); m.style.display = 'none'; m.classList.add('hidden'); }

function showLongestFunction() { let info = window._longestFunctionInfo; if (!info) { showToast('No function found', 'error'); return; } jumpToLine(info.module, info.line); showToast(`Longest: ${info.name} (${info.length} lines)`, 'info'); }

function showMissingOptionExplicit() {
    let missing = Object.keys(moduleMetrics).filter(m => !moduleMetrics[m].optExplicit);
    if (!missing.length) { showToast('All modules have Option Explicit!', 'success'); return; }
    let modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:3000;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(6px)';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };
    let container = document.createElement('div');
    container.style.cssText = 'background:var(--bg-card);border:1px solid var(--border-accent);border-radius:20px;padding:24px;width:90%;max-width:420px;max-height:70vh;overflow:auto;box-shadow:0 40px 80px rgba(0,0,0,0.6)';
    container.innerHTML = `<h3 style="font-size:14px;font-weight:700;color:var(--accent);margin-bottom:14px">Missing Option Explicit (${missing.length})</h3>`;
    let ul = document.createElement('ul'); ul.style.cssText = 'list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px';
    missing.forEach(mod => { let li = document.createElement('li'); li.style.cssText = 'cursor:pointer;color:var(--text-main);padding:8px 12px;border-radius:8px;border:1px solid var(--border-color);font-size:12.5px;transition:all 0.15s'; li.innerText = mod; li.onmouseover = () => li.style.borderColor = 'var(--accent)'; li.onmouseout = () => li.style.borderColor = 'var(--border-color)'; li.onclick = () => { openCodeTab(mod); modal.remove(); }; ul.appendChild(li); });
    let btn = document.createElement('button'); btn.className = 'header-btn'; btn.style.cssText = 'margin-top:14px;float:right'; btn.innerText = 'Close'; btn.onclick = () => modal.remove();
    container.appendChild(ul); container.appendChild(btn); modal.appendChild(container); document.body.appendChild(modal);
}

function openSettings() { let m = document.getElementById('settingsModal'); m.style.display = 'flex'; m.classList.remove('hidden'); let ki = document.getElementById('apiKeyInput'); if (ki) ki.value = SA_SETTINGS.apiKey || ''; }

function closeSettings() { let m = document.getElementById('settingsModal'); m.style.display = 'none'; m.classList.add('hidden'); }

// تعديل أمني: حفظ المفتاح في sessionStorage بدلاً من localStorage
function saveSettings() { 
    let ki = document.getElementById('apiKeyInput'); 
    if (!ki) return; 
    let rawKey = ki.value.trim(); 
    SA_SETTINGS.apiKey = rawKey; 
    if (rawKey) {
        sessionStorage.setItem('sa_enterprise_settings_secure', encodeKey(rawKey)); 
    } else {
        sessionStorage.removeItem('sa_enterprise_settings_secure'); 
    }
    closeSettings(); 
    showToast('Configuration saved securely for this session', 'success'); 
}

function openSnippetAnalyzer() {
    let modal = document.getElementById('snippetAnalyzerModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
        const textarea = document.getElementById('snippetInput');
        const analyzeBtn = document.getElementById('analyzeSnippetBtn');
        if (textarea && analyzeBtn) {
            textarea.oninput = () => {
                analyzeBtn.disabled = textarea.value.trim().length === 0;
            };
        }
    }
}

function closeSnippetAnalyzer() {
    let modal = document.getElementById('snippetAnalyzerModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}