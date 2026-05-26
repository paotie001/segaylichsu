from FlaskWebHocTap import app
from flask import render_template, request, send_file, session
from docx import Document
from dotenv import load_dotenv
import os, io, re, datetime
from docx.shared import Pt
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import google.generativeai as genai

# Load biến môi trường
load_dotenv()
API_KEY = os.getenv("GOOGLE_API_KEY")

# Cấu hình Gemini
genai.configure(api_key=API_KEY)
model = genai.GenerativeModel("gemini-2.5-flash")

# Khởi tạo limiter (giới hạn theo IP)
limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["20 per day", "5 per minute"]
)

def clean_response(text):
    """Làm sạch nội dung phản hồi: bỏ ký hiệu markdown thừa"""
    text = re.sub(r'[*#`]', '', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

@app.before_request
def check_quota():
    """Giới hạn theo session: tối đa 20 lần/ngày"""
    today = datetime.date.today().isoformat()
    if session.get('quota_date') != today:
        session['quota_date'] = today
        session['api_calls'] = 0

    if session.get('api_calls', 0) >= 20:
        return "Bạn đã vượt quá số lần gọi API cho phép trong ngày.", 429

@app.route('/', methods=["GET", "POST"])
@app.route('/home', methods=["GET", "POST"])
@limiter.limit("5 per minute")
def home():
    response_text = None
    if request.method == "POST":
        user_input = request.form.get("user_input", "")
        user_file = request.files.get("user_file")

        try:
            # Chuẩn bị prompt
            if user_file and user_file.filename != "":
                file_content = user_file.read().decode("utf-8", errors="ignore")
                prompt = f"Nội dung từ file:\n{file_content}\n\nCâu hỏi người dùng: {user_input}"
            else:
                prompt = user_input

            # Gọi Gemini qua SDK
            response = model.generate_content(prompt)

            response_text = clean_response(response.text)

            # Lưu vào session
            session['last_response'] = response_text
            session['api_calls'] = session.get('api_calls', 0) + 1

        except Exception as e:
            response_text = f"Có lỗi xảy ra: {str(e)}"

    return render_template("views/index.html", title="AI", response=response_text)

@app.route('/download_word')
def download_word():
    content = session.get("last_response", "")
    doc = Document()
    for line in content.splitlines():
        if line.startswith("##"):
            doc.add_heading(line.replace("##", "").strip(), level=2)
        elif line.startswith("-"):
            doc.add_paragraph(line.replace("-", "").strip(), style='List Bullet')
        else:
            p = doc.add_paragraph(line.strip())
            if p.runs:
                run = p.runs[0]
                run.font.size = Pt(12)

    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)

    return send_file(
        buffer,
        as_attachment=True,
        download_name="response.docx",
        mimetype="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
