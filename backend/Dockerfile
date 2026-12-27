FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN mvn -B package
FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends curl
COPY --from=build /src/target/truckpulse-1.jar /app.jar
CMD ["java","-jar","/app.jar"]
