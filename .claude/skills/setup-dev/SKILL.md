---
name: setup-dev
description: Set up this repo on a new computer - checks the tools, installs packages and runs the tests.
disable-model-invocation: true
---

# Set up Procrastination Pastimes for development

Work through the steps in order from the repo root. Check before changing anything, and skip what is already done, so this is safe to run again.

## 1. Tools

| Tool | Check | Needed | Windows install |
|---|---|---|---|
| .NET SDK | `dotnet --list-sdks` | 11.x | `winget install Microsoft.DotNet.SDK.11` |
| Node | `node --version` | 22.22+ or 24.15+ | `winget install OpenJS.NodeJS.LTS` |

List what is missing and ask before installing anything. A new install may need a new terminal.

## 2. Packages and tests

- `npm ci` in `Frontend/`
- `dotnet build ProcrastinationPastimes.sln`
- `dotnet test Backend/UnitTests/UnitTests.csproj`
- `npm test -- --run` in `Frontend/`

## 3. Check that it runs

Start the API in the background with `dotnet run --project Backend/BackendAPI/BackendAPI.csproj`, then request http://localhost:5013/api/Leaderboard. A 200 response means it works; the API makes its database by itself, and logs where it is. Stop the API afterwards.

Finish with a short summary: what was already in place, what you set up, anything that failed, and how to start the app.

## Troubleshooting

- **NuGet error NU1100 mentioning PackageSourceMapping:** check that `nuget.config` exists in the repo root.
- **Port 3000 is in use:** free it instead of changing the port, because the project expects it.
