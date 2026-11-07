FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src

COPY ["src/Gateway/HeatBalance.Gateway/HeatBalance.Gateway.csproj", "src/Gateway/HeatBalance.Gateway/"]
RUN dotnet restore "src/Gateway/HeatBalance.Gateway/HeatBalance.Gateway.csproj"

COPY . .
WORKDIR "/src/src/Gateway/HeatBalance.Gateway"
RUN dotnet build "HeatBalance.Gateway.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "HeatBalance.Gateway.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
USER app
ENTRYPOINT ["dotnet", "HeatBalance.Gateway.dll"]
