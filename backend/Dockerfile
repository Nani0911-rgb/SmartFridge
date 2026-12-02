FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

COPY SmartFridge.Api.csproj ./
RUN dotnet restore

COPY . ./
RUN dotnet publish SmartFridge.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
EXPOSE 8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "SmartFridge.Api.dll"]