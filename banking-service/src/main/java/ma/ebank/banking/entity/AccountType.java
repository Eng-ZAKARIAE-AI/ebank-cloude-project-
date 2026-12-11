package ma.ebank.banking.entity;

public enum AccountType {
    CHECKING("Compte courant"),
    SAVINGS("Compte épargne");

    private final String label;

    AccountType(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
