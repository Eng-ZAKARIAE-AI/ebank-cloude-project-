from collections.abc import Mapping
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from .services import register_user, registration_conflicts


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=254, required=False)
    email = serializers.EmailField(max_length=254, required=False)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)

    def validate(self, attrs):
        if not (attrs.get("email") or attrs.get("username")):
            raise serializers.ValidationError("Renseignez un identifiant et un mot de passe.")
        return attrs


class RegistrationSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150, required=False)
    email = serializers.EmailField(max_length=254)
    full_name = serializers.CharField(max_length=150, required=False)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)
    confirm_password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True, required=False)

    def validate_username(self, value):
        username = get_user_model().normalize_username(value)
        if len(username) > 150:
            raise serializers.ValidationError("L’identifiant ne peut pas dépasser 150 caractères.")
        try:
            UnicodeUsernameValidator()(username)
        except ValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return username

    def validate_email(self, value):
        email = value.lower()
        if len(email) > 254:
            raise serializers.ValidationError("L’adresse e-mail ne peut pas dépasser 254 caractères.")
        return email

    def validate(self, attrs):
        chosen_username = attrs.get("username")
        username, email = chosen_username or "client-" + uuid4().hex, attrs["email"]
        errors = registration_conflicts(username, email)
        confirmation = attrs.get("confirm_password")
        if not chosen_username and not attrs.get("full_name"):
            errors["full_name"] = ["Renseignez votre nom complet."]
        if confirmation is None and chosen_username and not attrs.get("full_name"):
            errors["confirm_password"] = ["Confirmez votre mot de passe."]
        elif confirmation is not None and attrs["password"] != confirmation:
            errors["confirm_password"] = ["Les mots de passe ne correspondent pas."]
        first_name, _, last_name = attrs.get("full_name", "").partition(" ")
        attrs.update(username=username, first_name=first_name, last_name=last_name.strip())
        try:
            validate_password(attrs["password"], user=get_user_model()(
                username=username, email=email, first_name=attrs["first_name"], last_name=attrs["last_name"],
            ))
        except ValidationError as error:
            errors["password"] = error.messages
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def create(self, validated_data):
        return register_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
        )


class RefreshSerializer(TokenRefreshSerializer):
    def to_internal_value(self, data):
        fields = data if isinstance(data, Mapping) else {}
        return super().to_internal_value({"refresh": fields.get("refresh_token", fields.get("refresh"))})


class UserSerializer(serializers.Serializer):
    id = serializers.IntegerField(source="pk", read_only=True)
    user_id = serializers.CharField(source="username", read_only=True)
    username = serializers.CharField(read_only=True)
    email = serializers.EmailField(read_only=True)
    full_name = serializers.CharField(source="get_full_name", read_only=True)
