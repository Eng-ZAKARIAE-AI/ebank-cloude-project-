from django.contrib.auth import authenticate, get_user_model
from django.db import DatabaseError
from django.http import JsonResponse
from django.urls import path
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import AccessToken


class Credentials(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


@api_view(["POST"])
def login(request):
    credentials = Credentials(data=request.data)
    if not credentials.is_valid():
        return Response({"detail": "Renseignez un identifiant et un mot de passe."}, status=400)
    user = authenticate(request=request, **credentials.validated_data)
    if user is None:
        return Response({"detail": "Identifiant ou mot de passe incorrect."}, status=401)
    token = AccessToken.for_user(user)
    response = Response({"access": str(token), "name": user.get_short_name() or user.username})
    response["Cache-Control"] = "no-store"
    return response


def health(request):
    try:
        get_user_model().objects.exists()
    except DatabaseError:
        return JsonResponse({"status": "DOWN"}, status=503)
    return JsonResponse({"status": "UP"})


urlpatterns = [
    path("api/auth/login", login),
    path("api/auth/health", health),
]
