CREATE ROLE ebank_identity LOGIN PASSWORD 'identity-local-only';
CREATE ROLE ebank_banking LOGIN PASSWORD 'banking-local-only';
CREATE DATABASE identity OWNER ebank_identity;
CREATE DATABASE banking OWNER ebank_banking;
REVOKE CONNECT ON DATABASE identity FROM PUBLIC;
REVOKE CONNECT ON DATABASE banking FROM PUBLIC;
