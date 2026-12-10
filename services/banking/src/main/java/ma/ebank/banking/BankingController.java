package ma.ebank.banking;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class BankingController {
    record TransferRequest(
            @NotNull @Pattern(regexp = "EB-[0-9]{6}") String source,
            @NotNull @Pattern(regexp = "EB-[0-9]{6}") String destination,
            @NotNull @Positive @Max(100_000_000) Long amountCents) {}

    private final BankingService banking;

    BankingController(BankingService banking) {
        this.banking = banking;
    }

    @GetMapping("/accounts")
    List<BankingService.AccountView> accounts(@AuthenticationPrincipal Jwt jwt) {
        return banking.getAccounts(jwt.getSubject());
    }

    @GetMapping("/accounts/{number}/operations")
    List<BankingService.Operation> operations(@AuthenticationPrincipal Jwt jwt, @PathVariable String number) {
        return banking.getOperations(jwt.getSubject(), number);
    }

    @PostMapping("/transfers")
    BankingService.Receipt transfer(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TransferRequest request,
                                    @RequestHeader("Idempotency-Key") UUID requestKey) {
        return banking.transfer(jwt.getSubject(), requestKey, request.source(), request.destination(),
                request.amountCents());
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> knownError(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("detail", error.getReason()));
    }
}
