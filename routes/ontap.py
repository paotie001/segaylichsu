import os, io, re, json
from flask import render_template, request, jsonify, send_file
from docx import Document
from dotenv import load_dotenv
from FlaskWebHocTap import app, db
from FlaskWebHocTap.routes.khoi_data import Khoi
from FlaskWebHocTap.routes.monhoc_data import Monhoc
from FlaskWebHocTap.routes.baihoc_data import Baihoc
import google.generativeai as genai

# Load biến môi trường
load_dotenv()
API_KEY = os.getenv("GOOGLE_API_KEY")

# Cấu hình Gemini
genai.configure(api_key=API_KEY)
model = genai.GenerativeModel("gemini-2.0-flash")

@app.route('/ontap')
def ontap():
    khoi_list, monhoc_list, baihoc_list = [], [], []
    try:
        khoi_list = [khoi.to_dict() for khoi in Khoi.query.all()]
        monhoc_list = [mon.to_dict() for mon in Monhoc.query.all()]
        baihoc_list = [bai.to_dict() for bai in Baihoc.query.all()]
    except Exception:
        db.session.rollback()
    return render_template('views/ontap.html',
                           title='Ôn tập',
                           ds_khoi=khoi_list,
                           ds_monhoc=monhoc_list,
                           ds_baihoc=baihoc_list)

@app.route('/get_baihoc_ontap')
def get_baihoc_ontap():
    khoi_id = request.args.get('khoi')
    mon_id = request.args.get('mon')
    baihoc_list = Baihoc.query.filter_by(idKhoi=khoi_id, idMonhoc=mon_id).all()
    return jsonify([b.to_dict() for b in baihoc_list])

@app.route('/xu_ly_ai_on_tap', methods=['POST'])
def xu_ly_ai_on_tap():
    try:
        khoi_id = request.form.get("idKhoi")
        mon_id = request.form.get("idMonhoc")
        bai_id = request.form.get("idBaihoc")
        so_cau = request.form.get("soCauTong", 10)
        user_input = request.form.get("user_input")

        if not user_input or user_input.strip() == "":
            user_input = "Hãy tạo bộ câu hỏi trắc nghiệm ôn tập có đáp án và giải thích."

        baihoc = Baihoc.query.filter_by(idBaihoc=bai_id).first()

        prompt = f"""
        Khối: {khoi_id}, Môn: {mon_id}, Bài: {bai_id} - {baihoc.tenBaihoc if baihoc else ""}

        Yêu cầu: {user_input}

        Hãy tạo {so_cau} câu hỏi trắc nghiệm ôn tập cho bài học này.
        Mỗi câu hỏi cần có:
        - Nội dung câu hỏi
        - 4 lựa chọn A, B, C, D
        - Đáp án đúng
        - Giải thích ngắn gọn
        Trả về kết quả dưới dạng JSON.
        """

        response = model.generate_content(prompt)

        raw_text = response.text
        cleaned = re.sub(r'```json|```', '', raw_text).strip()
        try:
            questions = json.loads(cleaned)
        except Exception:
            questions = {"error": "Không thể parse JSON từ AI", "raw": raw_text}

        return jsonify({"ketqua": questions})

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@app.route('/tai_xuong_word_on_tap', methods=['POST'])
def tai_xuong_word_on_tap():
    try:
        content = request.form.get("content")
        doc = Document()
        doc.add_heading("Tài liệu ôn tập", level=1)

        for line in content.split("\n"):
            doc.add_paragraph(line)

        buffer = io.BytesIO()
        doc.save(buffer)
        buffer.seek(0)

        return send_file(
            buffer,
            as_attachment=True,
            download_name="tailieu_on_tap.docx",
            mimetype="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
    except Exception as e:
        return jsonify({"error": str(e)}), 500
