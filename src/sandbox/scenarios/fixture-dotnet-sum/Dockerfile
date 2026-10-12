# Fixture scenario image (sandbox tests only). Built by scripts/sandbox/build-images.sh with network access;
# runs later with no network: packages are restored here into /opt/nuget and the project is kept read-only in /scenario.
FROM mcr.microsoft.com/dotnet/sdk:10.0@sha256:e70cdb7f80b0348f5cb85f19a8f670fca061f033d57eed12fa003d58b0e06317
ENV DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 NUGET_PACKAGES=/opt/nuget
WORKDIR /work
COPY app/ /work/
RUN dotnet restore Fixture.slnx \
 && mkdir /scenario && cp -R /work/. /scenario/ && rm -rf /work/* \
 && chmod -R a+rX /opt/nuget /scenario
