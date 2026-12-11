import os
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

directory = Path(os.environ.get("KEY_DIR", "/keys"))
directory.mkdir(parents=True, exist_ok=True)
private_path = directory / "private.pem"
if private_path.exists():
    key = serialization.load_pem_private_key(private_path.read_bytes(), password=None)
else:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    with os.fdopen(os.open(private_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as stream:
        stream.write(key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        ))
if hasattr(os, "chown") and os.getuid() == 0:
    os.chown(private_path, 1000, 1000)

public_key = key.public_key().public_bytes(
    serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
)
public_directory = Path(os.environ.get("PUBLIC_KEY_DIR", directory))
public_directory.mkdir(parents=True, exist_ok=True)
(public_directory / "public.pem").write_bytes(public_key)
