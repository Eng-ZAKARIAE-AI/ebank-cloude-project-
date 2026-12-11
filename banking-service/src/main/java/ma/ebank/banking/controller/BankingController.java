package ma.ebank.banking.controller;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import ma.ebank.banking.dto.AccountResponse;
import ma.ebank.banking.dto.CreateAccountRequest;
import ma.ebank.banking.dto.OperationResponse;
import ma.ebank.banking.dto.TransferRequest;
import ma.ebank.banking.dto.TransferResponse;
import ma.ebank.banking.exception.BankingException;
import ma.ebank.banking.exception.BankingException.Kind;
import ma.ebank.banking.service.BankingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class BankingController {
    private final BankingService banking;

    BankingController(BankingService banking) {
        this.banking = banking;
    }

    @GetMapping("/accounts")
    List<AccountResponse> accounts(@AuthenticationPrincipal Jwt jwt) {
        return banking.getAccounts(owner(jwt));
    }

    @PostMapping("/accounts")
    ResponseEntity<AccountResponse> createAccount(@AuthenticationPrincipal Jwt jwt,
                                                   @Valid @RequestBody CreateAccountRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(banking.createAccount(owner(jwt), request.type()));
    }

    @GetMapping("/accounts/{number}/operations")
    List<OperationResponse> operations(@AuthenticationPrincipal Jwt jwt, @PathVariable String number) {
        return banking.getOperations(owner(jwt), number);
    }

    @GetMapping("/transfers")
    List<OperationResponse> history(@AuthenticationPrincipal Jwt jwt) {
        return banking.getHistory(owner(jwt));
    }

    @PostMapping("/transfers")
    TransferResponse transfer(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TransferRequest request,
                              @RequestHeader(value = "Idempotency-Key", required = false) UUID requestKey) {
        if ((request.amount() == null) == (request.amountCents() == null)) {
            throw new BankingException(Kind.BAD_REQUEST, "Renseignez un seul montant.");
        }
        long cents = request.amount() == null ? request.amountCents() : request.amount().movePointRight(2).longValueExact();
        return banking.transfer(owner(jwt), requestKey == null ? UUID.randomUUID() : requestKey,
                request.fromAccountId(), request.toAccountNumber(), cents,
                request.description() == null ? "" : request.description().strip());
    }

    private String owner(Jwt jwt) {
        String userId = jwt.getClaimAsString("user_id");
        return userId == null ? jwt.getSubject() : userId;
    }
}
