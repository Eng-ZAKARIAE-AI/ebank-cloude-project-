from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("auth", "0012_alter_user_first_name_max_length")]

    operations = [
        migrations.RunSQL(
            # Seeded users have blank emails. Real addresses must be unique even across concurrent requests.
            "CREATE UNIQUE INDEX ebank_auth_user_email_ci_unique ON auth_user (LOWER(email)) WHERE email <> ''",
            reverse_sql="DROP INDEX ebank_auth_user_email_ci_unique",
        ),
    ]
