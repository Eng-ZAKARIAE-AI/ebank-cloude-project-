package ma.ebank.banking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "account")
class Account {
    @Id
    String number;
    String owner;
    String label;
    @Column(name = "balance_cents")
    long balanceCents;

    protected Account() {}
}
