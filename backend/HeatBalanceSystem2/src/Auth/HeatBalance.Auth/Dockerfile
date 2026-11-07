FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src

COPY ["src/Auth/HeatBalance.Auth/HeatBalance.Auth.csproj", "src/Auth/HeatBalance.Auth/"]
COPY ["src/Shared/HeatBalance.Contracts/HeatBalance.Contracts.csproj", "src/Shared/HeatBalance.Contracts/"]
RUN dotnet restore "src/Auth/HeatBalance.Auth/HeatBalance.Auth.csproj"

COPY . .
WORKDIR "/src/src/Auth/HeatBalance.Auth"
RUN dotnet build "HeatBalance.Auth.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "HeatBalance.Auth.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
RUN mkdir -p /app/App_Data && chown -R app:app /app
USER app
ENTRYPOINT ["dotnet", "HeatBalance.Auth.dll"]
