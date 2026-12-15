# ---- Build ----
FROM maven:3-eclipse-temurin-27 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

# ---- Runtime ----
FROM eclipse-temurin:27-jre
WORKDIR /app
RUN useradd --system --uid 1001 app && mkdir -p /app/data && chown app /app/data
COPY --from=build /src/target/*.jar app.jar
USER app
EXPOSE 8080
VOLUME /app/data
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
