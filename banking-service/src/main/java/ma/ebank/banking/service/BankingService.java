package ma.ebank.banking.service;

import java.util.List;
import java.util.Locale;
import java.util.UUID;
import ma.ebank.banking.dto.AccountResponse;
import ma.ebank.banking.dto.OperationResponse;
import ma.ebank.banking.dto.TransferResponse;
import ma.ebank.banking.entity.Account;
import ma.ebank.banking.entity.AccountType;
import ma.ebank.banking.exception.BankingException;
import ma.ebank.banking.exception.BankingException.Kind;
import ma.ebank.banking.repository.AccountProvisioningRepository;
import ma.ebank.banking.repository.AccountRepository;
import ma.ebank.banking.repository.TransferRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BankingService {
    private static final long WELCOME_BALANCE_CENTS = 100_000;
    private static final String CURRENCY = "MAD";

    private final AccountRepository accounts;
    private final AccountProvisioningRepository provisioning;
    private final TransferRepository transfers;

    BankingService(AccountRepository accounts, AccountProvisioningRepository provisioning, TransferRepository transfers) {
        this.accounts = accounts;
        this.provisioning = provisioning;
        this.transfers = transfers;
    }

    @Transactional
    public List<AccountResponse> getAccounts(String owner) {
        provisioning.lockOwner(owner);
        var existing = accounts.findAllByOwnerOrderByNumber(owner);
        if (existing.isEmpty()) {
            return List.of(openAccount(owner, AccountType.CHECKING, WELCOME_BALANCE_CENTS));
        }
        return existing.stream().map(account -> new AccountResponse(account.getNumber(), account.getNumber(),
                account.getLabel(), account.getType(), CURRENCY, account.getBalanceCents())).toList();
    }

    @Transactional
    public AccountResponse createAccount(String owner, AccountType type) {
        provisioning.lockOwner(owner);
        if (accounts.findAllByOwnerOrderByNumber(owner).isEmpty()) {
            openAccount(owner, AccountType.CHECKING, WELCOME_BALANCE_CENTS);
        }
        return openAccount(owner, type, 0);
    }

    @Transactional(readOnly = true)
    public List<OperationResponse> getOperations(String owner, String number) {
        var account = accounts.findById(number).orElseThrow(
                () -> new BankingException(Kind.NOT_FOUND, "Compte introuvable."));
        requireOwner(account, owner);
        return transfers.findOperations(owner, number);
    }

    @Transactional(readOnly = true)
    public List<OperationResponse> getHistory(String owner) {
        return transfers.findOperations(owner, null);
    }

    @Transactional
    public TransferResponse transfer(String owner, UUID requestKey, String source, String destination,
                                     long amount, String description) {
        // Serialize retries before reading the idempotency record or acquiring account locks.
        transfers.lockRequest(owner, requestKey);
        var previous = transfers.findByRequest(owner, requestKey);
        if (previous.isPresent()) {
            var receipt = previous.get();
            if (!receipt.source().equals(source) || !receipt.destination().equals(destination)
                    || receipt.amountCents() != amount || !receipt.description().equals(description)) {
                throw new BankingException(Kind.CONFLICT, "Cette référence appartient à un autre virement.");
            }
            return receipt;
        }
        if (source.equals(destination)) {
            throw new BankingException(Kind.BAD_REQUEST, "Choisissez deux comptes différents.");
        }

        var locked = accounts.lockAccounts(List.of(source, destination));
        var debit = locked.stream().filter(account -> account.getNumber().equals(source)).findFirst().orElseThrow(
                () -> new BankingException(Kind.NOT_FOUND, "Compte à débiter introuvable."));
        requireOwner(debit, owner);
        var credit = locked.stream().filter(account -> account.getNumber().equals(destination)).findFirst().orElseThrow(
                () -> new BankingException(Kind.NOT_FOUND, "Compte bénéficiaire introuvable."));
        if (debit.getBalanceCents() < amount) {
            throw new BankingException(Kind.CONFLICT, "Solde insuffisant.");
        }

        debit.debit(amount);
        credit.credit(amount);
        var receipt = new TransferResponse(UUID.randomUUID(), source, destination, amount, description);
        transfers.insert(owner, requestKey, receipt);
        return receipt;
    }

    private AccountResponse openAccount(String owner, AccountType type, long balance) {
        String number = String.format(Locale.ROOT, "EB-%06d", provisioning.nextAccountSequence());
        provisioning.insert(number, owner, type, balance);
        return new AccountResponse(number, number, type.label(), type.name(), CURRENCY, balance);
    }

    private void requireOwner(Account account, String owner) {
        if (!account.getOwner().equals(owner)) {
            throw new BankingException(Kind.FORBIDDEN, "Accès à ce compte interdit.");
        }
    }
}
