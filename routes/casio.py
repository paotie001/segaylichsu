from flask import render_template, request, jsonify
from sympy import symbols, Eq, solve, simplify, SympifyError
from FlaskWebHocTap import app


@app.route('/casio')
def casio():
    return render_template(
        'views/casio_view.html',
        title='Máy tính Casio'
    )


@app.route('/solve_equation', methods=['POST'])
def solve_equation():
    """
    Giải phương trình đại số theo biến x.
    Body JSON: { "expression": "2x+1=5" }
    Trả về:   { "success": true, "results": ["2"] }
              { "success": false, "error": "..." }
    """
    data = request.json or {}
    expr_str = data.get('expression', '').strip()

    # --- Input validation ---
    if not expr_str:
        return jsonify({"success": False, "error": "Biểu thức không được để trống."})
    if len(expr_str) > 500:
        return jsonify({"success": False, "error": "Biểu thức quá dài (tối đa 500 ký tự)."})

    try:
        x = symbols('x')

        # Chuyển ^ → ** và x(...) → x*(...) ngầm định
        processed = (
            expr_str
            .replace('^', '**')
            .replace(')(', ')*(')   # 2)(x → 2)*(x
        )

        if '=' in processed:
            parts = processed.split('=', 1)
            lhs_str, rhs_str = parts[0].strip(), parts[1].strip()
            equation = Eq(simplify(lhs_str), simplify(rhs_str))
        else:
            # Xem như expr = 0
            equation = Eq(simplify(processed), 0)

        solutions = solve(equation, x)

        # Lọc nghiệm thực và chuyển sang chuỗi
        results = []
        for s in solutions:
            try:
                # Thử đánh giá số — lọc nghiệm phức ẩn
                val = complex(s)
                if abs(val.imag) < 1e-10:
                    results.append(str(s))
                else:
                    results.append(str(s))   # giữ lại nghiệm phức nếu có
            except Exception:
                results.append(str(s))

        return jsonify({"success": True, "results": results})

    except SympifyError as e:
        return jsonify({"success": False, "error": "Cú pháp không hợp lệ: " + str(e)})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})
