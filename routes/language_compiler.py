from flask import render_template, request, jsonify
from FlaskWebHocTap import app
import subprocess, os, uuid, tempfile

UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Hàm kiểm tra bảo mật chung
def check_security(language: str, code: str):
    dangerous_modules_py = ["os", "sys", "subprocess", "shutil", "socket", "pathlib"]
    dangerous_functions_py = ["eval", "exec", "open", "__import__"]
    dangerous_includes_cpp = ["fstream", "cstdlib", "cstdio", "sys/socket.h", "unistd.h"]
    dangerous_keywords_js = ["fs", "child_process", "net", "eval"]
    dangerous_tags_html = ["<script", "<iframe", "onerror", "onload"]

    if language == "python":
        for line in code.splitlines():
            if line.strip().startswith(("import", "from")):
                for mod in dangerous_modules_py:
                    if mod in line:
                        return f"Không được phép import module '{mod}' trong môi trường này.", "security"
                return "Không được phép dùng import trong môi trường này.", "security"
        for func in dangerous_functions_py:
            if func in code:
                return f"Không được phép dùng hàm '{func}' trong môi trường này.", "security"

    elif language == "cpp":
        for line in code.splitlines():
            if line.strip().startswith("#include"):
                for inc in dangerous_includes_cpp:
                    if inc in line:
                        return f"Không được phép include thư viện '{inc}' trong môi trường này.", "security"
                if "<iostream>" not in line:
                    return "Chỉ được phép dùng <iostream>.", "security"

    elif language == "javascript":
        for kw in dangerous_keywords_js:
            if kw in code:
                return f"Không được phép dùng từ khóa '{kw}' trong môi trường này.", "security"

    elif language == "html":
        for tag in dangerous_tags_html:
            if tag.lower() in code.lower():
                return f"Không được phép dùng thẻ hoặc thuộc tính '{tag}' trong môi trường này.", "security"

    return None, None

# Python sandbox
def run_python_basic(code: str, input_data: str = ""):
    with tempfile.NamedTemporaryFile(delete=False, suffix=".py", mode="w", encoding="utf-8") as f:
        f.write(code)
        fname = f.name
    try:
        proc = subprocess.Popen(
            ["python", "-X", "utf8", fname],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8"
        )
        out, err = proc.communicate(input=input_data, timeout=5)
        result = (out or "") + (err or "")
        if result.strip() == "":
            return "Code chạy thành công (không có kết quả).", None
        return result, None
    except subprocess.TimeoutExpired:
        return "Chương trình chạy quá lâu (timeout).", "runtime"
    except Exception as e:
        return f"Lỗi hệ thống: {e}", "system"
    finally:
        if os.path.exists(fname):
            os.remove(fname)

# C++ sandbox
def run_cpp_basic(code: str, input_data: str):
    base = os.path.join(UPLOAD_FOLDER, str(uuid.uuid4()))
    src = base + '.cpp'
    exe = base + ('.exe' if os.name == 'nt' else '')
    with open(src, 'w', encoding='utf-8') as f:
        f.write(code)
    try:
        subprocess.check_output(['g++', src, '-o', exe], stderr=subprocess.STDOUT)
        proc = subprocess.Popen([exe], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        out, _ = proc.communicate(input=input_data.encode('utf-8'), timeout=5)
        if proc.returncode != 0:
            return out.decode('utf-8', errors='ignore'), 'runtime'
        return out.decode('utf-8', errors='ignore'), None
    except subprocess.CalledProcessError as e:
        return e.output.decode('utf-8', errors='ignore'), 'compile'
    except Exception as e:
        return str(e), 'system'
    finally:
        for p in (src, exe):
            if os.path.exists(p):
                try:
                    os.remove(p)
                except:
                    pass

@app.route('/ngonngu_laptrinh')
def ngonngu_laptrinh():
    return render_template('views/ngonngu_laptrinh_view.html', title='Ngôn ngữ lập trình')

@app.route('/run_code', methods=['POST'])
def run_code():
    code = request.form['code']
    language = request.form['language']
    input_data = request.form.get('input_data', '')

    # Kiểm tra bảo mật trước khi chạy
    msg, err = check_security(language, code)
    if msg:
        return jsonify({'output': msg, 'error': True, 'error_type': err})

    try:
        if language == 'python':
            output, err = run_python_basic(code, input_data)
        elif language == 'cpp':
            output, err = run_cpp_basic(code, input_data)
        elif language == 'html':
            output, err = code, None
        elif language == 'javascript':
            output, err = code, None
        else:
            return jsonify({'error': True, 'error_type': 'system', 'output': 'Ngôn ngữ KHÔNG được hỗ trợ.'}), 400

        return jsonify({'output': output, 'error': bool(err), 'error_type': err})
    except Exception:
        return jsonify({'error': True, 'error_type': 'system', 'output': 'Lỗi hệ thống'}), 500