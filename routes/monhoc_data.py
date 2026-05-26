from FlaskWebHocTap import db

# Bảng môn học
class Monhoc(db.Model):
    __tablename__ = 'tb_monhoc'
    idMonhoc = db.Column(db.Integer, primary_key=True, autoincrement=True)    
    tenMonhoc = db.Column(db.String(50), nullable=False)

    def to_dict(self):
        return {
            'idMonhoc': self.idMonhoc,
            'tenMonhoc': self.tenMonhoc,
        }