﻿﻿﻿﻿﻿﻿﻿function stripComments(line) {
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

self.onmessage = function(e) {
    const allData = e.data.allData;
    let grouped = {}, riskData = [], perfData = [], moduleMetrics = {};
    let allSubsList = [], allFuncsList = [];
    let totalLines = 0, totalComments = 0, totalPublic = 0, totalOptExplicit = 0, moduleCount = 0;
    let longestFunctionLength = 0, longestFunctionInfo = null;

    // Consolidated Analysis Rules Engine
    const analysisRules = [
        // --- Security (run on raw text to catch secrets in comments) ---
        { textType: 'raw', regex: /(password|pwd|api_key|secret|token)\s*=\s*["'][^"']+["']/i, type: 'risk', fix: 'CRITICAL: Hardcoded secret/password detected!' },
        
        // --- Footprint & Risky Operations (run on clean code) ---
        { textType: 'clean', regex: /\b(Shell|Kill)\b/i, type: 'risk', fix: 'Direct system command execution. Sanitize all inputs.' },
        { textType: 'clean', regex: /\b(XMLHTTP|WinHttp\.WinHttpRequest|ADODB\.\w+)\b/i, type: 'risk', fix: 'External network/database access. Verify security implications.' },
        { textType: 'clean', regex: /\bScripting\.FileSystemObject\b/i, type: 'risk', fix: 'Direct file system access. Ensure paths are not user-controlled.' },
        { textType: 'clean', regex: /\bDeclare\s+(PtrSafe\s+)?(Function|Sub)\b/i, type: 'risk', fix: 'WinAPI declaration detected. Ensure it is used securely.' },
        
        // --- Code Quality & Anti-Patterns (run on clean code) ---
        { textType: 'clean', regex: /\bOn Error Resume Next\b/i, type: 'risk', fix: 'On Error Resume Next hides critical failures. Use proper error handling.' },
        { textType: 'clean', regex: /\bGoTo\s+\w+/i, type: 'risk', fix: 'Use of "GoTo" can lead to spaghetti code. Consider refactoring.' },
        { textType: 'clean', regex: /\b(Select|Activate|ActiveCell|ActiveSheet|Selection)\b/i, type: 'perf', fix: 'Avoid .Select/.Activate. Reference objects directly.' }
    ];
    allData.forEach(x => { if (!grouped[x.module]) grouped[x.module] = []; grouped[x.module].push(x); });

    for (let mod in grouped) {
        let lines = grouped[mod];
        let modLines = lines.length, modRisks = 0, modPerf = 0, modPublic = 0, hasOptExplicit = false;
        let funcContext = { currentFuncLen: 0, currentFuncName: '', currentFuncStartLine: 0 };
        totalLines += modLines; moduleCount++;

        lines.forEach((line, idx) => {
            const text = typeof line.text === 'string' ? line.text : (line.text != null ? JSON.stringify(line.text) : '');
            const clean = stripComments(text);

            // 1. Analyze for routines (Subs/Functions) and track length
            trackRoutines(text, mod, idx, funcContext, allSubsList, allFuncsList);

            // 2. Check for end of function to update the longest function
            if (funcContext.isEndOfFunction) {
                if (funcContext.currentFuncLen > longestFunctionLength) {
                    longestFunctionLength = funcContext.currentFuncLen;
                    longestFunctionInfo = { module: mod, name: funcContext.currentFuncName, line: funcContext.currentFuncStartLine, length: funcContext.currentFuncLen };
                }
                funcContext.currentFuncName = ''; // Reset for next function
            }

            // 3. General metrics
            if (text.includes("'")) totalComments++;
            if (clean.match(/\bpublic\s+(sub|function)\b/i)) modPublic++;
            if (clean.includes('option explicit')) hasOptExplicit = true;

            // 4. Consolidated Analysis using the Rules Engine
            for (const rule of analysisRules) {
                const targetText = rule.textType === 'raw' ? text : clean;
                if (rule.regex.test(targetText)) {
                    if (rule.type === 'risk') {
                        riskData.push({ module: mod, line: idx + 1, text: text.trim(), fix: rule.fix });
                        modRisks++;
                    } else if (rule.type === 'perf') {
                        perfData.push({ module: mod, line: idx + 1, text: text.trim(), fix: rule.fix });
                        modPerf++;
                    }
                }
            }
        });
        if (hasOptExplicit) totalOptExplicit++;
        totalPublic += modPublic;
        moduleMetrics[mod] = { lines: modLines, risks: modRisks, perf: modPerf, public: modPublic, optExplicit: hasOptExplicit };
    }

    let callGraphData = [];
    let routinesMap = new Map();
    for (let mod in grouped) {
        grouped[mod].forEach((line, idx) => {
            let m = line.text.match(/\b(?:Sub|Function)\s+([a-zA-Z0-9_]+)/i);
            if (m) routinesMap.set(m[1].toLowerCase(), { module: mod, name: m[1], line: idx+1 });
        });
    }
    const vbaReserved = new Set(['if','then','else','elseif','end','for','to','step','next','do','loop','while','until','select','case','dim','as','string','integer','long','boolean','variant','object','double','single','currency','date','byte','call','msgbox','inputbox','len','mid','left','right','replace','instr','chr','asc','cdbl','cint','clng','cstr','cdate','cbool','true','false','not','and','or','xor','eqv','imp','mod','is','like','type','typeof','let','set','get','new','nothing','null','empty','error','resume','goto','on','public','private','friend','global','const','static','sub','function','property','event','with','withevents','implements','raiseevent','array','ubound','lbound','erase','redim','preserve','option','explicit','compare','base','open','close','print','write','input','line','eof','loc','lof','seek','freefile','dir','getattr','setattr','filecopy','kill','name','rmdir','mkdir','chdir','chdrive','curdir','appactivate','shell','sendkeys','beep','app','me','thisworkbook','activeworkbook','activewindow','activesheet','activecell','selection']);
    for (let mod in grouped) {
        let lines = grouped[mod], currentRoutine = null, currentRoutineStart = 0, routineLines = [];
        for (let idx = 0; idx < lines.length; idx++) {
            let text = lines[idx].text;
            let startMatch = text.match(/\b(?:Sub|Function)\s+([a-zA-Z0-9_]+)/i);
            if (startMatch) { if (currentRoutine && routineLines.length) analyze(currentRoutineStart, routineLines, mod); currentRoutine = startMatch[1]; currentRoutineStart = idx+1; routineLines = []; }
            else if (currentRoutine && (text.includes('End Sub') || text.includes('End Function'))) { analyze(currentRoutineStart, routineLines, mod); currentRoutine = null; routineLines = []; }
            else if (currentRoutine) routineLines.push(text);
        }
        if (currentRoutine && routineLines.length) analyze(currentRoutineStart, routineLines, mod);
    }
    function analyze(startLine, lines, moduleName) {
        // 🟢 FIX: Prevent hangs on extremely long routines.
        // If a routine has more than 5000 lines, skip call graph analysis for it.
        if (lines.length > 5000) {
            console.warn(`Skipping call graph for a very long routine in '${moduleName}' (${lines.length} lines) to prevent freezing.`);
            return;
        }

        let fullCode = lines.join(' '), callPattern = /\b(Call\s+)?([A-Za-z][A-Za-z0-9_]*)\s*[\(\s]/g, match;
        while ((match = callPattern.exec(fullCode)) !== null) {
            let calledName = match[2].toLowerCase();
            if (vbaReserved.has(calledName)) continue;
            let info = routinesMap.get(calledName);
            if (info) callGraphData.push({ fromModule: moduleName, fromLine: startLine, toModule: info.module, toRoutine: info.name, toLine: info.line });
        }
    }

    // --- Helper functions for modular analysis ---

    function trackRoutines(text, mod, idx, context, subsList, funcsList) {
        const subMatch = text.match(/\bSub\s+([a-zA-Z0-9_]+)/i);
        const funcMatch = text.match(/\bFunction\s+([a-zA-Z0-9_]+)/i);
        context.isEndOfFunction = false;

        if (subMatch || funcMatch) {
            const name = subMatch ? subMatch[1] : funcMatch[1];
            if (subMatch) subsList.push({ module: mod, line: idx + 1, name, fullText: text });
            if (funcMatch) funcsList.push({ module: mod, line: idx + 1, name, fullText: text });
            context.currentFuncLen = 0;
            context.currentFuncName = name;
            context.currentFuncStartLine = idx + 1;
        } else if ((text.includes('End Sub') || text.includes('End Function')) && context.currentFuncName) {
            context.isEndOfFunction = true;
        } else if (context.currentFuncName) {
            context.currentFuncLen++;
        }
    }

    self.postMessage({ grouped, riskData, perfData, moduleMetrics, allSubsList, allFuncsList, longestFunctionInfo, callGraphData, totalLines, moduleCount, totalComments, totalOptExplicit, totalPublic });
};
