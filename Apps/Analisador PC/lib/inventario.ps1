# Analisador PC: le as pecas do PC (CIM/WMI) e devolve um JSON. Nao muda nada no Windows.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
function Texto($a) { if (-not $a) { return '' }; -join ($a | Where-Object { $_ } | ForEach-Object { [char]$_ }) }
$o = [ordered]@{}
$o.cpu = @(Get-CimInstance Win32_Processor | Select-Object Name, Manufacturer, NumberOfCores, NumberOfLogicalProcessors, MaxClockSpeed, SocketDesignation, L3CacheSize)
$o.placa = Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer, Product, Version
$o.bios = Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion
$o.ram = @(Get-CimInstance Win32_PhysicalMemory | Select-Object Capacity, Speed, ConfiguredClockSpeed, Manufacturer, PartNumber, DeviceLocator, SMBIOSMemoryType, TypeDetail)
$o.ramTotal = (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory
$o.slots = (Get-CimInstance Win32_PhysicalMemoryArray | Measure-Object MemoryDevices -Sum).Sum
$o.gpu = @(Get-CimInstance Win32_VideoController | Select-Object Name, AdapterRAM, DriverVersion, PNPDeviceID, CurrentRefreshRate)
$o.discos = @(Get-PhysicalDisk | Select-Object FriendlyName, MediaType, BusType, Size, HealthStatus)
$o.volumes = @(Get-Volume | Where-Object DriveLetter | Select-Object DriveLetter, FileSystemLabel, Size, SizeRemaining)
$o.monitores = @(Get-CimInstance -Namespace root\wmi WmiMonitorID | ForEach-Object { [pscustomobject]@{ nome = (Texto $_.UserFriendlyName); fabricante = (Texto $_.ManufacturerName) } })
Add-Type -AssemblyName System.Windows.Forms
$o.telas = @([System.Windows.Forms.Screen]::AllScreens | ForEach-Object { [pscustomobject]@{ largura = $_.Bounds.Width; altura = $_.Bounds.Height; principal = $_.Primary } })
$o.so = Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, OSArchitecture
$o | ConvertTo-Json -Depth 4 -Compress
