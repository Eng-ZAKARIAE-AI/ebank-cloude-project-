package ma.ebank.banking;

import java.util.Arrays;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class BankingApplication {
    public static void main(String[] args) {
        var context = SpringApplication.run(BankingApplication.class, args);
        if (Arrays.asList(args).contains("--migrate-only")) {
            System.exit(SpringApplication.exit(context));
        }
    }
}
