﻿﻿﻿let complexityChart, riskPieChart, healthRadar;

function updateDashboardCharts() {
    let topModules = Object.keys(grouped).slice(0, 8);
    let lineCounts = topModules.map(n => grouped[n].length);
    let riskCounts = [riskData.length, perfData.length, Math.max(0, allData.length - riskData.length - perfData.length)];

    // 1. Calculate Technical Debt (Assume 30 mins per Security Risk, 15 mins per Perf Issue)
    let totalDebtMinutes = (riskData.length * 30) + (perfData.length * 15);
    let debtHours = Math.floor(totalDebtMinutes / 60);
    let debtMins = totalDebtMinutes % 60;
    let techDebtElement = document.getElementById('dash-tech-debt');
    if(techDebtElement) techDebtElement.innerText = `${debtHours}h ${debtMins}m`;

    let isLight = document.body.getAttribute('data-theme') === 'light';
    Chart.defaults.color = isLight ? '#7070a0' : '#6b6b80';
    Chart.defaults.font.family = 'DM Sans';

    let ctx = document.getElementById('complexityChart')?.getContext('2d');
    if (ctx) {
        if (complexityChart) { complexityChart.data.labels = topModules.map(n => n.substring(0,8)+'…'); complexityChart.data.datasets[0].data = lineCounts; complexityChart.update(); }
        else complexityChart = new Chart(ctx, { type:'bar', data:{ labels: topModules.map(n => n.substring(0,8)+'…'), datasets:[{ data: lineCounts, backgroundColor: 'rgba(99,102,241,0.7)', borderRadius: 6, hoverBackgroundColor: 'rgba(167,139,250,0.9)' }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{y:{display:false,grid:{display:false}},x:{grid:{display:false}}} } });
    }
    let ctx2 = document.getElementById('riskPieChart')?.getContext('2d');
    if (ctx2) {
        if (riskPieChart) { riskPieChart.data.datasets[0].data = riskCounts; riskPieChart.update(); }
        else riskPieChart = new Chart(ctx2, { type:'doughnut', data:{ labels:['Security','Performance','Clean'], datasets:[{ data: riskCounts, backgroundColor:['#f43f5e','#f59e0b','#10b981'], borderWidth:0, cutout:'72%' }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{position:'right',labels:{font:{size:10},boxWidth:10}}} } });
    }

    // 2. Render Code Health Radar Chart
    let radarCanvas = document.getElementById('healthRadarChart');
    if (radarCanvas && typeof Chart !== 'undefined') {
        if (healthRadar) healthRadar.destroy(); // Use healthRadar global variable
        
        // Calculate dummy or real scores (0-100) based on findings
        let perfScore = Math.max(0, 100 - (perfData.length * 5));
        let secScore = Math.max(0, 100 - (riskData.length * 10));
        let docScore = document.getElementById('dash-comments') ? parseInt(document.getElementById('dash-comments').innerText) : 50;
        let relScore = document.getElementById('dash-opt-explicit') ? parseInt(document.getElementById('dash-opt-explicit').innerText) : 50;
        let compScore = 100 - Math.min(100, (allData.length * 2)); // rough complexity estimate

        healthRadar = new Chart(radarCanvas.getContext('2d'), { // Assign to healthRadar global
            type: 'radar',
            data: {
                labels: ['Security', 'Performance', 'Reliability', 'Documentation', 'Simplicity'],
                datasets: [{
                    label: 'Code Health',
                    data: [secScore, perfScore, relScore, docScore, compScore],
                    backgroundColor: 'rgba(16, 185, 129, 0.2)', // Emerald tint
                    borderColor: '#10b981',
                    pointBackgroundColor: '#10b981',
                    pointBorderColor: '#fff',
                    pointHoverBackgroundColor: '#fff',
                    pointHoverBorderColor: '#10b981'
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { r: { angleLines: { color: 'rgba(255,255,255,0.1)' }, grid: { color: 'rgba(255,255,255,0.1)' }, pointLabels: { color: '#94a3b8', font: { size: 10, family: "'Space Mono', monospace" } }, ticks: { display: false, min: 0, max: 100 } } }, plugins: { legend: { display: false } } }
        });
    }
}

function updateModulesTable() {
    let tbody = document.getElementById('modules-tbody'); if (!tbody) return;
    let frag = document.createDocumentFragment();
    Object.keys(grouped).forEach(mod => {
        let m = moduleMetrics[mod] || { lines: grouped[mod].length, risks:0, perf:0, public:0 };
        let tr = document.createElement('tr');
        tr.className = 'cursor-pointer';
        tr.onclick = () => openCodeTab(mod);
        tr.innerHTML = `<td class="font-mono text-xs" style="color:var(--accent)">${escapeHTML(mod)}</td><td>${m.lines}</td><td class="${m.risks>0?'text-rose-400 font-bold':''}">${m.risks}</td><td class="${m.perf>0?'text-yellow-400 font-bold':''}">${m.perf}</td><td>${m.public}</td><td><button class="text-[10px] px-3 py-1.5 rounded-lg transition-colors" style="background:rgba(99,102,241,0.12);color:var(--accent);border:1px solid var(--border-accent)"><i class="fa-regular fa-folder-open mr-1"></i>Open</button></td>`;
        frag.appendChild(tr);
    });
    tbody.innerHTML = '';
    if (frag.childNodes.length) tbody.appendChild(frag);
    else tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4" style="color:var(--text-muted)">No data</td></tr>';
}

// Helper function to generate recommendations HTML, reusable for PDF
function generateRecommendationsHTML() {
    let html = '';
    const t = translations[document.getElementById('langSwitcher').value] || translations.en;

    if (riskData.length > 0) html += `<div class="recommendation-item" style="border-left-color:#f43f5e"><i class="fa-solid fa-shield-halved text-rose-500 text-lg"></i><div>${t.recHighRisk || 'High risk count'} (${riskData.length}). ${t.recSecurityAudit || 'Run security audit and sanitize inputs immediately.'}</div></div>`;
    if (perfData.length > 5) html += `<div class="recommendation-item" style="border-left-color:#f59e0b"><i class="fa-solid fa-gauge-high text-yellow-500 text-lg"></i><div>${t.recPerfIssues || 'Many .Select/.Activate calls. Use direct object references for better performance.'}</div></div>`;
    let optEx = parseInt(document.getElementById('dash-opt-explicit')?.innerText || '0');
    if (optEx < 70 && allData.length > 0) html += `<div class="recommendation-item" style="border-left-color:var(--accent)"><i class="fa-solid fa-code text-cyan-500 text-lg"></i><div>${t.recOptionExplicit || 'Only'} ${optEx}% ${t.recOptionExplicit2 || 'of modules use \'Option Explicit\'. Add it to avoid implicit variable errors.'}</div></div>`;
    if (!html && allData.length > 0) html = `<div class="recommendation-item" style="border-left-color:#10b981"><i class="fa-solid fa-circle-check text-emerald-500 text-lg"></i><div class="text-emerald-400">${t.recNoCritical || 'No critical recommendations. Code quality looks solid!'}</div></div>`;
    return html;
}

function generateRecommendations() {
    let recDiv = document.getElementById('recommendations-list'); if (!recDiv) return;
    recDiv.innerHTML = generateRecommendationsHTML() || '<div style="color:var(--text-muted);font-size:13px">Upload JSON to analyze workspace.</div>';
}
