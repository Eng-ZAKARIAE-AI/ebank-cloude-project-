package ma.ebank.banking.repository;

import ma.ebank.banking.entity.AccountType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AccountProvisioningRepository {
    private final JdbcClient jdbc;

    AccountProvisioningRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void lockOwner(String owner) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:key, 1))")
                .param("key", owner).query((row, index) -> true).single();
    }

    public long nextAccountSequence() {
        return jdbc.sql("SELECT nextval('account_number_seq')").query(Long.class).single();
    }

    public void insert(String number, String owner, AccountType type, long balanceCents) {
        jdbc.sql("""
                INSERT INTO account (number, owner, label, balance_cents, account_type)
                VALUES (:number, :owner, :label, :balance, :type)
                """).param("number", number).param("owner", owner).param("label", type.label())
                .param("balance", balanceCents).param("type", type.name()).update();
    }
}
