CREATE TABLE account (
    number varchar(24) PRIMARY KEY,
    owner varchar(150) NOT NULL,
    label varchar(80) NOT NULL,
    balance_cents bigint NOT NULL CHECK (balance_cents >= 0)
);
CREATE INDEX account_owner_idx ON account(owner);

CREATE TABLE transfer (
    id uuid PRIMARY KEY,
    owner varchar(150) NOT NULL,
    request_key uuid NOT NULL,
    source varchar(24) NOT NULL REFERENCES account(number),
    destination varchar(24) NOT NULL REFERENCES account(number),
    amount_cents bigint NOT NULL CHECK (amount_cents > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (owner, request_key),
    CHECK (source <> destination)
);

CREATE TABLE ledger_entry (
    transfer_id uuid NOT NULL REFERENCES transfer(id),
    account_number varchar(24) NOT NULL REFERENCES account(number),
    amount_cents bigint NOT NULL CHECK (amount_cents <> 0),
    PRIMARY KEY (transfer_id, account_number)
);
CREATE INDEX ledger_account_idx ON ledger_entry(account_number);

INSERT INTO account (number, owner, label, balance_cents) VALUES
    ('EB-100001', 'salma', 'Compte courant', 1245000),
    ('EB-100002', 'salma', 'Compte épargne', 356000),
    ('EB-200001', 'amine', 'Compte courant', 875000);
