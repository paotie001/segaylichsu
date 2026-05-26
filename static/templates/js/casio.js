// ============================================================
//  casio.js — KaTeX scientific calculator with AST + cursor
// ============================================================

// ── Node constructors ────────────────────────────────────────
const Leaf    = v        => ({ type:"leaf",    value:v });
const Frac    = (n,d)    => ({ type:"frac",    num:n, den:d });
const Sup     = (b,e)    => ({ type:"sup",     base:b, exp:e });
const Sqrt    = a        => ({ type:"sqrt",    arg:a });
const NthRoot = (i,a)    => ({ type:"nthroot", idx:i, arg:a });
const Func    = (nm,a)   => ({ type:"func",    name:nm, arg:a });
const LogBase = (b,a)    => ({ type:"logbase", base:b, arg:a });
const Abs     = a        => ({ type:"abs",     arg:a });

// ── State ────────────────────────────────────────────────────
let root      = [];
let curPath   = [];   // [{ni, child}]
let curOffset = 0;
let memory    = 0;
let lastAns   = 0;
let shiftOn   = false;
let angleMode = "DEG";
let history   = [];
let currentGroup = "main";

// ── Helpers ──────────────────────────────────────────────────
const clone = x => JSON.parse(JSON.stringify(x));

function getList(r, path) {
    let list = r;
    for (const s of path) list = list[s.ni][s.child];
    return list;
}

function withList(r, path, fn) {
    const next = clone(r);
    if (!path.length) return fn(next);
    let list = next, parent = null, pkey = "";
    for (const s of path) { parent = list[s.ni]; pkey = s.child; list = parent[s.child]; }
    parent[pkey] = fn(list);
    return next;
}

function childKeys(node) {
    const m = { frac:["num","den"], sup:["base","exp"], sqrt:["arg"],
                nthroot:["idx","arg"], func:["arg"], logbase:["base","arg"], abs:["arg"] };
    return m[node.type] || [];
}

function pathsEqual(a, b) {
    return a.length === b.length && a.every((s,i) => s.ni===b[i].ni && s.child===b[i].child);
}

// ── Insert ───────────────────────────────────────────────────
function insertChar(ch) {
    root = withList(root, curPath, list => {
        const n = [...list]; n.splice(curOffset, 0, Leaf(ch)); return n;
    });
    curOffset++;
    render();
}

function insertNode(node, enterChild) {
    root = withList(root, curPath, list => {
        const n = [...list]; n.splice(curOffset, 0, node); return n;
    });
    curPath   = [...curPath, { ni: curOffset, child: enterChild }];
    curOffset = 0;
    render();
}

function insertFrac() {
    const list = getList(root, curPath);
    const num  = clone(list.slice(0, curOffset));
    root = withList(root, curPath, list => {
        const n = [...list]; n.splice(0, curOffset, Frac(num, [])); return n;
    });
    curPath   = [...curPath, { ni: 0, child: "den" }];
    curOffset = 0;
    render();
}

function insertSup() {
    const list = getList(root, curPath);
    let base = [], rem = 0;
    if (curOffset > 0) { base = clone([list[curOffset-1]]); rem = 1; }
    root = withList(root, curPath, list => {
        const n = [...list]; n.splice(curOffset-rem, rem, Sup(base,[])); return n;
    });
    curPath   = [...curPath, { ni: curOffset-rem, child: "exp" }];
    curOffset = 0;
    render();
}

function insertSqrt()    { insertNode(Sqrt([]),        "arg"); }
function insertNthRoot() { insertNode(NthRoot([],[]),  "idx"); }
function insertAbs()     { insertNode(Abs([]),         "arg"); }

function insertFunc(name) { insertNode(Func(name,[]),  "arg"); }

function insertLogBase() { insertNode(LogBase([],[]),  "base"); }

function insertSci() {
    // ×10^□ — cursor goes into exponent
    const sciNode = Sup([Leaf("1"),Leaf("0")],[]);
    root = withList(root, curPath, list => {
        const n = [...list]; n.splice(curOffset, 0, Leaf("×"), sciNode); return n;
    });
    curPath   = [...curPath, { ni: curOffset+1, child: "exp" }];
    curOffset = 0;
    render();
}

// ── Delete ────────────────────────────────────────────────────
function deleteBack() {
    if (curOffset === 0) {
        if (!curPath.length) return;
        const step = curPath[curPath.length-1];
        curPath   = curPath.slice(0,-1);
        curOffset = step.ni;
        render(); return;
    }
    root = withList(root, curPath, list => {
        const n = [...list]; n.splice(curOffset-1,1); return n;
    });
    curOffset--;
    render();
}

function clearAll() {
    root=[]; curPath=[]; curOffset=0; lastAns=0;
    document.getElementById('result-line').textContent="";
    render();
}

// ── Cursor movement ───────────────────────────────────────────
function moveLeft() {
    if (curOffset > 0) {
        const list = getList(root, curPath);
        const node = list[curOffset-1];
        const keys = childKeys(node);
        if (keys.length) {
            const k = keys[keys.length-1];
            curPath   = [...curPath, { ni:curOffset-1, child:k }];
            curOffset = node[k].length;
        } else { curOffset--; }
    } else if (curPath.length) {
        const step    = curPath[curPath.length-1];
        const newPath = curPath.slice(0,-1);
        const parent  = getList(root, newPath)[step.ni];
        const keys    = childKeys(parent);
        const idx     = keys.indexOf(step.child);
        if (idx > 0) {
            const pk = keys[idx-1];
            curPath   = [...newPath, { ni:step.ni, child:pk }];
            curOffset = parent[pk].length;
        } else {
            curPath   = newPath;
            curOffset = step.ni;
        }
    }
    render();
}

function moveRight() {
    const list = getList(root, curPath);
    if (curOffset < list.length) {
        const node = list[curOffset];
        const keys = childKeys(node);
        if (keys.length) {
            curPath   = [...curPath, { ni:curOffset, child:keys[0] }];
            curOffset = 0;
        } else { curOffset++; }
    } else if (curPath.length) {
        const step    = curPath[curPath.length-1];
        const newPath = curPath.slice(0,-1);
        const parent  = getList(root, newPath)[step.ni];
        const keys    = childKeys(parent);
        const idx     = keys.indexOf(step.child);
        if (idx < keys.length-1) {
            const nk = keys[idx+1];
            curPath   = [...newPath, { ni:step.ni, child:nk }];
            curOffset = 0;
        } else {
            curPath   = newPath;
            curOffset = step.ni+1;
        }
    }
    render();
}

function moveVertical(dir) {
    if (!curPath.length) return;
    const step    = curPath[curPath.length-1];
    const newPath = curPath.slice(0,-1);
    const parent  = getList(root, newPath)[step.ni];
    const keys    = childKeys(parent);
    const idx     = keys.indexOf(step.child);
    const ti      = dir==="up" ? idx-1 : idx+1;
    if (ti<0 || ti>=keys.length) return;
    const tk = keys[ti];
    curPath   = [...newPath, { ni:step.ni, child:tk }];
    curOffset = Math.min(curOffset, parent[tk].length);
    render();
}

// ── LaTeX renderer ────────────────────────────────────────────
// Cursor rendered as a colored box using \colorbox (KaTeX safe)
const CURSOR_TEX = "\\mathbin{\\textcolor{#f59e0b}{\\large|}}";

function renderLatex(nodes, path, offset, myPath) {
    const active = pathsEqual(myPath, path);
    let out = "";
    for (let i = 0; i <= nodes.length; i++) {
        if (active && i === offset) out += CURSOR_TEX;
        if (i < nodes.length) out += nodeToLatex(nodes[i], path, offset, myPath, i);
    }
    return out;
}

function nodeToLatex(node, path, offset, pp, ni) {
    const cp = ch => [...pp, { ni, child:ch }];
    switch (node.type) {
        case "leaf": return leafToLatex(node.value);
        case "frac": {
            const n = renderLatex(node.num, path, offset, cp("num")) || "\\square";
            const d = renderLatex(node.den, path, offset, cp("den")) || "\\square";
            return `\\frac{${n}}{${d}}`;
        }
        case "sup": {
            const b = renderLatex(node.base, path, offset, cp("base")) || "\\square";
            const e = renderLatex(node.exp,  path, offset, cp("exp"))  || "\\square";
            return `{${b}}^{${e}}`;
        }
        case "sqrt": {
            const a = renderLatex(node.arg, path, offset, cp("arg")) || "\\square";
            return `\\sqrt{${a}}`;
        }
        case "nthroot": {
            const i = renderLatex(node.idx, path, offset, cp("idx")) || "\\square";
            const a = renderLatex(node.arg, path, offset, cp("arg")) || "\\square";
            return `\\sqrt[${i}]{${a}}`;
        }
        case "func": {
            const a = renderLatex(node.arg, path, offset, cp("arg")) || "\\square";
            return `${funcLatex(node.name)}\\left(${a}\\right)`;
        }
        case "logbase": {
            const b = renderLatex(node.base, path, offset, cp("base")) || "\\square";
            const a = renderLatex(node.arg,  path, offset, cp("arg"))  || "\\square";
            return `\\log_{${b}}\\left(${a}\\right)`;
        }
        case "abs": {
            const a = renderLatex(node.arg, path, offset, cp("arg")) || "\\square";
            return `\\left|${a}\\right|`;
        }
        default: return "";
    }
}

function leafToLatex(v) {
    const m = { "π":"\\pi ", "×":"\\times ", "÷":"\\div ",
                "≤":"\\leq ", "≥":"\\geq ", "!":"!", "%":"\\%" };
    return m[v] !== undefined ? m[v] : v;
}

function funcLatex(name) {
    const m = {
        sin:"\\sin", cos:"\\cos", tan:"\\tan",
        asin:"\\arcsin", acos:"\\arccos", atan:"\\arctan",
        log:"\\log", ln:"\\ln", exp:"\\exp",
        gcd:"\\gcd", lcm:"\\operatorname{lcm}",
        nPr:"\\operatorname{nPr}", nCr:"\\operatorname{nCr}",
        mod:"\\bmod",
    };
    return m[name] || `\\operatorname{${name}}`;
}

// ── KaTeX render to DOM ───────────────────────────────────────
function render() {
    const latex = renderLatex(root, curPath, curOffset, []) || CURSOR_TEX;
    const el    = document.getElementById('expr-line');
    try {
        katex.render(latex, el, {
            displayMode:   false,
            throwOnError:  false,
            trust:         true,
            strict:        false,
            output:        "html",
        });
    } catch(e) {
        el.textContent = "render error";
    }
    updateStatus();
    liveEval();
}

// ── Live evaluator (shows preview while typing) ───────────────
function liveEval() {
    try {
        const val = evalNodes(root);
        const el  = document.getElementById('result-line');
        if (val !== null && isFinite(val)) {
            el.textContent = "= " + fmtNum(val);
        } else {
            el.textContent = "";
        }
    } catch {
        document.getElementById('result-line').textContent = "";
    }
}

function fmtNum(val) {
    if (Number.isInteger(val) && Math.abs(val) < 1e15) return val.toString();
    return parseFloat(val.toPrecision(10)).toString();
}

// ── EXE ──────────────────────────────────────────────────────
function execute() {
    const val = evalNodes(root);
    if (val === null || !isFinite(val)) { showErr("Syntax Error"); return; }
    const s = fmtNum(val);
    lastAns = val;

    // push to history
    const hlatex = renderLatex(root, [], -1, []);
    history.unshift({ latex: hlatex, result: s });
    if (history.length > 3) history.pop();
    renderHistory();

    document.getElementById('result-line').textContent = "= " + s;
    // Load answer into expr
    root = s.split('').map(Leaf);
    curPath = []; curOffset = s.length;
    render();
}

function renderHistory() {
    const el = document.getElementById('history-area');
    el.innerHTML = "";
    history.forEach(h => {
        const row  = document.createElement('div');  row.className  = "history-row";
        const expr = document.createElement('span'); expr.className = "history-expr";
        try { katex.render(h.latex, expr, { displayMode:false, throwOnError:false, trust:true, strict:false }); }
        catch { expr.textContent = h.latex; }
        const eq  = document.createElement('span'); eq.className = "history-eq";  eq.textContent = "=";
        const res = document.createElement('span'); res.className = "history-result"; res.textContent = h.result;
        row.append(expr, eq, res);
        el.appendChild(row);
    });
}

function showErr(msg) {
    document.getElementById('result-line').textContent = msg;
    setTimeout(liveEval, 1500);
}

// ── Status ────────────────────────────────────────────────────
function updateStatus() {
    document.getElementById('status-line').textContent =
        angleMode + " | M:" + memory + " | " + (shiftOn ? "SHIFT:ON" : "SHIFT:OFF");
}

// ── Evaluator ─────────────────────────────────────────────────
const D2R = Math.PI / 180;

function evalNodes(nodes) {
    if (!nodes || !nodes.length) return null;
    return evalStr(nodesToStr(nodes));
}

function nodesToStr(nodes) { return nodes.map(nodeToStr).join(""); }

function nodeToStr(node) {
    switch(node.type) {
        case "leaf": return leafToStr(node.value);
        case "frac": return `(${nodesToStr(node.num)||"0"})/(${nodesToStr(node.den)||"1"})`;
        case "sup":  return `Math.pow(${nodesToStr(node.base)||"0"},${nodesToStr(node.exp)||"0"})`;
        case "sqrt": return `Math.sqrt(${nodesToStr(node.arg)||"0"})`;
        case "nthroot": return `Math.pow(${nodesToStr(node.arg)||"0"},1/(${nodesToStr(node.idx)||"2"}))`;
        case "func":    return funcToStr(node.name, nodesToStr(node.arg)||"0");
        case "logbase": return `(Math.log(${nodesToStr(node.arg)||"1"})/Math.log(${nodesToStr(node.base)||"10"}))`;
        case "abs":     return `Math.abs(${nodesToStr(node.arg)||"0"})`;
        default: return "0";
    }
}

function leafToStr(v) {
    const m = { "π":"Math.PI", "e":"Math.E", "×":"*", "÷":"/", "−":"-",
                "!":"__FACT__", "%":"__PCT__" };
    return m[v] !== undefined ? m[v] : v;
}

function funcToStr(name, arg) {
    const rad = angleMode==="DEG" ? `((${arg})*${D2R})` : `(${arg})`;
    const fromRad = v => angleMode==="DEG" ? `((${v})/${D2R})` : `(${v})`;
    switch(name) {
        case "sin":  return `Math.sin(${rad})`;
        case "cos":  return `Math.cos(${rad})`;
        case "tan":  return `Math.tan(${rad})`;
        case "asin": return fromRad(`Math.asin(${arg})`);
        case "acos": return fromRad(`Math.acos(${arg})`);
        case "atan": return fromRad(`Math.atan(${arg})`);
        case "log":  return `Math.log10(${arg})`;
        case "ln":   return `Math.log(${arg})`;
        case "exp":  return `Math.exp(${arg})`;
        case "gcd":  return `__gcd(${arg})`;
        case "lcm":  return `__lcm(${arg})`;
        case "nPr":  return `__nPr(${arg})`;
        case "nCr":  return `__nCr(${arg})`;
        case "mod":  return `(${arg})`;  // mod(a,b) handled below
        default:     return "0";
    }
}

function evalStr(expr) {
    // Handle factorial: number! → __fact(number)
    expr = expr.replace(/(\([^)]*\)|[\d.]+|\w+)__FACT__/g, "__fact($1)");
    // Handle percent: number% → (number/100)
    expr = expr.replace(/(\([^)]*\)|[\d.]+)__PCT__/g, "($1/100)");
    // mod(a,b) → a%b
    expr = expr.replace(/\bmod\(([^,]+),([^)]+)\)/g, "(($1)%($2))");

    const code = `"use strict";
const __fact=n=>{n=Math.round(Math.abs(n));if(n>170)return Infinity;let r=1;for(let i=2;i<=n;i++)r*=i;return r;};
const __gcd=(...a)=>a.reduce((x,y)=>{while(y){let t=y;y=x%y;x=t;}return Math.abs(x);});
const __lcm=(...a)=>a.reduce((x,y)=>Math.abs(x*y)/__gcd(x,y));
const __nPr=(n,r)=>{let s=1;for(let i=0;i<r;i++)s*=(n-i);return s;};
const __nCr=(n,r)=>__nPr(n,r)/__fact(r);
return (${expr});`;
    try {
        // eslint-disable-next-line no-new-func
        const v = new Function(code)();
        return typeof v==="number" ? v : null;
    } catch { return null; }
}

// ── Func button groups ────────────────────────────────────────
const funcGroups = {
    main: [
        { label:"(",     action:()=>insertChar("(") },
        { label:")",     action:()=>insertChar(")") },
        { label:"x²",    action:()=>{ insertSup(); insertChar("2"); } },
        { label:"x³",    action:()=>{ insertSup(); insertChar("3"); } },
        { label:"xʸ",    action:()=>insertSup() },
        { label:"x⁻¹",   action:()=>{ insertSup(); insertChar("-"); insertChar("1"); } },
        { label:"√",     action:()=>insertSqrt() },
        { label:"ⁿ√",    action:()=>insertNthRoot() },
        { label:"|x|",   action:()=>insertAbs() },
        { label:"log",   action:()=>insertFunc("log"),
          shift:{ label:"10ˣ", action:()=>insertSci() } },
        { label:"ln",    action:()=>insertFunc("ln"),
          shift:{ label:"eˣ",  action:()=>insertFunc("exp") } },
        { label:"logₐb", action:()=>insertLogBase() },
    ],
    trig: [
        { label:"sin",   action:()=>insertFunc("sin"),
          shift:{ label:"sin⁻¹", action:()=>insertFunc("asin") } },
        { label:"cos",   action:()=>insertFunc("cos"),
          shift:{ label:"cos⁻¹", action:()=>insertFunc("acos") } },
        { label:"tan",   action:()=>insertFunc("tan"),
          shift:{ label:"tan⁻¹", action:()=>insertFunc("atan") } },
        { label:"π",     action:()=>insertChar("π") },
        { label:"e",     action:()=>insertChar("e") },
        { label:"DEG↔RAD", action:()=>{ angleMode=angleMode==="DEG"?"RAD":"DEG"; updateStatus(); } },
    ],
    arctrig: [
        { label:"sin⁻¹", action:()=>insertFunc("asin") },
        { label:"cos⁻¹", action:()=>insertFunc("acos") },
        { label:"tan⁻¹", action:()=>insertFunc("atan") },
        { label:"π",     action:()=>insertChar("π") },
        { label:"e",     action:()=>insertChar("e") },
        { label:"DEG↔RAD", action:()=>{ angleMode=angleMode==="DEG"?"RAD":"DEG"; updateStatus(); } },
    ],
    number: [
        { label:"n!",    action:()=>insertChar("!") },
        { label:"%",     action:()=>insertChar("%") },
        { label:"nCr",   action:()=>insertFunc("nCr") },
        { label:"nPr",   action:()=>insertFunc("nPr") },
        { label:"GCD",   action:()=>insertFunc("gcd") },
        { label:"LCM",   action:()=>insertFunc("lcm") },
        { label:"mod",   action:()=>insertFunc("mod") },
        { label:",",     action:()=>insertChar(",") },
    ],
};

let activeGroup = "main";

function renderFuncPanel(group) {
    activeGroup = group;
    const inner = document.getElementById('func-panel-inner');
    inner.innerHTML = "";
    const grid = document.createElement('div');
    grid.className = "func-buttons-grid";

    (funcGroups[group]||[]).forEach(k => {
        const eff = shiftOn && k.shift ? k.shift : k;
        const btn = document.createElement('button');
        btn.className = "btn-func-key" + (shiftOn && k.shift ? " shift-fn" : "");
        btn.textContent = eff.label;
        btn.onclick = ()=>{ eff.action(); };
        grid.appendChild(btn);
    });

    inner.appendChild(grid);

    // Update dropdown active state
    document.querySelectorAll('.menu-item').forEach(b =>
        b.classList.toggle('active', b.dataset.group===group)
    );
}

// ── Bind everything ───────────────────────────────────────────
function bindAll() {
    const el = id => document.getElementById(id);

    // data-ch buttons (number pad)
    document.querySelectorAll('[data-ch]').forEach(btn =>
        btn.onclick = () => insertChar(btn.getAttribute('data-ch'))
    );

    // data-action buttons
    document.querySelectorAll('[data-action]').forEach(btn => {
        const a = btn.getAttribute('data-action');
        btn.onclick = () => {
            if (a==="frac") insertFrac();
            if (a==="sci")  insertSci();
        };
    });

    // Arrows
    el('left').onclick  = moveLeft;
    el('right').onclick = moveRight;
    el('up').onclick    = ()=>moveVertical('up');
    el('down').onclick  = ()=>moveVertical('down');

    // SHIFT
    el('shift').onclick = ()=>{
        shiftOn = !shiftOn;
        el('shift').classList.toggle('shift-on', shiftOn);
        renderFuncPanel(activeGroup);
        updateStatus();
    };

    // MODE — toggle DEG/RAD
    el('mode').onclick = ()=>{
        angleMode = angleMode==="DEG"?"RAD":"DEG";
        updateStatus();
    };

    // DEL
    el('del').onclick = ()=>{
        if (shiftOn) {
            memory = lastAns;
            showErr("STO M = "+lastAns);
            shiftOn=false; el('shift').classList.remove('shift-on');
            renderFuncPanel(activeGroup); updateStatus(); return;
        }
        deleteBack();
    };

    // AC
    el('ac').onclick = ()=>{
        if (shiftOn) {
            String(memory).split('').forEach(c=>insertChar(c));
            shiftOn=false; el('shift').classList.remove('shift-on');
            renderFuncPanel(activeGroup); updateStatus(); return;
        }
        clearAll();
    };

    // ANS
    el('ans-btn').onclick = ()=>{
        if (shiftOn) {
            memory += lastAns; showErr("M+ = "+memory);
            shiftOn=false; el('shift').classList.remove('shift-on');
            renderFuncPanel(activeGroup); updateStatus(); return;
        }
        String(lastAns).split('').forEach(c=>insertChar(c));
    };

    // EXE
    el('equal').onclick = ()=>{
        if (shiftOn) {
            memory -= lastAns; showErr("M- = "+memory);
            shiftOn=false; el('shift').classList.remove('shift-on');
            renderFuncPanel(activeGroup); updateStatus(); return;
        }
        execute();
    };

    // Menu button cycles through categories
    const menuBtn = el('menu-btn');
    const menuCycle = ["main", "trig", "arctrig", "number"];
    const menuLabels = {
        main:     "Basic\nArithmetic",
        trig:     "Trig",
        arctrig:  "Inverse Trig",
        number:   "Number Theory",
    };
    function updateMenuLabel() {
        menuBtn.innerHTML = menuLabels[activeGroup].replace("\n","<br><small>") + (menuLabels[activeGroup].includes("\n") ? "</small>" : "");
    }
    menuBtn.onclick = () => {
        const idx = menuCycle.indexOf(activeGroup);
        const next = menuCycle[(idx + 1) % menuCycle.length];
        renderFuncPanel(next);
        updateMenuLabel();
    };
    updateMenuLabel();

    // Keyboard
    document.addEventListener('keydown', e=>{
        const tag = document.activeElement?.tagName;
        if (tag==="INPUT"||tag==="TEXTAREA") return;
        if (/^[0-9.]$/.test(e.key))              { insertChar(e.key); return; }
        if (e.key==="+"||e.key==="-")             { insertChar(e.key); return; }
        if (e.key==="*")                          { insertChar("×"); return; }
        if (e.key==="/")                          { e.preventDefault(); insertFrac(); return; }
        if (e.key==="^")                          { insertSup(); return; }
        if (e.key==="!"||e.key==="%")             { insertChar(e.key); return; }
        if (e.key==="("||e.key===")"||e.key===","){ insertChar(e.key); return; }
        if (e.key==="Backspace")                  { e.preventDefault(); deleteBack(); return; }
        if (e.key==="Delete")                     { clearAll(); return; }
        if (e.key==="ArrowLeft")                  { e.preventDefault(); moveLeft();  return; }
        if (e.key==="ArrowRight")                 { e.preventDefault(); moveRight(); return; }
        if (e.key==="ArrowUp")                    { e.preventDefault(); moveVertical('up');   return; }
        if (e.key==="ArrowDown")                  { e.preventDefault(); moveVertical('down'); return; }
        if (e.key==="Enter"||e.key==="=")         { e.preventDefault(); execute(); return; }
    });
}

// ── Init ─────────────────────────────────────────────────────
renderFuncPanel("main");
bindAll();
render();
