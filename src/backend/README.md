# Backend (ASP.NET Core 10 modular monolith)

Created in P01-01. SDK pinned by `global.json` (10.0.401, roll forward to latest feature band).

```
src/Aitr.Api               host (no business logic yet)
src/Aitr.SharedKernel      shared contracts — no internal dependencies
src/Aitr.Infrastructure    persistence/adapters — depends on SharedKernel only
src/Modules/Aitr.Modules.* 13 modules — depend on SharedKernel only (ADR-0001)
tests/Aitr.ArchitectureTests  enforces the boundaries above
```

```powershell
cd src/backend
dotnet build Aitr.slnx -c Release
dotnet test Aitr.slnx -c Release
```
Build rules (`Directory.Build.props`): nullable on, warnings as errors, latest-recommended analyzers.
