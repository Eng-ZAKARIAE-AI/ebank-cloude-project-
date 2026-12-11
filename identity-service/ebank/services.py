from base64 import urlsafe_b64encode

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.db import DatabaseError, IntegrityError, transaction
from django.db.models.functions import Lower
from rest_framework_simplejwt.tokens import RefreshToken


class RegistrationConflict(Exception):
    def __init__(self, errors):
        super().__init__("The username or email is already registered.")
        self.errors = errors


def registration_conflicts(username, email):
    users = get_user_model().objects
    errors = {}
    if users.filter(username=username).exists():
        errors["username"] = ["Cet identifiant est déjà utilisé."]
    if users.exclude(email="").alias(normalized_email=Lower("email")).filter(normalized_email=email).exists():
        errors["email"] = ["Cette adresse e-mail est déjà utilisée."]
    return errors


def register_user(*, username, email, password, first_name, last_name):
    try:
        with transaction.atomic():
            return get_user_model().objects.create_user(
                username=username, email=email, password=password, first_name=first_name, last_name=last_name,
            )
    except IntegrityError as error:
        # Check for a concurrent registration after the transaction has been rolled back.
        errors = registration_conflicts(username, email)
        if not errors:
            raise
        raise RegistrationConflict(errors) from error


def authenticate_user(request, *, password, username=None, email=None):
    identifier = email or username
    users = get_user_model().objects
    resolved_username = identifier
    if "@" in identifier and (email or not users.filter(username=identifier).exists()):
        resolved_username = (
            users.alias(normalized=Lower("email")).filter(normalized=identifier.lower())
            .values_list("username", flat=True).first()
        )
    return authenticate(request=request, username=resolved_username or "", password=password)


def issue_tokens(user):
    refresh_token = RefreshToken.for_user(user)
    refresh_token["sub"] = user.username
    refresh_token["email"] = user.email
    return str(refresh_token.access_token), str(refresh_token)


def public_jwks():
    def encode(number):
        return urlsafe_b64encode(number.to_bytes((number.bit_length() + 7) // 8, "big")).decode().rstrip("=")

    public_key = settings.JWT_PUBLIC_KEY.public_numbers()
    return {"keys": [{
        "kty": "RSA", "use": "sig", "alg": "RS256",
        "n": encode(public_key.n), "e": encode(public_key.e),
    }]}


def database_ready():
    try:
        get_user_model().objects.exists()
    except DatabaseError:
        return False
    return True
