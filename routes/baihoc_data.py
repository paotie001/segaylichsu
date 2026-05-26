from FlaskWebHocTap import db

# Bảng bài học
class Baihoc(db.Model):
    __tablename__ = 'tb_baihoc'
    idBaihoc = db.Column(db.Integer, primary_key=True, autoincrement=True)    
    idKhoi = db.Column(db.Integer, nullable=True)
    idMonhoc = db.Column(db.Integer, nullable=True)
    tenBaihoc = db.Column(db.String(200), nullable=True)

    def to_dict(self):
        return {
            'idBaihoc': self.idBaihoc,
            'idKhoi': self.idKhoi,
            'idMonhoc': self.idMonhoc,
            'tenBaihoc': self.tenBaihoc
        }