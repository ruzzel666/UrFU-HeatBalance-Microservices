FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src

COPY ["src/Services/HeatBalance.ElectricKilnService/HeatBalance.ElectricKilnService.csproj", "src/Services/HeatBalance.ElectricKilnService/"]
COPY ["HeatBalance.Math/HeatBalance.Math.csproj", "HeatBalance.Math/"]
COPY ["src/Shared/HeatBalance.Contracts/HeatBalance.Contracts.csproj", "src/Shared/HeatBalance.Contracts/"]
COPY ["src/Shared/HeatBalance.ServiceDefaults/HeatBalance.ServiceDefaults.csproj", "src/Shared/HeatBalance.ServiceDefaults/"]
RUN dotnet restore "src/Services/HeatBalance.ElectricKilnService/HeatBalance.ElectricKilnService.csproj"

COPY . .
WORKDIR "/src/src/Services/HeatBalance.ElectricKilnService"
RUN dotnet build "HeatBalance.ElectricKilnService.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "HeatBalance.ElectricKilnService.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
USER app
ENTRYPOINT ["dotnet", "HeatBalance.ElectricKilnService.dll"]
