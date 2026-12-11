package ma.ebank.banking.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record TransferRequest(
        @JsonAlias("source") @NotNull @Pattern(regexp = "EB-[0-9]{6,19}") String fromAccountId,
        @JsonAlias("destination") @NotNull @Pattern(regexp = "EB-[0-9]{6,19}") String toAccountNumber,
        @Positive @DecimalMax("1000000") @Digits(integer = 7, fraction = 2) BigDecimal amount,
        @Positive @Max(100_000_000) Long amountCents,
        @Size(max = 140) String description) {}
