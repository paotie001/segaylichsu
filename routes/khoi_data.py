from FlaskWebHocTap import db

# Bảng Khối
class Khoi(db.Model):
    __tablename__ = 'tb_khoi'
    idKhoi = db.Column(db.Integer, primary_key=True, autoincrement=False)    

    def to_dict(self):
        return {
            'idKhoi': self.idKhoi
        }