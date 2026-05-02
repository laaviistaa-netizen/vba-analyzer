﻿document.addEventListener('DOMContentLoaded', async () => {
    // السطر اللي كان ناقص عشان زرار الرفع يشتغل
    document.getElementById('fileInput').addEventListener('change', e => { 
        if (e.target.files.length) handleFileUpload(e.target.files); 
    }); // <-- هذا القوس كان مفقودًا أو في غير مكانه

    window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragover'); });
    window.addEventListener('dragleave', e => { if (e.target === document.getElementById('drop-zone')) document.body.classList.remove('dragover'); });
    window.addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('dragover'); if (e.dataTransfer.files.length) handleFileUpload(e.dataTransfer.files); });
    
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && document.body.classList.contains('zen-mode')) exitZenMode();
        if (e.ctrlKey && e.key === 'f') {
            let vc = document.getElementById('view-code');
            if (vc && !vc.classList.contains('hidden')) { e.preventDefault(); let si = document.getElementById('searchInput'); if (si) { si.parentElement.classList.remove('hidden'); si.focus(); } }
        }
    });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.body.classList.remove('zen-mode'); });
    document.getElementById('code-output').addEventListener('click', e => {
        let btn = e.target.closest('.copy-line-btn');
        if (btn) {
            try { navigator.clipboard.writeText(decodeURIComponent(btn.getAttribute('data-text') || '')); } catch(e) {}
            let icon = btn.querySelector('i');
            if (icon) { icon.className = 'fa-solid fa-check'; setTimeout(() => icon.className = 'fa-regular fa-copy', 2000); }
        }
    });
    document.getElementById('sidebar-content').addEventListener('click', e => {
        let item = e.target.closest('.tree-item');
        if (item) { let mod = item.getAttribute('data-module'); if (mod) { openCodeTab(mod); e.stopPropagation(); } }
    });
    setInterval(updateClock, 1000); updateClock();
    await restoreSession();
    // If no session was restored and no data, hide overlay and show welcome screen
    if (!allData || allData.length === 0) {
        let overlay = document.getElementById('loading-overlay');
        if (overlay) overlay.style.display = 'none';
    }
});