CREATE SEQUENCE account_number_seq START WITH 300001;

ALTER TABLE account ADD COLUMN account_type varchar(8) NOT NULL DEFAULT 'CHECKING';
ALTER TABLE account ADD CONSTRAINT account_type_valid CHECK (account_type IN ('CHECKING', 'SAVINGS'));
UPDATE account SET account_type = 'SAVINGS' WHERE number = 'EB-100002';

ALTER TABLE transfer ADD COLUMN description varchar(140) NOT NULL DEFAULT '';
