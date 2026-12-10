import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


class Command(BaseCommand):
    help = "Crée les utilisateurs correspondants aux comptes de démonstration."

    @transaction.atomic
    def handle(self, *args, **options):
        password = os.environ.get("DEMO_PASSWORD")
        if not password:
            raise CommandError("DEMO_PASSWORD doit être renseigné.")

        for username, first_name in (("salma", "Salma"), ("amine", "Amine")):
            user, _ = get_user_model().objects.get_or_create(
                username=username, defaults={"first_name": first_name}
            )
            if not user.check_password(password):
                user.set_password(password)
                user.save(update_fields=["password"])
