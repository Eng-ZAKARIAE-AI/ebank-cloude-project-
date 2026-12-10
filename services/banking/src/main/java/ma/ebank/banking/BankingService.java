package ma.ebank.banking;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class BankingService {
    record AccountView(String number, String label, long balanceCents) {}
    record Operation(UUID reference, OffsetDateTime date, long amountCents, String counterparty) {}
    record Receipt(UUID reference, String source, String destination, long amountCents) {}

    private final AccountRepository accounts;
    private final JdbcClient jdbc;

    BankingService(AccountRepository accounts, JdbcClient jdbc) {
        this.accounts = accounts;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    List<AccountView> getAccounts(String owner) {
        return accounts.findAllByOwnerOrderByNumber(owner).stream()
                .map(account -> new AccountView(account.number, account.label, account.balanceCents)).toList();
    }

    @Transactional(readOnly = true)
    List<Operation> getOperations(String owner, String number) {
        var account = accounts.findById(number).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte introuvable."));
        requireOwner(account, owner);
        return jdbc.sql("""
                SELECT t.id, t.created_at, e.amount_cents,
                       CASE WHEN e.amount_cents < 0 THEN t.destination ELSE t.source END AS counterparty
                FROM ledger_entry e JOIN transfer t ON t.id = e.transfer_id
                WHERE e.account_number = :number
                ORDER BY t.created_at DESC, t.id DESC
                LIMIT 100
                """).param("number", number)
                .query((row, index) -> new Operation(row.getObject("id", UUID.class),
                        row.getObject("created_at", OffsetDateTime.class), row.getLong("amount_cents"),
                        row.getString("counterparty"))).list();
    }

    @Transactional
    Receipt transfer(String owner, UUID requestKey, String source, String destination, long amount) {
        // Serialize retries before reading the idempotency record or acquiring account locks.
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))")
                .param("key", owner + ":" + requestKey).query((row, index) -> true).single();
        var previous = jdbc.sql("""
                SELECT id, source, destination, amount_cents
                FROM transfer WHERE owner = :owner AND request_key = :key
                """).param("owner", owner).param("key", requestKey)
                .query((row, index) -> new Receipt(row.getObject("id", UUID.class), row.getString("source"),
                        row.getString("destination"), row.getLong("amount_cents"))).optional();
        if (previous.isPresent()) {
            var receipt = previous.get();
            if (!receipt.source.equals(source) || !receipt.destination.equals(destination)
                    || receipt.amountCents != amount) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette référence appartient à un autre virement.");
            }
            return receipt;
        }
        if (source.equals(destination)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choisissez deux comptes différents.");
        }
        var locked = accounts.lockAccounts(List.of(source, destination));
        var debit = locked.stream().filter(account -> account.number.equals(source)).findFirst().orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte à débiter introuvable."));
        requireOwner(debit, owner);
        var credit = locked.stream().filter(account -> account.number.equals(destination)).findFirst().orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compte bénéficiaire introuvable."));
        if (debit.balanceCents < amount) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Solde insuffisant.");
        }

        debit.balanceCents -= amount;
        credit.balanceCents += amount;
        var reference = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO transfer (id, owner, request_key, source, destination, amount_cents)
                VALUES (:id, :owner, :key, :source, :destination, :amount)
                """).param("id", reference).param("owner", owner).param("key", requestKey)
                .param("source", source).param("destination", destination).param("amount", amount).update();
        jdbc.sql("""
                INSERT INTO ledger_entry (transfer_id, account_number, amount_cents)
                VALUES (:id, :source, -:amount), (:id, :destination, :amount)
                """).param("id", reference).param("source", source)
                .param("destination", destination).param("amount", amount).update();
        return new Receipt(reference, source, destination, amount);
    }

    private void requireOwner(Account account, String owner) {
        if (!account.owner.equals(owner)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès à ce compte interdit.");
        }
    }
}
