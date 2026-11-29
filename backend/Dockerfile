FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /workspace

COPY pom.xml ./
COPY app/pom.xml app/pom.xml
COPY routing-engine/pom.xml routing-engine/pom.xml
RUN mvn --batch-mode --no-transfer-progress dependency:go-offline

COPY app app
COPY routing-engine routing-engine
RUN mvn --batch-mode --no-transfer-progress --projects app --also-make package -DskipTests

FROM eclipse-temurin:21-jre-jammy

RUN groupadd --system nexus && useradd --system --gid nexus --create-home nexus

WORKDIR /app
COPY --from=build --chown=nexus:nexus /workspace/app/target/app-0.0.1-SNAPSHOT.jar app.jar

USER nexus

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
