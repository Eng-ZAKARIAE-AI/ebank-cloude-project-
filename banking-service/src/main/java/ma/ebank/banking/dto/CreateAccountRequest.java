package ma.ebank.banking.dto;

import jakarta.validation.constraints.NotNull;
import ma.ebank.banking.entity.AccountType;

public record CreateAccountRequest(@NotNull AccountType type) {}
