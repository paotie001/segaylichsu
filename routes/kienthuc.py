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
model = genai.GenerativeModel("gemini-2.5-flash")

@app.route('/kienthuc')
def kienthuc():
    khoi_list, monhoc_list, baihoc_list = [], [], []
    try:
        khoi_list = [khoi.to_dict() for khoi in Khoi.query.all()]
        monhoc_list = [mon.to_dict() for mon in Monhoc.query.all()]
        baihoc_list = [bai.to_dict() for bai in Baihoc.query.all()]
    except Exception:
        db.session.rollback()
    return render_template('views/kienthuc.html',
                           title='Kiến thức',
                           ds_khoi=khoi_list,
                           ds_monhoc=monhoc_list,
                           ds_baihoc=baihoc_list)

@app.route('/get_baihoc')
def get_baihoc():
    khoi_id = request.args.get('khoi')
    mon_id = request.args.get('mon')
    baihoc_list = Baihoc.query.filter_by(idKhoi=khoi_id, idMonhoc=mon_id).all()
    return jsonify([b.to_dict() for b in baihoc_list])

@app.route('/xu_ly_ai', methods=['POST'])
def xu_ly_ai():
    try:
        khoi_id = request.form.get("idKhoi")
        mon_id = request.form.get("idMonhoc")
        bai_id = request.form.get("idBaihoc")
        user_input = request.form.get("user_input")

        if not user_input or user_input.strip() == "":
            user_input = "Hãy viết tài liệu ôn tập đầy đủ, dễ hiểu, có ví dụ minh họa."

        baihoc = Baihoc.query.filter_by(idBaihoc=bai_id).first()

        prompt = f"""
        Khối: {khoi_id}, Môn: {mon_id}, Bài: {bai_id} - {baihoc.tenBaihoc if baihoc else ""}

        Yêu cầu: {user_input}

        Hãy viết tài liệu ôn tập chất lượng cao cho bài học này...
        """

        response = model.generate_content(prompt)
        response_text = response.text if response.text else "Không nhận được phản hồi từ API."

        return jsonify({"ketqua": response_text})

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 1000



@app.route('/tai_xuong_word', methods=['POST'])
def tai_xuong_word():
    try:
        content = request.form.get("content")
        doc = Document()
        doc.add_heading("Tài liệu ôn tập", level=1)

        # Thêm nội dung từng dòng
        for line in content.split("\n"):
            doc.add_paragraph(line)

        # Xuất ra file Word trong bộ nhớ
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