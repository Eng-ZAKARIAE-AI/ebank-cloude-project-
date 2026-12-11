package ma.ebank.banking.repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import ma.ebank.banking.dto.OperationResponse;
import ma.ebank.banking.dto.TransferResponse;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TransferRepository {
    private final JdbcClient jdbc;

    TransferRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void lockRequest(String owner, UUID requestKey) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))")
                .param("key", owner + ":" + requestKey).query((row, index) -> true).single();
    }

    public Optional<TransferResponse> findByRequest(String owner, UUID requestKey) {
        return jdbc.sql("""
                SELECT id, source, destination, amount_cents, description
                FROM transfer WHERE owner = :owner AND request_key = :key
                """).param("owner", owner).param("key", requestKey)
                .query((row, index) -> new TransferResponse(row.getObject("id", UUID.class), row.getString("source"),
                        row.getString("destination"), row.getLong("amount_cents"), row.getString("description")))
                .optional();
    }

    public List<OperationResponse> findOperations(String owner, String number) {
        String accountFilter = number == null ? "" : "AND e.account_number = :number ";
        var query = jdbc.sql("""
                SELECT t.id, t.created_at, e.amount_cents, e.account_number, t.description,
                       CASE WHEN e.amount_cents < 0 THEN t.destination ELSE t.source END AS counterparty
                FROM ledger_entry e JOIN transfer t ON t.id = e.transfer_id
                JOIN account a ON a.number = e.account_number
                WHERE a.owner = :owner
                """ + accountFilter + """
                ORDER BY t.created_at DESC, t.id DESC, e.account_number
                LIMIT 100
                """).param("owner", owner);
        if (number != null) query.param("number", number);
        return query.query((row, index) -> new OperationResponse(row.getObject("id", UUID.class),
                row.getObject("created_at", OffsetDateTime.class), row.getLong("amount_cents"),
                row.getString("counterparty"), row.getString("account_number"), row.getString("description"))).list();
    }

    public void insert(String owner, UUID requestKey, TransferResponse transfer) {
        jdbc.sql("""
                INSERT INTO transfer (id, owner, request_key, source, destination, amount_cents, description)
                VALUES (:id, :owner, :key, :source, :destination, :amount, :description)
                """).param("id", transfer.reference()).param("owner", owner).param("key", requestKey)
                .param("source", transfer.source()).param("destination", transfer.destination())
                .param("amount", transfer.amountCents()).param("description", transfer.description()).update();
        jdbc.sql("""
                INSERT INTO ledger_entry (transfer_id, account_number, amount_cents)
                VALUES (:id, :source, -:amount), (:id, :destination, :amount)
                """).param("id", transfer.reference()).param("source", transfer.source())
                .param("destination", transfer.destination()).param("amount", transfer.amountCents()).update();
    }
}
