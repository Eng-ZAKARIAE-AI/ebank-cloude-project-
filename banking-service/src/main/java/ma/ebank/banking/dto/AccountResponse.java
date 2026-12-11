package ma.ebank.banking.dto;

public record AccountResponse(String id, String number, String label, String type, String currency,
                              long balanceCents) {}
