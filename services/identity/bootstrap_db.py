import os

import psycopg
from psycopg import sql

connection_options = {
    "host": os.environ["PGHOST"],
    "user": os.environ["PGUSER"],
    "password": os.environ["PGPASSWORD"],
    "sslmode": "verify-full",
    "sslrootcert": "/etc/ssl/certs/ca-certificates.crt",
    "connect_timeout": 10,
    "autocommit": True,
}

with psycopg.connect(dbname="postgres", **connection_options) as admin:
    for database in ("identity", "banking"):
        role = "ebank_" + database
        role_name = sql.Identifier(role)
        database_name = sql.Identifier(database)
        password = sql.Literal(os.environ[database.upper() + "_DB_PASSWORD"])
        if not admin.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (role,)).fetchone():
            admin.execute(sql.SQL("CREATE ROLE {} LOGIN PASSWORD {}").format(role_name, password))
        if not admin.execute("SELECT 1 FROM pg_database WHERE datname = %s", (database,)).fetchone():
            admin.execute(sql.SQL("CREATE DATABASE {}").format(database_name))
        admin.execute(sql.SQL("REVOKE CONNECT ON DATABASE {} FROM PUBLIC").format(database_name))
        admin.execute(sql.SQL("GRANT CONNECT ON DATABASE {} TO {}").format(database_name, role_name))
        with psycopg.connect(dbname=database, **connection_options) as db:
            db.execute(sql.SQL("GRANT USAGE, CREATE ON SCHEMA public TO {}").format(role_name))
