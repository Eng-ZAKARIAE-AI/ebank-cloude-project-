package ma.ebank.banking.controller;

import java.util.Map;
import ma.ebank.banking.exception.BankingException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = BankingController.class)
class BankingExceptionHandler {
    @ExceptionHandler(BankingException.class)
    ResponseEntity<Map<String, String>> handle(BankingException error) {
        HttpStatus status = switch (error.kind()) {
            case BAD_REQUEST -> HttpStatus.BAD_REQUEST;
            case FORBIDDEN -> HttpStatus.FORBIDDEN;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case CONFLICT -> HttpStatus.CONFLICT;
        };
        return ResponseEntity.status(status).body(Map.of("detail", error.getMessage()));
    }
}
