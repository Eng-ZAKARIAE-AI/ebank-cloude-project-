package ma.ebank.banking.exception;

public class BankingException extends RuntimeException {
    public enum Kind { BAD_REQUEST, FORBIDDEN, NOT_FOUND, CONFLICT }

    private final Kind kind;

    public BankingException(Kind kind, String detail) {
        super(detail);
        this.kind = kind;
    }

    public Kind kind() {
        return kind;
    }
}
