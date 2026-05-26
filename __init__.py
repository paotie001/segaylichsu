from flask import Flask
import os
from dotenv import load_dotenv
from flask_sqlalchemy import SQLAlchemy

app = Flask(__name__)
load_dotenv()

app.secret_key = os.getenv("SECRET_KEY", "*Hoctap*")

db_config = {
    'host': os.getenv("DB_HOST"),
    'user': os.getenv("DB_USER"),
    'password': os.getenv("DB_PASSWORD"),
    'database': os.getenv("DB_NAME")
}

# Kết nối MySQL qua SQLAlchemy
app.config['SQLALCHEMY_DATABASE_URI'] = (
    f"mysql+pymysql://{db_config['user']}:{db_config['password']}@{db_config['host']}/{os.getenv('DB_NAME_DL')}"
)


db = SQLAlchemy(app)

import FlaskWebHocTap.routes
