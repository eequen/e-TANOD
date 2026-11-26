# e-TANOD backend API — container image for Render (works on any Docker host).
# Build context is this directory (backend-api/).
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY backend-api.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_ENVIRONMENT=Production
# Render assigns each service a random $PORT; the shell form of CMD expands
# it at container start (Kestrel must bind there or the health check fails).
CMD dotnet backend-api.dll --urls http://0.0.0.0:${PORT:-5123}
