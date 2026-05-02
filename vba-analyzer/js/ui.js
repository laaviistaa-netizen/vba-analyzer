﻿﻿﻿﻿﻿﻿﻿/* ==========================================================================
   SA ENTERPRISE - UI INTERACTION MANAGER (js/ui.js) - SYSTEM TABS EDITION
   ========================================================================== */

function escapeHTML(str) { 
    if (!str) return ''; 
    // Use DOMPurify if available, fallback to basic escaping
    if (typeof DOMPurify !== 'undefined') {
        return DOMPurify.sanitize(str);
    }
    return str.replace(/[&<>'"]/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[m])); 
}
function showToast(msg, type = 'info') { let icon = type === 'error' ? '⚠ ' : type === 'success' ? '✓ ' : 'ℹ '; let t = document.createElement('div'); t.className = `toast ${type === 'error' ? 'toast-error' : type === 'success' ? 'toast-success' : ''}`; t.innerHTML = icon + escapeHTML(msg).replace(/\n/g,'<br>'); document.body.appendChild(t); setTimeout(() => t.remove(), 3100); }
function changeLanguage() { const lang = document.getElementById('langSwitcher').value; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; const dict = translations[lang] || translations.en; document.querySelectorAll('[data-i18n]').forEach(el => { if (dict[el.getAttribute('data-i18n')]) el.innerText = dict[el.getAttribute('data-i18n')]; }); if (complexityChart) complexityChart.update(); }
function updateClock() { let lang = document.getElementById('langSwitcher').value === 'ar' ? 'ar-EG' : 'en-US'; document.getElementById('live-clock').innerText = new Date().toLocaleDateString(lang, { weekday:'short', year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }); }
function toggleTheme() { let isDark = document.body.getAttribute('data-theme') === 'dark'; document.body.setAttribute('data-theme', isDark ? 'light' : 'dark'); document.getElementById('theme-icon').className = isDark ? 'fa-solid fa-sun text-yellow-400' : 'fa-solid fa-moon'; if (complexityChart) { Chart.defaults.color = isDark ? '#7070a0' : '#6b6b80'; complexityChart.update(); riskPieChart.update(); } }
function enterZenMode() { document.body.classList.add('zen-mode'); if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); showToast('Zen mode on. Hover edges for panels.', 'success'); }
function exitZenMode() { document.body.classList.remove('zen-mode'); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); }

function performSearch() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        let q = (document.getElementById('searchInput')?.value || '').toLowerCase();
        document.querySelectorAll('.code-table tr').forEach(row => {
            let cell = row.querySelector('.line-code');
            if (!cell) return;
            let match = q && cell.innerText.toLowerCase().includes(q);
            row.style.display = (!q || match) ? 'table-row' : 'none';
            row.classList.toggle('search-highlight', !!match);
        });
    }, 280);
}

function openCodeTab(name) {
    if (!grouped[name]) return;
    currentModule = name; currentViewData = grouped[name];
    if (!openTabs.has(name)) {
        let tabsDiv = document.getElementById('dynamic-tabs');
        let t = document.createElement('button'); t.className = 'tab-btn active';
        t.onclick = () => openCodeTab(name);
        let icon = document.createElement('i'); icon.className = 'fa-regular fa-file-code';
        let txt = document.createElement('span'); txt.className = 'mx-1'; txt.innerText = name;
        let closeI = document.createElement('i'); closeI.className = 'fa-solid fa-xmark tab-close-icon';
        closeI.setAttribute('title', 'Close tab');
        closeI.onclick = e => { e.stopPropagation(); closeTab(name); };
        t.appendChild(icon); t.appendChild(txt); t.appendChild(closeI);
        if (tabsDiv) tabsDiv.appendChild(t);
        openTabs.set(name, t);
    }
    document.querySelectorAll('#global-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    openTabs.get(name)?.classList.add('active');
    document.querySelectorAll('.tree-item').forEach(el => el.classList.toggle('active-tree', el.getAttribute('data-module') === name));
    let mt = document.getElementById('current-mod-title'); if (mt) mt.innerText = name;
    let mi = document.getElementById('mod-icon'); if (mi) mi.className = 'fa-solid fa-file-code';
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('hidden'));
    let sc = document.getElementById('search-container'); if (sc) sc.classList.remove('hidden');
    switchMainView('code'); switchViewMode('raw');
}

function closeTab(name) { 
    try { 
        const tabToRemove = openTabs.get(name);
        if (!tabToRemove) return;

        const allTabKeys = Array.from(openTabs.keys());
        const index = allTabKeys.indexOf(name);
        
        tabToRemove.remove(); 
        openTabs.delete(name); 

        if (!openTabs.size) { 
            currentModule = ''; 
            switchMainView('dashboard'); 
            document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active-tree')); 
        } else {
            // Activate the adjacent tab for a better UX
            const newIndex = Math.max(0, index - 1);
            const newKeyToActivate = Array.from(openTabs.keys())[newIndex];
            openTabs.get(newKeyToActivate)?.click();
        } 
    } catch(e) { console.error(e); } 
}

function closeAllTabs() { 
    try { 
        openTabs.forEach(tab => tab?.remove()); openTabs.clear(); 
        currentModule = ''; switchMainView('dashboard'); 
        document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active-tree')); 
        let dt = document.getElementById('dynamic-tabs'); if (dt) dt.innerHTML = ''; 
    } catch(e) { console.error(e); } 
}

function switchMainView(view) { 
    document.getElementById('view-dashboard')?.classList.toggle('hidden', view !== 'dashboard'); 
    document.getElementById('view-code')?.classList.toggle('hidden', view !== 'code'); 
    document.getElementById('search-container')?.classList.toggle('hidden', view !== 'code'); 
    if (view === 'dashboard') { 
        document.querySelectorAll('#global-tabs .tab-btn').forEach(b => b.classList.remove('active')); 
        document.querySelector('#global-tabs .tab-btn')?.classList.add('active'); 
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('hidden')); 
    } 
}

// 🟢 دالة إنشاء تابات القوائم العامة (System Tabs)
function renderOverviewDetails(type) {
    let title = '', arr = [], iconClass = '';
    if (type === 'subs') { title = 'Sub Procedures'; arr = allSubsList; iconClass = 'fa-code text-purple-400'; }
    if (type === 'funcs') { title = 'Functions Details'; arr = allFuncsList; iconClass = 'fa-code-branch text-blue-400'; }
    if (type === 'critical') { title = 'Critical Modules'; iconClass = 'fa-triangle-exclamation text-rose-400'; let cs = new Set([...riskData.map(r=>r.module),...perfData.map(p=>p.module)]); arr = Array.from(cs).map(m => ({module:m})); }
    
    // إنشاء التاب في الشريط لو مش موجود
    if (!openTabs.has(title)) {
        let tabsDiv = document.getElementById('dynamic-tabs');
        let t = document.createElement('button'); t.className = 'tab-btn active';
        t.onclick = () => renderOverviewDetails(type);
        let iElem = document.createElement('i'); iElem.className = `fa-solid ${iconClass}`;
        let txt = document.createElement('span'); txt.className = 'mx-1'; txt.innerText = title;
        let closeI = document.createElement('i'); closeI.className = 'fa-solid fa-xmark tab-close-icon';
        closeI.onclick = e => { e.stopPropagation(); closeTab(title); };
        t.appendChild(iElem); t.appendChild(txt); t.appendChild(closeI);
        if (tabsDiv) tabsDiv.appendChild(t);
        openTabs.set(title, t);
    }

    // تنشيط التاب الحالي
    document.querySelectorAll('#global-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    openTabs.get(title)?.classList.add('active');
    document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active-tree'));

    switchMainView('code'); 
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.add('hidden')); 
    ['raw','fixed','ai'].forEach(m => document.getElementById('badge-'+m)?.classList.add('hidden'));
    
    let mi = document.getElementById('mod-icon'); if (mi) mi.className = `fa-solid ${iconClass}`;
    let mt = document.getElementById('current-mod-title'); if (mt) mt.innerText = title;
    
    let html = '<div class="dynamic-content-wrapper">';
    if (!arr.length) html += '<p class="clean-workspace-msg"><i class="fa-solid fa-check-circle mr-2"></i>Clean workspace. No items.</p>';
    arr.forEach(i => {
        let modSafe = escapeHTML(i.module).replace(/'/g,"\\'");
        if (type === 'critical') { html += `<div class="critical-module-card" onclick="openCodeTab('${modSafe}')"><div><p class="critical-mod-name"><i class="fa-regular fa-file-code mr-2"></i>${escapeHTML(i.module)}</p><p class="text-[11px] text-muted-xs">Click to open and inspect risks.</p></div><i class="fa-solid fa-chevron-right icon-muted"></i></div>`; } 
        else { html += `<div class="system-tab-item-card group"><div class="flex justify-between items-center mb-2"><p class="text-muted-small">${escapeHTML(i.module)} • Line ${i.line}</p><button onclick="event.stopPropagation();jumpToLine('${modSafe}',${i.line})" class="jump-line-btn"><i class="fa-solid fa-location-arrow mr-1"></i>Go to Line</button></div><p class="font-mono text-[12.5px] text-main-color">${escapeHTML(i.fullText)}</p></div>`; }
    });
    let cOut = document.getElementById('code-output'); if (cOut) cOut.innerHTML = html + '</div>';
    
    currentModule = ''; // لمنع التعديل بالخطأ على تاب النظام
}

// 🟢 دالة إنشاء تابات فحص الأخطاء (Security / Perf)
function renderIssuesSummary(arr, title) {
    if (!arr.length) { showToast('No issues found!', 'success'); return; }

    let iconClass = title.includes('Security') ? 'fa-shield-virus text-rose-500' : 'fa-bolt text-yellow-500';

    // إنشاء التاب في الشريط لو مش موجود
    if (!openTabs.has(title)) {
        let tabsDiv = document.getElementById('dynamic-tabs');
        let t = document.createElement('button'); t.className = 'tab-btn active';
        t.onclick = () => renderIssuesSummary(arr, title);
        let iElem = document.createElement('i'); iElem.className = `fa-solid ${iconClass}`;
        let txt = document.createElement('span'); txt.className = 'mx-1'; txt.innerText = title;
        let closeI = document.createElement('i'); closeI.className = 'fa-solid fa-xmark tab-close-icon';
        closeI.onclick = e => { e.stopPropagation(); closeTab(title); };
        t.appendChild(iElem); t.appendChild(txt); t.appendChild(closeI);
        if (tabsDiv) tabsDiv.appendChild(t);
        openTabs.set(title, t);
    }

    // تنشيط التاب الحالي
    document.querySelectorAll('#global-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    openTabs.get(title)?.classList.add('active');
    document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active-tree'));

    switchMainView('code'); 
    let mt = document.getElementById('current-mod-title'); if (mt) mt.innerText = title;
    let mi = document.getElementById('mod-icon'); if (mi) mi.className = `fa-solid ${iconClass}`;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.add('hidden')); ['raw','fixed','ai'].forEach(m => document.getElementById('badge-'+m)?.classList.add('hidden'));
    
    let html = '<div class="dynamic-content-wrapper">';
    arr.forEach(i => { let modSafe = escapeHTML(i.module).replace(/'/g,"\\'"); html += `<div class="issue-summary-card"><div class="flex justify-between items-center mb-2"><p class="text-muted-small">${escapeHTML(i.module)} • Line ${i.line}</p><button onclick="jumpToLine('${modSafe}',${i.line})" class="jump-line-btn"><i class="fa-solid fa-location-arrow mr-1"></i>Go to Line</button></div><p class="font-mono text-[12.5px] text-main-color mb-2">${escapeHTML(i.text)}</p><p class="text-accent-color text-[11.5px] font-bold"><i class="fa-solid fa-wrench mr-1"></i>${escapeHTML(i.fix)}</p></div>`; });
    let cOut = document.getElementById('code-output'); if (cOut) cOut.innerHTML = html + '</div>';
    
    currentModule = ''; // لمنع التعديل بالخطأ على تاب النظام
}

function jumpToLine(modName, lineNum) {
    openCodeTab(modName);
    setTimeout(() => { let row = document.getElementById(`line-${lineNum}`); if (row) { row.scrollIntoView({ behavior:'smooth', block:'center' }); row.classList.add('highlight-flash'); setTimeout(() => row.classList.remove('highlight-flash'), 2000); } else showToast(`Line ${lineNum} not found`, 'error'); }, 200);
}

function openExcelExtractor() {
    let modal = document.getElementById('excelExtractModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
    }
}

function closeExcelExtractor() {
    let modal = document.getElementById('excelExtractModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
    }
}

function copyExtractorCode() {
    let codeText = document.getElementById('extractorCode').innerText;
    navigator.clipboard.writeText(codeText).then(() => {
        showToast('Extractor code copied to clipboard!', 'success');
    }).catch(err => {
        showToast('Failed to copy code.', 'error');
    });
}