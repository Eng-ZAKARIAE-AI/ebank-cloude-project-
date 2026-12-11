FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B verify

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/banking.jar /app/banking.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/banking.jar"]
