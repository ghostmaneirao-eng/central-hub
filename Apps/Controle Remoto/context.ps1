$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorCom { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int flow, int mask, out IntPtr devices);
  int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}

[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation {
  int GetPeakValue(out float peak);
}

[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr n);
  int UnregisterControlChangeNotify(IntPtr n);
  int GetChannelCount(out uint c);
  int SetMasterVolumeLevel(float db, ref Guid ctx);
  int SetMasterVolumeLevelScalar(float v, ref Guid ctx);
  int GetMasterVolumeLevel(out float db);
  int GetMasterVolumeLevelScalar(out float v);
  int SetChannelVolumeLevel(uint ch, float db, ref Guid ctx);
  int SetChannelVolumeLevelScalar(uint ch, float v, ref Guid ctx);
  int GetChannelVolumeLevel(uint ch, out float db);
  int GetChannelVolumeLevelScalar(uint ch, out float v);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
  int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}

public static class Ctx {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO mi);

  public static void Fg(out uint pid, out string title, out bool fs, out string cls) {
    pid = 0; title = ""; fs = false; cls = "";
    IntPtr h = GetForegroundWindow();
    if (h == IntPtr.Zero) return;
    GetWindowThreadProcessId(h, out pid);
    StringBuilder sb = new StringBuilder(512); GetWindowText(h, sb, 512); title = sb.ToString();
    StringBuilder cb = new StringBuilder(128); GetClassName(h, cb, 128); cls = cb.ToString();
    if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd") return;
    RECT r; MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    IntPtr m = MonitorFromWindow(h, 2);
    if (GetWindowRect(h, out r) && GetMonitorInfo(m, ref mi)) {
      fs = r.L <= mi.rcMonitor.L && r.T <= mi.rcMonitor.T && r.R >= mi.rcMonitor.R && r.B >= mi.rcMonitor.B;
    }
  }

  // volume do dispositivo padrao (0..1) e se esta no mudo: o celular desenha a barra de volume
  public static float Volume(out bool mute) {
    mute = false;
    try {
      IMMDeviceEnumerator e = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
      IMMDevice d; e.GetDefaultAudioEndpoint(0, 1, out d);
      Guid iid = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");
      object o; d.Activate(ref iid, 23, IntPtr.Zero, out o);
      IAudioEndpointVolume v = (IAudioEndpointVolume)o;
      float n; v.GetMasterVolumeLevelScalar(out n); v.GetMute(out mute);
      Marshal.ReleaseComObject(v); Marshal.ReleaseComObject(d); Marshal.ReleaseComObject(e);
      return n;
    } catch { return -1; }
  }

  // maior pico de áudio saindo agora pelo dispositivo padrão (0..1): "tem som tocando?"
  public static float Peak() {
    try {
      IMMDeviceEnumerator e = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
      IMMDevice d; e.GetDefaultAudioEndpoint(0, 1, out d);
      Guid iid = new Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064");
      object o; d.Activate(ref iid, 23, IntPtr.Zero, out o);
      IAudioMeterInformation m = (IAudioMeterInformation)o;
      float p; m.GetPeakValue(out p);
      Marshal.ReleaseComObject(m); Marshal.ReleaseComObject(d); Marshal.ReleaseComObject(e);
      return p;
    } catch { return 0; }
  }
}
"@

while ($true) {
  $fpid = [uint32]0; $title = ''; $fs = $false; $cls = ''
  [Ctx]::Fg([ref]$fpid, [ref]$title, [ref]$fs, [ref]$cls)
  $pn = ''
  try { $pn = (Get-Process -Id $fpid -ErrorAction Stop).ProcessName } catch { }

  $edit = $false; $ct = ''
  try {
    $el = [System.Windows.Automation.AutomationElement]::FocusedElement
    if ($el) {
      $ct = $el.Current.ControlType.ProgrammaticName
      if ($ct -eq 'ControlType.Edit') { $edit = $true }
      elseif ($ct -eq 'ControlType.Document') {
        $pat = $null
        if ($el.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$pat)) {
          if (-not $pat.Current.IsReadOnly) { $edit = $true }
        }
      }
    }
  } catch { }

  $mudo = $false; $vol = [Ctx]::Volume([ref]$mudo)
  $o = [ordered]@{ proc = $pn; title = $title; fs = $fs; ct = $ct; edit = $edit; peak = [math]::Round([Ctx]::Peak(), 4); vol = [math]::Round($vol, 3); mute = $mudo }
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 400
}
