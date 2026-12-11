from django.urls import path, re_path

from . import views


urlpatterns = [
    path("api/auth/login", views.login),
    re_path(r"^api/auth/register/?$", views.register, name="register"),
    path("api/auth/refresh", views.refresh),
    path("api/auth/me", views.me),
    path("api/auth/jwks", views.jwks),
    path("api/auth/health", views.health),
]
