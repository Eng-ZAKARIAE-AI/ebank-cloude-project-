from django.http import JsonResponse
from django.utils.translation import override
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.exceptions import ParseError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError

from . import services
from .serializers import LoginSerializer, RefreshSerializer, RegistrationSerializer, UserSerializer


@api_view(["POST"])
def login(request):
    serializer = LoginSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {"detail": "Renseignez un identifiant et un mot de passe."}, status=status.HTTP_400_BAD_REQUEST,
        )
    user = services.authenticate_user(request, **serializer.validated_data)
    if user is None:
        return Response({"detail": "Identifiant ou mot de passe incorrect."}, status=status.HTTP_401_UNAUTHORIZED)

    access_token, refresh_token = services.issue_tokens(user)
    return Response({
        "access_token": access_token,
        "refresh_token": refresh_token,
        "access": access_token,
        "name": user.get_short_name() or user.username,
    }, headers={"Cache-Control": "no-store"})


@api_view(["POST"])
def register(request):
    with override("fr"):
        try:
            serializer = RegistrationSerializer(data=request.data)
        except ParseError:
            return Response({"detail": "Le formulaire envoyé est invalide."}, status=status.HTTP_400_BAD_REQUEST)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = serializer.save()
    except services.RegistrationConflict as error:
        return Response(error.errors, status=status.HTTP_400_BAD_REQUEST)

    return Response(
        UserSerializer(user).data,
        status=status.HTTP_201_CREATED,
        headers={"Cache-Control": "no-store"},
    )


@api_view(["POST"])
def refresh(request):
    serializer = RefreshSerializer(data=request.data)
    try:
        if not serializer.is_valid():
            return Response(
                {"detail": "Renseignez un jeton de renouvellement."}, status=status.HTTP_400_BAD_REQUEST,
            )
    except TokenError:
        return Response(
            {"detail": "Jeton de renouvellement invalide ou expiré."}, status=status.HTTP_401_UNAUTHORIZED,
        )
    return Response({"access_token": serializer.validated_data["access"]}, headers={"Cache-Control": "no-store"})


@api_view(["GET"])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data, headers={"Cache-Control": "no-store"})


def jwks(request):
    return JsonResponse(services.public_jwks())


def health(request):
    if not services.database_ready():
        return JsonResponse({"status": "DOWN"}, status=503)
    return JsonResponse({"status": "UP"})
