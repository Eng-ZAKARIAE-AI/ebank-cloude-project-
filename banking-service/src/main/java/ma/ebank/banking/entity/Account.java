package ma.ebank.banking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "account")
public class Account {
    @Id
    private String number;
    private String owner;
    private String label;
    @Column(name = "account_type")
    private String type;
    @Column(name = "balance_cents")
    private long balanceCents;

    protected Account() {}

    public String getNumber() {
        return number;
    }

    public String getOwner() {
        return owner;
    }

    public String getLabel() {
        return label;
    }

    public String getType() {
        return type;
    }

    public long getBalanceCents() {
        return balanceCents;
    }

    public void debit(long amountCents) {
        balanceCents -= amountCents;
    }

    public void credit(long amountCents) {
        balanceCents += amountCents;
    }
}
