function toggleSec(id, header) {
    let el = document.getElementById(id), icon = header.querySelector('i');
    if (!el || !icon) return;
    let visible = el.style.display !== 'none' && getComputedStyle(el).display !== 'none';
    el.style.display = visible ? 'none' : 'block';
    icon.style.transform = visible ? '' : 'rotate(90deg)';
}

function buildSidebarTree() {
    let sEl = document.getElementById('excelObjects'), fEl = document.getElementById('formsList'), mEl = document.getElementById('modulesList');
    if (!sEl || !fEl || !mEl) return;
    let sFrag = document.createDocumentFragment(), fFrag = document.createDocumentFragment(), mFrag = document.createDocumentFragment();
    let s = 0, m = 0, f = 0;
    Object.keys(grouped).sort((a, b) => grouped[b].length - grouped[a].length).forEach(name => {
        let div = document.createElement('div'); div.className = 'tree-item'; div.setAttribute('data-module', name);
        div.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px">${escapeHTML(name)}</span><span class="badge">${grouped[name].length}</span>`;
        let lower = name.toLowerCase();
        if (lower.includes('sheet') || lower.includes('thisworkbook')) { sFrag.appendChild(div); s++; }
        else if (lower.startsWith('frm') || lower.includes('userform')) { fFrag.appendChild(div); f++; }
        else { mFrag.appendChild(div); m++; }
    });
    sEl.innerHTML = ''; sEl.appendChild(sFrag);
    fEl.innerHTML = ''; fEl.appendChild(fFrag);
    mEl.innerHTML = ''; mEl.appendChild(mFrag);
    document.getElementById('sCount').innerText = s;
    document.getElementById('fCount').innerText = f;
    document.getElementById('mCount').innerText = m;
}
