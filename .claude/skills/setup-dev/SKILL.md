---
name: setup-dev
description: Set up this repo on a new computer - checks the tools, creates the local database, sets the connection string, installs packages and runs the tests.
disable-model-invocation: true
---

# Set up Procrastination Pastimes for development

Work through the steps in order from the repo root. Check before changing anything, and skip what is already done, so this is safe to run again.

## 1. Tools

| Tool | Check | Needed | Windows install |
|---|---|---|---|
| .NET SDK | `dotnet --list-sdks` | 11.x | `winget install Microsoft.DotNet.SDK.11` |
| Node | `node --version` | 22.22+ or 24.15+ | `winget install OpenJS.NodeJS.LTS` |
| LocalDB | `sqllocaldb versions` | any | "LocalDB" option in the SQL Server Express installer |
| sqlcmd | `sqlcmd -?` | any | `winget install Microsoft.Sqlcmd` |

List what is missing and ask before installing anything. A new install may need a new terminal.

LocalDB is Windows-only. On macOS or Linux, ask the user which SQL Server to use, such as a Docker container. Use its address in steps 2 and 3, and let the user type any password themselves.

## 2. Database

1. Run `sqllocaldb start MSSQLLocalDB`. If it fails to start, see Troubleshooting.
2. Check whether the database exists:
   `sqlcmd -S "(localdb)\MSSQLLocalDB" -E -Q "SELECT name FROM sys.databases WHERE database_id > 4"`
   It is called `Arcade`, unless the user chose another name. If there is one with another name, ask whether it is this project's, and use that name below.
3. Only if it doesn't exist, create it:
   - `sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -Q "CREATE DATABASE Arcade"`
   - `sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -d Arcade -i Database/schema.sql`
4. Always bring it up to date, which only adds what is missing:
   `sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -d Arcade -i Database/updates.sql`

Never run `Database/schema.sql` against a database that already has tables, and never drop an existing database without asking.

## 3. Connection string

Check whether one is set, without printing its value, since it may contain a password:
`dotnet user-secrets list --project Backend/BackendAPI/BackendAPI.csproj | cut -d= -f1`

If `ConnectionStrings:DefaultConnection` is missing, set it:
`dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=(localdb)\MSSQLLocalDB;Database=Arcade;Integrated Security=True" --project Backend/BackendAPI/BackendAPI.csproj`

If it is already set, leave it alone unless the API can't connect in step 5.

## 4. Packages and tests

- `npm ci` in `Frontend/`
- `dotnet build ProcrastinationPastimes.sln`
- `dotnet test Backend/UnitTests/UnitTests.csproj`
- `npm test -- --run` in `Frontend/`

## 5. Check that it runs

Start the API in the background with `dotnet run --project Backend/BackendAPI/BackendAPI.csproj`, then request http://localhost:5013/api/Leaderboard. A 200 or 204 response means the database works. Stop the API afterwards.

Finish with a short summary: what was already in place, what you set up, anything that failed, and how to start the app.

## Troubleshooting

- **LocalDB won't start on Windows 11:** run `fsutil fsinfo sectorinfo C:` as administrator. If a `PhysicalBytesPerSector` value is above 4096, SQL Server can't use the disk as is. Microsoft's workaround is a system-wide registry value: `ForcedPhysicalSectorSizeInBytes` (REG_MULTI_SZ) = `* 4095` in `HKLM\SYSTEM\CurrentControlSet\Services\stornvme\Parameters\Device`, followed by a restart. Explain it and get the user's approval first.
- **NuGet error NU1100 mentioning PackageSourceMapping:** check that `nuget.config` exists in the repo root.
- **Port 3000 is in use:** free it instead of changing the port, because the project expects it.
