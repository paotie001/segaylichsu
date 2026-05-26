import re, uuid
from flask import render_template, request, session
from FlaskWebHocTap import app, db_config
import mysql.connector

def extract_table_name(query):
    match = re.search(r'(?i)\bFROM\s+([`"]?\w+[`"]?)', query)
    return match.group(1).strip('`"') if match else None

def process_sql_query(query: str, session_code: str) -> str:
    # 1) CREATE TABLE -> CREATE TEMPORARY TABLE (prefix bảng)
    query = re.sub(
        r'(?i)(CREATE\s+TABLE\s+)(`?\w+`?)',
        lambda m: f"CREATE TEMPORARY TABLE {session_code}_{m.group(2).strip('`')}",
        query
    )

    # 2) Thu thập bảng và alias từ FROM/JOIN trên câu gốc (trước khi mutate)
    from_join_pattern = r'(?i)\b(FROM|JOIN)\s+`?(\w+)`?(?:\s+(?:AS\s+)?(\w+))?'
    mappings = []  # [(table_name, alias_or_None)]
    for m in re.finditer(from_join_pattern, query):
        tbl = m.group(2)
        alias = m.group(3)
        mappings.append((tbl, alias))

    # 3) Đổi tên bảng trong FROM/JOIN, giữ alias nếu có
    def replace_from_join(m):
        kw = m.group(1)
        tbl = m.group(2).strip('`')
        alias = m.group(3)
        out = f"{kw} {session_code}_{tbl}"
        if alias:
            out += f" {alias}"
        return out

    query = re.sub(from_join_pattern, replace_from_join, query)

    # 4) Prefix bảng trong các câu lệnh khác: INTO / UPDATE / DELETE FROM / ALTER TABLE
    query = re.sub(
        r'(?i)\b(INTO|UPDATE|ALTER\s+TABLE|DELETE\s+FROM)\s+`?(\w+)`?',
        lambda m: f"{m.group(1)} {session_code}_{m.group(2).strip('`')}",
        query
    )

    # 5) Thay thế các tham chiếu bang.cot:
    #    - Nếu bảng có alias: bang.col -> alias.col
    #    - Nếu không alias:   bang.col -> session_code_bang.col
    #    Lưu ý: chỉ thay bảng gốc, KHÔNG đụng tới alias.
    for tbl, alias in mappings:
        if alias:
            # Thay 'tbl.' bằng 'alias.' ở mọi nơi (SELECT/ON/WHERE/SET/...)
            query = re.sub(fr'\b{re.escape(tbl)}\.', f'{alias}.', query)
        else:
            query = re.sub(fr'\b{re.escape(tbl)}\.', f'{session_code}_{tbl}.', query)

    return query

@app.route('/my_sql', methods=['GET', 'POST'])
def my_sql():
    error = None
    query = ""
    original_query = ""
    table_names = []
    notifications = []
    select_results = []

    if 'session_code' not in session:
        session['session_code'] = f"session_{uuid.uuid4().hex[:8]}"
    session_code = session['session_code']

    if request.method == 'POST':
        query = request.form.get('sql_query')
        if 'query_file' in request.files:
            file = request.files['query_file']
            if file and file.filename.endswith('.txt'):
                query = file.read().decode('utf-8')

        if not query:
            error = "Vui lòng nhập câu lệnh SQL hoặc tải lên tệp chứa câu lệnh."
        else:
            try:
                conn = mysql.connector.connect(**db_config)
                cursor = conn.cursor()

                original_query = query
                original_queries = re.split(r';\s*(?=\S)', original_query)
                processed_query = process_sql_query(original_query, session_code)
                processed_queries = re.split(r';\s*(?=\S)', processed_query)

                for i, q in enumerate(processed_queries):
                    if q.strip():
                        item = {
                            'query': original_queries[i].strip(),
                            'message': None,
                            'error': None,
                            'columns': [],
                            'rows': [],
                            'table_name': None
                        }
                        try:
                            # Nếu là DROP TABLE nhưng chưa phải câu cuối -> bỏ qua
                            if re.match(r'(?i)\s*DROP\s+TABLE', original_queries[i]) and i != len(processed_queries) - 1:
                                item['message'] = "DROP TABLE được bỏ qua (chỉ thực hiện ở câu cuối)."
                                notifications.append(item)
                                continue

                            cursor.execute(q)
                            if cursor.with_rows:
                                item['columns'] = cursor.column_names
                                item['rows'] = cursor.fetchall()
                                item['table_name'] = extract_table_name(original_queries[i])
                                select_results.append(item)
                            else:
                                conn.commit()
                                item['message'] = f"{cursor.rowcount} rows affected."
                                notifications.append(item)
                        except Exception as e:
                            item['error'] = str(e)
                            notifications.append(item)

                # Lấy danh sách bảng tạm còn lại
                cursor.execute(f"SHOW TABLES LIKE '{session_code}_%'")
                table_names = [row[0].replace(f'{session_code}_', '') for row in cursor.fetchall()]

                # Cleanup: xóa tất cả bảng tạm sau khi kết thúc phiên
                try:
                    cursor.execute(f"SHOW TABLES LIKE '{session_code}_%'")
                    temp_tables = [row[0] for row in cursor.fetchall()]
                    for tbl in temp_tables:
                        cursor.execute(f"DROP TABLE IF EXISTS {tbl}")
                    conn.commit()
                    notifications.append({'query': 'CLEANUP', 'message': 'Đã xóa tất cả bảng tạm sau phiên.'})
                except Exception as e:
                    notifications.append({'query': 'CLEANUP', 'error': str(e)})

                cursor.close()
                conn.close()

            except Exception as e:
                #error = 'Lỗi thực thi SQL'
                error = f"Lỗi thực thi SQL: {str(e)}"

    return render_template(
        'views/mysql_view.html',
        title='Công cụ MySQL',
        query=original_query,
        notifications=notifications,
        select_results=select_results,
        error=error,
        table_names=table_names,
        session_code=session_code
    )