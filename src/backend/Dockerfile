FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
WORKDIR /src

COPY Dagile.Domain/Dagile.Domain.csproj Dagile.Domain/
COPY Dagile.Application/Dagile.Application.csproj Dagile.Application/
COPY Dagile.Infrastructure/Dagile.Infrastructure.csproj Dagile.Infrastructure/
COPY Dagile.Api/Dagile.Api.csproj Dagile.Api/
RUN dotnet restore Dagile.Api/Dagile.Api.csproj

COPY . .
RUN dotnet publish Dagile.Api/Dagile.Api.csproj \
    -c Release \
    -o /app/publish \
    --no-restore \
    /p:UseAppHost=false \
    /p:DebugType=None \
    /p:DebugSymbols=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS runtime
WORKDIR /app

# Turkish culture ("tr-TR") requires ICU data in Alpine images.
RUN apk add --no-cache icu-libs icu-data-full tzdata

ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=false \
    DOTNET_EnableDiagnostics=0 \
    DOTNET_GCHeapHardLimit=0x8000000

COPY --from=build /app/publish .
USER $APP_UID

EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=15s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/health/ready >/dev/null || exit 1

ENTRYPOINT ["dotnet", "Dagile.Api.dll"]
