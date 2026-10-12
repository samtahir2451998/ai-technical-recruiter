# Stop the Tickets API overselling (P05-08). Built by scripts/sandbox/build-images.sh (network allowed only here).
# /opt/blackbox: prebuilt black-box tests (run as uid 10002, never load candidate code).
# /scenario: the candidate's project, restored offline-ready, copied to /work at run time.
FROM mcr.microsoft.com/dotnet/sdk:10.0@sha256:e70cdb7f80b0348f5cb85f19a8f670fca061f033d57eed12fa003d58b0e06317
ENV DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 NUGET_PACKAGES=/opt/nuget
COPY blackbox/ /tmp/blackbox/
RUN dotnet build /tmp/blackbox/BlackBox.Tests.csproj -c Release -o /opt/blackbox -nologo -v q && rm -rf /tmp/blackbox
WORKDIR /work
COPY app/ /work/
RUN dotnet restore src/TicketsApi/TicketsApi.csproj \
 && mkdir /scenario && cp -R /work/. /scenario/ && rm -rf /work/* \
 && chmod -R a+rX /opt/nuget /opt/blackbox /scenario
