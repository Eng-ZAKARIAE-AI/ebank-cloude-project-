package ma.ebank.banking.dto;

import java.util.UUID;

public record TransferResponse(UUID reference, String source, String destination, long amountCents,
                               String description) {}
