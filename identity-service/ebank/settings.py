import os
from datetime import timedelta
from pathlib import Path
from cryptography.hazmat.primitives import serialization

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,identity,identity-service").split(",")
ROOT_URLCONF = "ebank.urls"
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "rest_framework",
    "ebank",
]
MIDDLEWARE = ["django.middleware.security.SecurityMiddleware", "django.middleware.common.CommonMiddleware"]
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": os.environ["PGHOST"],
        "PORT": os.environ.get("PGPORT", "5432"),
        "NAME": os.environ.get("PGDATABASE", "identity"),
        "USER": os.environ["PGUSER"],
        "PASSWORD": os.environ["PGPASSWORD"],
        "OPTIONS": {
            "sslmode": os.environ.get("PGSSLMODE", "disable"),
            "connect_timeout": 5,
        },
    }
}
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (),
    "DEFAULT_RENDERER_CLASSES": ("rest_framework.renderers.JSONRenderer",),
}
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
signing_key = os.environ.get("JWT_PRIVATE_KEY")
if not signing_key:
    signing_key = Path(os.environ["JWT_PRIVATE_KEY_FILE"]).read_text()
JWT_PUBLIC_KEY = serialization.load_pem_private_key(signing_key.encode(), password=None).public_key()

SIMPLE_JWT = {
    "ALGORITHM": "RS256",
    "SIGNING_KEY": signing_key,
    "VERIFYING_KEY": JWT_PUBLIC_KEY.public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode(),
    "ISSUER": "ebank-identity",
    "AUDIENCE": "ebank-banking",
    "USER_ID_FIELD": "username",
    "USER_ID_CLAIM": "user_id",
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
}
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
