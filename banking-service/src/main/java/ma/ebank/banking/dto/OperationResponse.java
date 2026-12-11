package ma.ebank.banking.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record OperationResponse(UUID reference, OffsetDateTime date, long amountCents, String counterparty,
                                String accountNumber, String description) {}
