FROM mcr.microsoft.com/dotnet/aspnet:10.0-preview AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0-preview AS build
WORKDIR /src
COPY ["src/Services/HeatBalance.AnalyticsService/HeatBalance.AnalyticsService.csproj", "src/Services/HeatBalance.AnalyticsService/"]
COPY ["src/Shared/HeatBalance.Contracts/HeatBalance.Contracts.csproj", "src/Shared/HeatBalance.Contracts/"]
COPY ["src/Shared/HeatBalance.ServiceDefaults/HeatBalance.ServiceDefaults.csproj", "src/Shared/HeatBalance.ServiceDefaults/"]
COPY ["HeatBalance.Math/HeatBalance.Math.csproj", "HeatBalance.Math/"]
RUN dotnet restore "src/Services/HeatBalance.AnalyticsService/HeatBalance.AnalyticsService.csproj"
COPY . .
WORKDIR "/src/src/Services/HeatBalance.AnalyticsService"
RUN dotnet build "HeatBalance.AnalyticsService.csproj" -c Release -o /app/build

FROM build AS publish
RUN dotnet publish "HeatBalance.AnalyticsService.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
USER app
ENTRYPOINT ["dotnet", "HeatBalance.AnalyticsService.dll"]
