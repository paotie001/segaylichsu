// ===== Biến toàn cục =====
let currentExpr = "";
let cursorPos = 0;
let memory = 0;
let ans = 0;
let shiftActive = false;
let alphaActive = false;
let angleMode = "DEG";
let engActive = false;
let variables = {};

// ===== Mảng keypad =====
const keypad = [
    [{ label: "SHIFT", id: "shift", class: "btn-shift" },
    { label: "ALPHA", id: "alpha", class: "btn-alpha" },
    { label: "MODE", id: "mode", class: "btn-system" },
    { label: "SETUP", id: "setup", class: "btn-system" }],
    [{ label: "OPTN", id: "opt", class: "btn-system" },
    { label: "CALC", id: "calc", class: "btn-system" },
    { label: "SOLVE", id: "solve", class: "btn-solve" },
    { label: "TABLE", id: "table", class: "btn-system" }],
    [{ label: "STAT", id: "stat", class: "btn-system" },
    { label: "VECTOR", id: "vector", class: "btn-system" },
    { label: "MATRIX", id: "matrix", class: "btn-system" },
    { label: "CLR", id: "clr", class: "btn-system" }],
    [{ label: "↑", id: "up", class: "btn-nav" },
    { label: "↓", id: "down", class: "btn-nav" },
    { label: "←", id: "left", class: "btn-nav" },
    { label: "→", id: "right", class: "btn-nav" }],
    [{ label: "EXE", id: "equal", class: "btn-equal" }],
    [{ label: "(", math: "(", class: "btn-op" },
        { label: ")", math: ")", class: "btn-op" },
        { label: "AC", id: "ac", class: "btn-system" },
        { label: "DEL", id: "del", class: "btn-system" }],
    [{ label: "7", math: "7", class: "btn-num" },
    { label: "8", math: "8", class: "btn-num" },
    { label: "9", math: "9", class: "btn-num" },
    { label: "÷", math: "/", class: "btn-op" }],
    [{ label: "4", math: "4", class: "btn-num" },
    { label: "5", math: "5", class: "btn-num" },
    { label: "6", math: "6", class: "btn-num" },
    { label: "×", math: "*", class: "btn-op" }],
    [{ label: "1", math: "1", class: "btn-num" },
    { label: "2", math: "2", class: "btn-num" },
    { label: "3", math: "3", class: "btn-num" },
    { label: "−", math: "-", class: "btn-op" }],
    [{ label: "0", math: "0", class: "btn-num" },
    { label: ".", math: ".", class: "btn-num" },
    { label: "EXP", math: "exp(", class: "btn-func" },
    { label: "+", math: "+", class: "btn-op" }],
    [{ label: "sin", math: "sin(", class: "btn-func" },
    { label: "cos", math: "cos(", class: "btn-func" },
    { label: "tan", math: "tan(", class: "btn-func" },
    { label: "π", math: "pi", class: "btn-func" }],
    [{ label: "asin", math: "asin(", class: "btn-func" },
    { label: "acos", math: "acos(", class: "btn-func" },
    { label: "atan", math: "atan(", class: "btn-func" },
    { label: "e", math: "e", class: "btn-func" }],
    [{ label: "log", math: "log10(", class: "btn-func" },
    { label: "ln", math: "log(", class: "btn-func" },
    { label: "√", math: "sqrt(", class: "btn-func" },
    { label: "x²", math: "^2", class: "btn-func" }],
    [{ label: "x³", math: "^3", class: "btn-func" },
    { label: "^", math: "^", class: "btn-func" },
    { label: "nCr", math: "nCr(", class: "btn-func" },
    { label: "nPr", math: "nPr(", class: "btn-func" }],
    [{ label: "STO", id: "sto", class: "btn-memory" },
    { label: "RCL", id: "rcl", class: "btn-memory" },
    { label: "M+", id: "mplus", class: "btn-memory" },
    { label: "M-", id: "mminus", class: "btn-memory" }],
    [{ label: "MR", id: "mr", class: "btn-memory" },
    { label: "MC", id: "mc", class: "btn-memory" },
    { label: "Ans", id: "ans", class: "btn-special" },
    { label: "ENG", id: "eng", class: "btn-special" }],
    [{ label: "DRG", id: "drg", class: "btn-system" },
    { label: "a b/c", id: "frac", class: "btn-func" },
    { label: "d/c", id: "toFrac", class: "btn-func" },
    { label: "|x|", id: "abs", class: "btn-func" }],
    [{ label: "x⁻¹", id: "inv", class: "btn-func" },
    { label: "!", id: "fact", class: "btn-func" },
    { label: "→", id: "convert", class: "btn-system" },
    { label: "OFF", id: "off", class: "btn-system" }]
];

// ===== Render keypad =====
const numPad = document.getElementById('number-pad');
keypad.forEach(row => {
    const rowDiv = document.createElement('div');
    rowDiv.className = "row g-1 mb-1";
    row.forEach(k => {
        const col = document.createElement('div');
        col.className = "col-3";
        const btn = document.createElement('button');
        btn.className = `btn w-100 btn-casio ${k.class || "btn-light"} opt`;
        btn.innerText = k.label;
        if (k.math) btn.setAttribute('data-math', k.math);
        if (k.id) btn.id = k.id;
        col.appendChild(btn);
        rowDiv.appendChild(col);
    });
    numPad.appendChild(rowDiv);
});

document.querySelectorAll('#number-pad button[data-math]').forEach(btn => {
    btn.onclick = () => {
        currentExpr += btn.getAttribute('data-math');
        updateUI();
    };
});

// ===== Hàm tiện ích =====
function updateUI() {
    const expr = currentExpr || "0";
    const displayExpr = expr.slice(0, cursorPos) + "|" + expr.slice(cursorPos);
    document.getElementById('expr-line').innerText = displayExpr;
    document.getElementById('result-line').innerText = "";
    updateStatus();
}
function insertExpr(val) {
    currentExpr = currentExpr.slice(0, cursorPos) + val + currentExpr.slice(cursorPos);
    cursorPos += val.length;
    updateUI();
}
function updateStatus() {
    const memStr = "M:" + memory;
    const engStr = engActive ? "ENG:ON" : "ENG:OFF";
    document.getElementById('status-line').innerText = angleMode + " | " + memStr + " | " + engStr;
}

// ===== Nút di chuyển =====

// Sang trái
document.getElementById('left').onclick = () => {
    if (cursorPos > 0) {
        cursorPos--;
        updateUI();
    }
};

// Sang phải
document.getElementById('right').onclick = () => {
    if (cursorPos < currentExpr.length) {
        cursorPos++;
        updateUI();
    }
};

// Lên (↑) – tạm thời chưa mô phỏng, bạn có thể dùng để duyệt lịch sử
document.getElementById('up').onclick = () => {
    alert("Chức năng ↑ chưa mô phỏng.");
};

// Xuống (↓) – tạm thời chưa mô phỏng
document.getElementById('down').onclick = () => {
    alert("Chức năng ↓ chưa mô phỏng.");
};

// ===== = (EXE) =====
document.getElementById('equal').onclick = () => {
    try {
        const result = math.evaluate(currentExpr.replace(/x/g, '1'));
        ans = result;
        document.getElementById('expr-line').innerText = currentExpr;
        document.getElementById('result-line').innerText = "= " + result;
        cursorPos = currentExpr.length;
        updateStatus();
    } catch {
        alert("Lỗi cú pháp!");
    }
};

// ===== AC =====
document.getElementById('ac').onclick = () => {
    currentExpr = "";        // xoá toàn bộ biểu thức
    cursorPos = 0;           // đưa con trỏ về đầu
    ans = 0;                 // reset kết quả trước đó
    memory = 0;              // reset bộ nhớ
    variables = {};          // xoá biến lưu
    updateUI();              // cập nhật lại màn hình
    document.getElementById('result-line').innerText = "CLEARED";
};

// ===== DEL =====
document.getElementById('del').onclick = () => {
    if (cursorPos > 0) {
        // xoá ký tự ngay trước vị trí con trỏ
        currentExpr = currentExpr.slice(0, cursorPos - 1) + currentExpr.slice(cursorPos);
        cursorPos--;
        updateUI();
    }
};

// ===== Ans =====
document.getElementById('ans').onclick = () => { insertExpr(ans.toString()); };

// ===== Memory =====
document.getElementById('mplus').onclick = () => { memory += ans; updateStatus(); };
document.getElementById('mminus').onclick = () => { memory -= ans; updateStatus(); };
document.getElementById('mr').onclick = () => { insertExpr(memory.toString()); updateStatus(); };
document.getElementById('mc').onclick = () => { memory = 0; updateStatus(); };

// ===== STO / RCL =====
document.getElementById('sto').onclick = () => {
    const varName = prompt("Tên biến cần lưu:", "A");
    if (varName) {
        variables[varName] = ans;
        document.getElementById('result-line').innerText = "STO " + varName + " = " + ans;
    }
    updateStatus();
};
document.getElementById('rcl').onclick = () => {
    const varName = prompt("Tên biến cần gọi:", "A");
    if (varName && variables[varName] !== undefined) {
        insertExpr(variables[varName].toString());
    } else {
        alert("Biến chưa được lưu!");
    }
    updateStatus();
};

// ===== DRG =====
document.getElementById('drg').onclick = () => {
    if (angleMode === "DEG") angleMode = "RAD";
    else if (angleMode === "RAD") angleMode = "GRAD";
    else angleMode = "DEG";
    updateStatus();
};

// ===== ENG =====
document.getElementById('eng').onclick = () => {
    engActive = !engActive;
    updateStatus();
    if (engActive) {
        try {
            const result = math.evaluate(currentExpr.replace(/x/g, '1'));
            ans = result;
            const exp = Math.floor(Math.log10(Math.abs(result)) / 3) * 3;
            const coeff = result / Math.pow(10, exp);
            document.getElementById('result-line').innerText = "ENG: " + coeff.toFixed(6) + " ×10^" + exp;
        } catch {
            alert("Không thể hiển thị ENG!");
        }
    }
};

// ===== CLR =====
document.getElementById('clr').onclick = () => {
    currentExpr = "";
    cursorPos = 0;
    memory = 0;
    variables = {};
    ans = 0;
    updateUI();
    document.getElementById('result-line').innerText = "CLEARED";
};

// ===== OFF =====
document.getElementById('off').onclick = () => {
    document.querySelector('.casio-body').style.display = "none";
    alert("Máy tính đã tắt");
};

// ===== Phân số a b/c ↔ d/c =====
document.getElementById('frac').onclick = () => { insertExpr("("); };
document.getElementById('toFrac').onclick = () => {
    try {
        const result = math.evaluate(currentExpr);
        const frac = math.fraction(result);
        document.getElementById('result-line').innerText = "Phân số: " + frac.n + "/" + frac.d;
    } catch {
        alert("Không thể chuyển sang phân số!");
    }
};

// ===== |x|, x⁻¹, ! =====
document.getElementById('abs').onclick = () => { insertExpr("abs("); };
document.getElementById('inv').onclick = () => { insertExpr("1/("); };
document.getElementById('fact').onclick = () => { insertExpr("factorial("); };

// ===== Convert =====
document.getElementById('convert').onclick = () => { alert("Chức năng đổi đơn vị chưa mô phỏng."); };

// ===== MODE / SETUP / STAT / VECTOR / MATRIX / OPTN / CALC / SOLVE / TABLE =====
document.getElementById('mode').onclick = () => { alert("Chọn chế độ MODE"); };
document.getElementById('setup').onclick = () => { alert("Mở SETUP"); };
document.getElementById('stat').onclick = () => { alert("Chế độ STAT"); };
document.getElementById('vector').onclick = () => { alert("Chế độ VECTOR"); };
document.getElementById('matrix').onclick = () => { alert("Chế độ MATRIX"); };
document.getElementById('opt').onclick = () => { alert("Menu OPTN"); };
document.getElementById('calc').onclick = () => { alert("CALC"); };
document.getElementById('solve').onclick = () => { alert("SOLVE"); };
document.getElementById('table').onclick = () => { alert("TABLE"); };